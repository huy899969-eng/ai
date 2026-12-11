import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, Shield, ShieldOff, UserCheck, UserX } from 'lucide-react';
import {
  adminListUsers,
  adminSetUserActive,
  adminSetUserRole,
  saveAppSettings,
} from '../lib/firestoreStore.ts';
import { getStrings } from '../shared/i18n.ts';
import type { AppSettings, SupportedLanguage, UserProfile } from '../shared/types.ts';

interface AdminConsoleProps {
  currentUser: UserProfile;
  language: SupportedLanguage;
  settings: AppSettings;
  onSettingsUpdated: (next: AppSettings) => void;
  onBackToChat: () => void;
}

export function AdminConsole({
  currentUser,
  language,
  settings,
  onSettingsUpdated,
  onBackToChat,
}: AdminConsoleProps) {
  const strings = getStrings(language);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const [systemPrompt, setSystemPrompt] = useState(settings.defaultSystemPrompt);
  const [allowReg, setAllowReg] = useState(settings.allowRegistration);
  const [enableSearch, setEnableSearch] = useState(settings.enableSearchGrounding);
  const [enableVoice, setEnableVoice] = useState(settings.enableVoiceMode);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await adminListUsers();
      setUsers(list);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [users, searchQuery]);

  const totalMessages = useMemo(
    () => users.reduce((sum, u) => sum + (u.messageCount ?? 0), 0),
    [users],
  );
  const adminCount = useMemo(
    () => users.filter((u) => u.role === 'admin').length,
    [users],
  );

  const handleToggleRole = async (target: UserProfile) => {
    if (target.uid === currentUser.uid) return;
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    setBusyUid(target.uid);
    setErrorMsg(null);
    try {
      await adminSetUserRole(target, nextRole, currentUser.uid);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u)),
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleActive = async (target: UserProfile) => {
    if (target.uid === currentUser.uid) return;
    const nextActive = !target.isActive;
    setBusyUid(target.uid);
    setErrorMsg(null);
    try {
      await adminSetUserActive(target.uid, nextActive);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, isActive: nextActive } : u)),
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg(false);
    setErrorMsg(null);
    try {
      const next: Omit<AppSettings, 'updatedBy' | 'updatedAt'> = {
        defaultSystemPrompt: systemPrompt,
        allowRegistration: allowReg,
        enableSearchGrounding: enableSearch,
        enableVoiceMode: enableVoice,
      };
      await saveAppSettings(currentUser.uid, next);
      onSettingsUpdated({
        ...next,
        updatedBy: currentUser.uid,
        updatedAt: Date.now(),
      });
      setSettingsSavedMsg(true);
      setTimeout(() => setSettingsSavedMsg(false), 3000);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
              {strings.adminConsole}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {currentUser.displayName} · {currentUser.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{strings.backToChat}</span>
          </button>
        </div>

        {/* KPI Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.totalUsers}
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white tabular-nums font-mono">
              {users.length}
            </div>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.activeAdmins}
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white tabular-nums font-mono">
              {adminCount}
            </div>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {strings.totalMessages}
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white tabular-nums font-mono">
              {totalMessages}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        {/* User Management Table */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {strings.adminUsersTitle}
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={strings.searchChats}
                aria-label={strings.searchChats}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-900 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-medium">{strings.colUser}</th>
                  <th className="px-4 py-3 font-medium">{strings.colEmail}</th>
                  <th className="px-4 py-3 font-medium">{strings.colRole}</th>
                  <th className="px-4 py-3 font-medium">{strings.colLanguage}</th>
                  <th className="px-4 py-3 font-medium text-right">{strings.colMessages}</th>
                  <th className="px-4 py-3 font-medium">{strings.colStatus}</th>
                  <th className="px-4 py-3 font-medium text-right">{strings.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      Loading...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelf = u.uid === currentUser.uid;
                    const busy = busyUid === u.uid;
                    return (
                      <tr
                        key={u.uid}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors"
                      >
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {u.displayName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 font-mono text-xs">
                          {u.email}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                          {u.role === 'admin' ? strings.roleAdmin : strings.roleUser}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 uppercase font-mono text-xs">
                          {u.preferredLanguage}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-mono text-slate-700 dark:text-slate-300">
                          {u.messageCount ?? 0}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              u.isActive
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-red-700 dark:text-red-400 font-medium'
                            }
                          >
                            {u.isActive ? strings.statusActive : strings.statusSuspended}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isSelf && (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleRole(u)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                              >
                                {u.role === 'admin' ? (
                                  <ShieldOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Shield className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {u.role === 'admin'
                                    ? strings.demoteUser
                                    : strings.promoteAdmin}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleActive(u)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                              >
                                {u.isActive ? (
                                  <UserX className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {u.isActive ? strings.suspendUser : strings.activateUser}
                                </span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Global AI Settings */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            {strings.adminSettingsTitle}
          </h2>
          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-2xl">
            <div>
              <label
                htmlFor="admin-system-prompt"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {strings.systemPromptLabel}
              </label>
              <textarea
                id="admin-system-prompt"
                rows={4}
                maxLength={2000}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowReg}
                  onChange={(e) => setAllowReg(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>{strings.allowRegistrationLabel}</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableSearch}
                  onChange={(e) => setEnableSearch(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>{strings.enableSearchLabel}</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableVoice}
                  onChange={(e) => setEnableVoice(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>{strings.enableVoiceLabel}</span>
              </label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap"
              >
                {strings.saveSettings}
              </button>
              {settingsSavedMsg && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {strings.settingsSaved}
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
