import React, { useState } from 'react';
import { Globe, LogIn, UserPlus, X } from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  registerWithEmail,
  signInWithEmail,
  signInWithGooglePopup,
} from '../lib/firebase.ts';
import { getStrings, LANGUAGE_LIST } from '../shared/i18n.ts';
import { validateRegistrationInput } from '../shared/validation.ts';
import type { SupportedLanguage } from '../shared/types.ts';

interface AuthModalProps {
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  allowRegistration: boolean;
  onContinueAsGuest: () => void;
  onRegisteredName: (name: string, lang: SupportedLanguage) => void;
  canDismiss?: boolean;
  onClose?: () => void;
}

export function AuthModal({
  language,
  onLanguageChange,
  allowRegistration,
  onContinueAsGuest,
  onRegisteredName,
  canDismiss = false,
  onClose,
}: AuthModalProps) {
  const strings = getStrings(language);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(language);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showProviderHelp, setShowProviderHelp] = useState(false);
  const [showDomainHelp, setShowDomainHelp] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setShowProviderHelp(false);
    setShowDomainHelp(false);
    setLoading(true);
    try {
      await signInWithGooglePopup();
      onClose?.();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/unauthorized-domain') {
        setShowDomainHelp(true);
        setErrorMsg(`${strings.unauthorizedDomainNotice} (${window.location.hostname})`);
      } else {
        const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setShowProviderHelp(false);
    setShowDomainHelp(false);

    if (mode === 'register') {
      if (!allowRegistration) {
        setErrorMsg(strings.errRegistrationDisabled);
        return;
      }
      const validation = validateRegistrationInput({ displayName, email, password });
      if (!validation.valid) {
        const key = validation.errorKey as keyof typeof strings;
        setErrorMsg(String(strings[key] ?? 'Invalid input.'));
        return;
      }
      setLoading(true);
      try {
        onRegisteredName(displayName.trim(), preferredLanguage);
        onLanguageChange(preferredLanguage);
        await registerWithEmail(displayName, email, password);
        onClose?.();
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        if (
          code === 'auth/operation-not-allowed' ||
          code === 'auth/admin-restricted-operation'
        ) {
          setShowProviderHelp(true);
          setErrorMsg(strings.emailProviderNotice);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg(strings.errInvalidEmail);
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      onClose?.();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        setShowProviderHelp(true);
        setErrorMsg(strings.emailProviderNotice);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const providersConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;
  const settingsConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2
              id="auth-modal-title"
              className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight"
            >
              {strings.brandName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {strings.authSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="auth-lang-select" className="sr-only">
              {strings.preferredLanguageLabel}
            </label>
            <div className="flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-slate-50 dark:bg-slate-800">
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <select
                id="auth-lang-select"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
                className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                {LANGUAGE_LIST.map((lang) => (
                  <option key={lang.code} value={lang.code} className="dark:bg-slate-900">
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>
            {canDismiss && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close authentication modal"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap"
        >
          <span>{strings.continueWithGoogle}</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>{mode === 'login' ? strings.signIn : strings.register}</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-4"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {strings.signIn}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {strings.register}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {strings.displayNameLabel}
              </label>
              <input
                id="auth-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                placeholder="Nguyen Van A"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              {strings.emailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              {strings.passwordLabel}
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="••••••"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-pref-lang"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {strings.preferredLanguageLabel}
              </label>
              <select
                id="auth-pref-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {LANGUAGE_LIST.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName} ({lang.englishName})
                  </option>
                ))}
              </select>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 space-y-2"
            >
              <p>{errorMsg}</p>
              {showProviderHelp && (
                <a
                  href={providersConsoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-medium underline underline-offset-2"
                >
                  {strings.openFirebaseConsole}
                </a>
              )}
              {showDomainHelp && (
                <a
                  href={settingsConsoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-medium underline underline-offset-2"
                >
                  {strings.openAuthorizedDomains}
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {mode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>{mode === 'login' ? strings.signIn : strings.register}</span>
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-center">
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 transition-colors"
          >
            {strings.continueAsGuest}
          </button>
        </div>
      </div>
    </div>
  );
}
