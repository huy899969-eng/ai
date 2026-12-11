import React, { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Search,
  Shield,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { getStrings, LANGUAGE_LIST } from '../shared/i18n.ts';
import type { Conversation, SupportedLanguage, UserProfile } from '../shared/types.ts';

interface ChatSidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  userProfile: UserProfile | null;
  isGuest: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
}

export function ChatSidebar({
  isOpen,
  onCloseMobile,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  language,
  onLanguageChange,
  isDark,
  onToggleTheme,
  userProfile,
  isGuest,
  onOpenAuth,
  onSignOut,
  onOpenAdmin,
}: ChatSidebarProps) {
  const strings = getStrings(language);
  const [filterText, setFilterText] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, filterText]);

  const { todayList, earlierList } = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const cutoff = startOfToday.getTime();
    const today: Conversation[] = [];
    const earlier: Conversation[] = [];
    for (const c of filtered) {
      const ts = typeof c.updatedAt === 'number' ? c.updatedAt : Date.now();
      if (ts >= cutoff) today.push(c);
      else earlier.push(c);
    }
    return { todayList: today, earlierList: earlier };
  }, [filtered]);

  const renderGroup = (label: string, items: Conversation[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {label}
        </div>
        {items.map((conv) => {
          const active = conv.id === activeConversationId;
          const isRenaming = renamingId === conv.id;

          if (isRenaming) {
            const commitRename = () => {
              const trimmed = renameDraft.trim();
              if (trimmed && trimmed !== conv.title) {
                onRenameConversation(conv.id, trimmed);
              }
              setRenamingId(null);
            };
            return (
              <div
                key={conv.id}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                <input
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === 'Escape') {
                      setRenamingId(null);
                    }
                  }}
                  aria-label={strings.renameConversation}
                  autoFocus
                  className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={commitRename}
                  aria-label={strings.saveAndSend}
                  className="p-1.5 rounded text-emerald-600 dark:text-emerald-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingId(null)}
                  aria-label={strings.cancel}
                  className="p-1.5 rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          }

          return (
            <div
              key={conv.id}
              className={`group flex items-center gap-0.5 rounded-lg transition-colors ${
                active
                  ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectConversation(conv.id);
                  onCloseMobile();
                }}
                className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left text-sm"
              >
                <MessageSquare className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate">{conv.title}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenamingId(conv.id);
                  setRenameDraft(conv.title);
                }}
                aria-label={`${strings.renameConversation} '${conv.title}'`}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteConversation(conv.id)}
                aria-label={`${strings.deleteConversation} '${conv.title}'`}
                className="p-1.5 mr-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Close sidebar backdrop"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-slate-950/40 md:hidden"
        />
      )}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-[272px] shrink-0 flex flex-col bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-4 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            {strings.brandName}
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 md:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{strings.newChat}</span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={strings.searchChats}
              aria-label={strings.searchChats}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3 space-y-2" aria-label="Conversation history">
          {filtered.length === 0 ? (
            <p className="px-2.5 py-6 text-xs text-slate-400 dark:text-slate-500 text-center">
              {strings.noConversations}
            </p>
          ) : (
            <>
              {renderGroup(strings.today, todayList)}
              {renderGroup(strings.earlier, earlierList)}
            </>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          {userProfile?.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                onOpenAdmin();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>{strings.adminConsole}</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <label htmlFor="sidebar-lang-select" className="sr-only">
                {strings.preferredLanguageLabel}
              </label>
              <select
                id="sidebar-lang-select"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
                className="w-full text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                {LANGUAGE_LIST.map((l) => (
                  <option key={l.code} value={l.code} className="dark:bg-slate-900">
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={strings.themeToggle}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {userProfile ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {userProfile.displayName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {userProfile.role === 'admin' ? strings.roleAdmin : strings.roleUser}
                  <span aria-hidden="true"> · </span>
                  {userProfile.email}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                aria-label={strings.signOut}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="truncate">
                {isGuest ? strings.guestBadge : strings.signIn}
              </span>
              <LogIn className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
