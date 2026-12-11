import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AudioLines,
  Brain,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  LogIn,
  Menu,
  Paperclip,
  Pencil,
  RotateCcw,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { AdminConsole } from './components/AdminConsole.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ChatSidebar } from './components/ChatSidebar.tsx';
import { CodeCanvasDrawer } from './components/CodeCanvasDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { MarkdownRenderer } from './components/MarkdownRenderer.tsx';
import { VoiceLiveDrawer } from './components/VoiceLiveDrawer.tsx';
import {
  auth,
  getOptionalIdToken,
  logOut,
  resendVerification,
} from './lib/firebase.ts';
import {
  createFirestoreConversation,
  deleteFirestoreConversation,
  fetchAppSettings,
  fetchConversationMessages,
  fetchUserConversations,
  incrementUserMessageCount,
  saveFirestoreMessage,
  syncUserProfile,
  updateFirestoreConversation,
  updateUserPreferredLanguage,
} from './lib/firestoreStore.ts';
import { getStrings } from './shared/i18n.ts';
import type {
  AppSettings,
  AssistantMode,
  ChatMessage,
  Conversation,
  GroundingSource,
  SupportedLanguage,
  TextAttachment,
  UserProfile,
} from './shared/types.ts';
import {
  clampMessageContent,
  formatConversationAsMarkdown,
  generateSafeId,
  MAX_SOURCE_URLS,
  truncateTitle,
} from './shared/validation.ts';

const GUEST_STORAGE_KEY = 'lumina_guest_conversations_v1';

interface LocalGuestStore {
  conversations: Conversation[];
  messagesByConv: Record<string, ChatMessage[]>;
}

function loadGuestStore(): LocalGuestStore {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return { conversations: [], messagesByConv: {} };
    const parsed = JSON.parse(raw) as LocalGuestStore;
    return {
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messagesByConv:
        parsed.messagesByConv && typeof parsed.messagesByConv === 'object'
          ? parsed.messagesByConv
          : {},
    };
  } catch {
    return { conversations: [], messagesByConv: {} };
  }
}

function saveGuestStore(store: LocalGuestStore) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage quota exceeded
  }
}

const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultSystemPrompt: '',
  allowRegistration: true,
  enableSearchGrounding: true,
  enableVoiceMode: true,
  updatedBy: 'system',
};

function ChatWorkspace() {
  const [language, setLanguage] = useState<SupportedLanguage>('vi');
  const [isDark, setIsDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('login') === '1';
  });

  const pendingRegNameRef = useRef<{ name: string; lang: SupportedLanguage } | null>(null);

  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [activeView, setActiveView] = useState<'chat' | 'admin'>('chat');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [composerText, setComposerText] = useState('');
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('general');
  const [useSearch, setUseSearch] = useState(false);
  const [deepThinking, setDeepThinking] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [attachedImage, setAttachedImage] = useState<{
    data: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [attachedTextFile, setAttachedTextFile] = useState<TextAttachment | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [canvasState, setCanvasState] = useState<{
    open: boolean;
    code: string;
    language: string;
  }>({ open: false, code: '', language: 'text' });

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const audioElemRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const skipNextLoadForConvRef = useRef<string | null>(null);

  const strings = getStrings(language);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsGuest(false);
        setShowAuthModal(false);
        try {
          const pending = pendingRegNameRef.current;
          pendingRegNameRef.current = null;
          const profile = await syncUserProfile(
            user,
            pending?.lang ?? language,
            pending?.name,
          );
          setUserProfile(profile);
          if (profile.preferredLanguage) {
            setLanguage(profile.preferredLanguage);
          }
          if (!profile.isActive) {
            setChatError(getStrings(profile.preferredLanguage || language).errSuspendedAccount);
          } else if (user.emailVerified) {
            const [convs, settings] = await Promise.all([
              fetchUserConversations(user.uid),
              fetchAppSettings(),
            ]);
            setConversations(convs);
            if (settings) setAppSettings(settings);
            if (convs.length > 0) {
              setActiveConvId(convs[0].id);
            }
          }
        } catch (err) {
          console.error('Failed to sync profile:', err);
        }
      } else {
        setUserProfile(null);
        setIsGuest(true);
        setActiveView('chat');
        const guest = loadGuestStore();
        setConversations(guest.conversations);
        if (guest.conversations.length > 0) {
          setActiveConvId(guest.conversations[0].id);
        } else {
          setActiveConvId(null);
          setMessages([]);
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    if (skipNextLoadForConvRef.current === activeConvId) {
      skipNextLoadForConvRef.current = null;
      return;
    }
    if (firebaseUser && firebaseUser.emailVerified) {
      void fetchConversationMessages(activeConvId, firebaseUser.uid)
        .then(setMessages)
        .catch((err) => {
          setChatError(err instanceof Error ? err.message : 'Unable to load messages.');
        });
    } else {
      const guest = loadGuestStore();
      setMessages(guest.messagesByConv[activeConvId] ?? []);
    }
  }, [activeConvId, authReady, firebaseUser]);

  const handleLanguageChange = async (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    if (firebaseUser && userProfile) {
      try {
        await updateUserPreferredLanguage(firebaseUser.uid, nextLang);
        setUserProfile((prev) => (prev ? { ...prev, preferredLanguage: nextLang } : prev));
      } catch {
        // Ignore transient failure
      }
    }
  };

  const handleNewChat = () => {
    setActiveView('chat');
    setActiveConvId(null);
    setMessages([]);
    setChatError(null);
  };

  const handleRenameConversation = async (convId: string, newTitle: string) => {
    const cleanTitle = truncateTitle(newTitle);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, title: cleanTitle, updatedAt: Date.now() } : c)),
    );
    if (firebaseUser && firebaseUser.emailVerified) {
      try {
        await updateFirestoreConversation(convId, { title: cleanTitle });
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Rename failed.');
      }
    } else {
      const guest = loadGuestStore();
      guest.conversations = guest.conversations.map((c) =>
        c.id === convId ? { ...c, title: cleanTitle, updatedAt: Date.now() } : c,
      );
      saveGuestStore(guest);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    if (firebaseUser && firebaseUser.emailVerified) {
      try {
        await deleteFirestoreConversation(convId, firebaseUser.uid);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Delete failed.');
        return;
      }
    } else {
      const guest = loadGuestStore();
      guest.conversations = guest.conversations.filter((c) => c.id !== convId);
      delete guest.messagesByConv[convId];
      saveGuestStore(guest);
    }
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConvId === convId) {
      setActiveConvId(null);
      setMessages([]);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (/^image\/(png|jpeg|jpg|webp|gif)$/.test(file.type)) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '');
        const base64 = dataUrl.split(',')[1] ?? '';
        if (base64) {
          setAttachedImage({
            data: base64,
            mimeType: file.type,
            previewUrl: dataUrl,
          });
        }
      };
      reader.readAsDataURL(file);
    } else if (file.size <= 150 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result ?? '').slice(0, 24000);
        if (text.trim()) {
          setAttachedTextFile({
            name: file.name.slice(0, 120),
            content: text,
          });
        }
      };
      reader.readAsText(file);
    } else {
      setChatError('Please pick an image (PNG/JPEG/WebP/GIF) or code/text file under 150 KB.');
    }
    e.target.value = '';
  };

  const handleExportMarkdown = () => {
    if (messages.length === 0) return;
    const convTitle =
      conversations.find((c) => c.id === activeConvId)?.title ?? strings.newChat;
    const markdown = formatConversationAsMarkdown(convTitle, messages);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${convTitle.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'lumina-chat'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const persistMessages = async (
    convId: string,
    convTitle: string,
    isNewConv: boolean,
    userMsg: ChatMessage | null,
    assistantMsg: ChatMessage,
    fullMessageListForGuest?: ChatMessage[],
  ) => {
    const totalCount = fullMessageListForGuest ? fullMessageListForGuest.length : 2;
    if (firebaseUser && firebaseUser.emailVerified) {
      if (isNewConv) {
        await createFirestoreConversation(firebaseUser.uid, {
          id: convId,
          ownerId: firebaseUser.uid,
          title: convTitle,
          language,
          searchEnabled: useSearch && appSettings.enableSearchGrounding,
          messageCount: totalCount,
        });
      } else {
        await updateFirestoreConversation(convId, {
          messageCount: totalCount,
          language,
        });
      }
      if (userMsg) {
        await saveFirestoreMessage(convId, firebaseUser.uid, userMsg);
      }
      await saveFirestoreMessage(convId, firebaseUser.uid, assistantMsg);
      if (userProfile) {
        await incrementUserMessageCount(firebaseUser.uid, userProfile.messageCount);
        setUserProfile((prev) =>
          prev ? { ...prev, messageCount: prev.messageCount + 1 } : prev,
        );
      }
    } else {
      const guest = loadGuestStore();
      if (isNewConv) {
        const newConv: Conversation = {
          id: convId,
          ownerId: 'guest',
          title: convTitle,
          language,
          searchEnabled: useSearch && appSettings.enableSearchGrounding,
          messageCount: totalCount,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        guest.conversations = [newConv, ...guest.conversations];
      } else {
        guest.conversations = guest.conversations.map((c) =>
          c.id === convId ? { ...c, messageCount: totalCount, updatedAt: Date.now() } : c,
        );
      }
      if (fullMessageListForGuest) {
        guest.messagesByConv[convId] = fullMessageListForGuest;
      } else {
        guest.messagesByConv[convId] = [
          ...(guest.messagesByConv[convId] ?? []),
          ...(userMsg ? [userMsg] : []),
          assistantMsg,
        ];
      }
      saveGuestStore(guest);
    }
  };

  const sendMessage = async (
    overrideText?: string,
    options?: { baseMessages?: ChatMessage[]; reuseLastUserMsg?: boolean },
  ) => {
    if (userProfile && !userProfile.isActive) {
      setChatError(strings.errSuspendedAccount);
      return;
    }

    const rawText = (overrideText ?? composerText).trim();
    if (!rawText || isStreaming) return;

    setChatError(null);
    setSearchNotice(null);
    if (!overrideText && !options) setComposerText('');

    const baseMessages = options?.baseMessages ?? messages;
    const isNewConv = !activeConvId;
    const convId = activeConvId ?? generateSafeId('conv');
    const convTitle = truncateTitle(rawText);
    const ownerId = firebaseUser?.uid ?? 'guest';

    const currentImage = options ? null : attachedImage;
    const currentTextFile = options ? null : attachedTextFile;
    if (!options) {
      setAttachedImage(null);
      setAttachedTextFile(null);
    }

    const displayPromptContent = currentTextFile
      ? `${rawText}\n\n[${currentTextFile.name}]`
      : rawText;

    const userMsg: ChatMessage | null = options?.reuseLastUserMsg
      ? null
      : {
          id: generateSafeId('msg'),
          ownerId,
          role: 'user',
          content: clampMessageContent(displayPromptContent),
          language,
          usedSearch: false,
          sourceUrls: [],
          imagePreview: currentImage?.previewUrl,
          createdAt: Date.now(),
        };

    const assistantMsgId = generateSafeId('msg');
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      ownerId,
      role: 'assistant',
      content: '',
      language,
      usedSearch: useSearch && appSettings.enableSearchGrounding,
      sourceUrls: [],
      sources: [],
      createdAt: Date.now() + 1,
    };

    const historySource = options?.reuseLastUserMsg
      ? baseMessages.slice(0, -1)
      : baseMessages;
    const priorHistory = historySource.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    if (isNewConv) {
      skipNextLoadForConvRef.current = convId;
      setActiveConvId(convId);
      setConversations((prev) => [
        {
          id: convId,
          ownerId,
          title: convTitle,
          language,
          searchEnabled: useSearch && appSettings.enableSearchGrounding,
          messageCount: 2,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
    }

    const nextVisiblePrefix = userMsg
      ? [...baseMessages, userMsg]
      : [...baseMessages];
    setMessages([...nextVisiblePrefix, placeholderAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulatedText = '';
    let collectedSources: GroundingSource[] = [];

    try {
      const token = await getOptionalIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          message: rawText,
          history: priorHistory,
          language,
          mode: assistantMode,
          useSearch: useSearch && appSettings.enableSearchGrounding,
          deepThinking,
          systemPrompt: appSettings.defaultSystemPrompt,
          image: currentImage
            ? { data: currentImage.data, mimeType: currentImage.mimeType }
            : undefined,
          textAttachment: currentTextFile ?? undefined,
        }),
      });

      if (!response.ok || !response.body) {
        const errJson = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const block of lines) {
          const dataLine = block
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(6)) as {
            type?: string;
            text?: string;
            code?: string;
            sources?: GroundingSource[];
            error?: string;
          };

          if (payload.type === 'chunk' && payload.text) {
            accumulatedText += payload.text;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: accumulatedText } : m,
              ),
            );
          } else if (payload.type === 'notice' && payload.code === 'search_quota_fallback') {
            setSearchNotice(strings.searchQuotaFallbackNotice);
          } else if (payload.type === 'sources' && Array.isArray(payload.sources)) {
            collectedSources = payload.sources;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      sources: collectedSources,
                      sourceUrls: collectedSources.map((s) => s.url).slice(0, MAX_SOURCE_URLS),
                    }
                  : m,
              ),
            );
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'AI generation error');
          }
        }
      }

      const finalAssistant: ChatMessage = {
        ...placeholderAssistant,
        content: accumulatedText || ' ',
        sources: collectedSources,
        sourceUrls: collectedSources.map((s) => s.url).slice(0, MAX_SOURCE_URLS),
      };

      await persistMessages(
        convId,
        convTitle,
        isNewConv,
        userMsg,
        finalAssistant,
        [...nextVisiblePrefix, finalAssistant],
      );
    } catch (err: unknown) {
      if ((err as Error).name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : 'Unable to send message.';
        setChatError(msg);
        if (!accumulatedText) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
        }
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleRegenerateLast = () => {
    if (isStreaming || messages.length < 2) return;
    const lastIdx = messages.length - 1;
    const lastMsg = messages[lastIdx];
    const prevUserMsg = messages[lastIdx - 1];
    if (lastMsg?.role !== 'assistant' || prevUserMsg?.role !== 'user') return;
    void sendMessage(prevUserMsg.content, {
      baseMessages: messages.slice(0, lastIdx),
      reuseLastUserMsg: true,
    });
  };

  const handleSpeakMessage = async (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      audioElemRef.current?.pause();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    try {
      const token = await getOptionalIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/tts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: msg.content, voiceName: 'Zephyr' }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Speech synthesis failed');
      }
      const data = (await res.json()) as { audioBase64?: string };
      if (data.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
        audioElemRef.current = audio;
        audio.onended = () => setSpeakingId(null);
        audio.onerror = () => setSpeakingId(null);
        await audio.play();
      } else {
        setSpeakingId(null);
      }
    } catch (err: unknown) {
      setSpeakingId(null);
      setChatError(err instanceof Error ? err.message : 'Unable to play audio.');
    }
  };

  const handleSaveVoiceTranscript = async (
    entries: { id: string; speaker: 'user' | 'assistant'; text: string }[],
  ) => {
    if (entries.length === 0) return;
    const combined = entries
      .map((e) => `**${e.speaker === 'user' ? strings.voiceUserLabel : strings.voiceAiLabel}:** ${e.text}`)
      .join('\n\n');

    const convId = activeConvId ?? generateSafeId('conv');
    const ownerId = firebaseUser?.uid ?? 'guest';
    const userMsg: ChatMessage = {
      id: generateSafeId('msg'),
      ownerId,
      role: 'user',
      content: `[${strings.liveVoice}]`,
      language,
      usedSearch: false,
      sourceUrls: [],
      createdAt: Date.now(),
    };
    const aiMsg: ChatMessage = {
      id: generateSafeId('msg'),
      ownerId,
      role: 'assistant',
      content: combined,
      language,
      usedSearch: false,
      sourceUrls: [],
      createdAt: Date.now() + 1,
    };

    const isNewConv = !activeConvId;
    const convTitle = `${strings.liveVoice}: ${truncateTitle(entries[0].text, 80)}`;
    if (isNewConv) {
      skipNextLoadForConvRef.current = convId;
      setActiveConvId(convId);
      setConversations((prev) => [
        {
          id: convId,
          ownerId,
          title: convTitle,
          language,
          searchEnabled: false,
          messageCount: 2,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
    }
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    try {
      await persistMessages(
        convId,
        convTitle,
        isNewConv,
        userMsg,
        aiMsg,
        [...messages, userMsg, aiMsg],
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to save transcript.');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setIsGuest(true);
    setShowAuthModal(false);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <ChatSidebar
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        conversations={conversations}
        activeConversationId={activeConvId}
        onSelectConversation={(id) => {
          setActiveView('chat');
          setActiveConvId(id);
        }}
        onNewChat={handleNewChat}
        onRenameConversation={(id, title) => void handleRenameConversation(id, title)}
        onDeleteConversation={handleDeleteConversation}
        language={language}
        onLanguageChange={handleLanguageChange}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        userProfile={userProfile}
        isGuest={isGuest}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
        onOpenAdmin={() => setActiveView('admin')}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top Bar */}
        <header className="h-14 shrink-0 px-4 md:px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-white dark:bg-slate-950">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
              className="p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 md:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {activeView === 'admin'
                  ? strings.adminConsole
                  : conversations.find((c) => c.id === activeConvId)?.title ??
                    strings.newChat}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeView === 'chat' && messages.length > 0 && (
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{strings.exportMarkdown}</span>
              </button>
            )}
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{strings.signIn}</span>
              </button>
            )}
            {appSettings.enableVoiceMode && (
              <button
                type="button"
                onClick={() => setVoiceOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <AudioLines className="w-4 h-4" />
                <span>{strings.liveVoice}</span>
              </button>
            )}
          </div>
        </header>

        {/* Email verification reminder if registered via email/password */}
        {firebaseUser && !firebaseUser.emailVerified && (
          <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>{strings.verifyEmailNotice}</span>
            <button
              type="button"
              disabled={verificationSent}
              onClick={async () => {
                await resendVerification(firebaseUser);
                setVerificationSent(true);
              }}
              className="font-medium underline underline-offset-2 disabled:opacity-60"
            >
              {strings.resendVerification}
            </button>
          </div>
        )}

        {activeView === 'admin' && userProfile?.role === 'admin' ? (
          <AdminConsole
            currentUser={userProfile}
            language={language}
            settings={appSettings}
            onSettingsUpdated={setAppSettings}
            onBackToChat={() => setActiveView('chat')}
          />
        ) : (
          <main className="flex-1 min-h-0 flex flex-col">
            {/* Scrollable Messages Viewport */}
            <div className="flex-1 overflow-y-auto px-4 md:px-6 py-6">
              <div className="max-w-3xl mx-auto">
                {messages.length === 0 ? (
                  <div className="py-10 md:py-16 space-y-8">
                    <div className="space-y-2.5 max-w-xl">
                      <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight text-balance">
                        {strings.welcomeTitle}
                      </h1>
                      <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 leading-relaxed">
                        {strings.welcomeSubtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {strings.starters.map((starter) => (
                        <button
                          key={starter.title}
                          type="button"
                          onClick={() => void sendMessage(starter.prompt)}
                          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-900 text-left transition-colors"
                        >
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {starter.title}
                          </div>
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {starter.prompt}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6" data-testid="message-list">
                    {messages.map((msg, msgIdx) => {
                      const isLastAssistant =
                        msg.role === 'assistant' &&
                        msgIdx === messages.length - 1 &&
                        messages[msgIdx - 1]?.role === 'user';
                      const isEditing = editingMsgId === msg.id;

                      return (
                        <div
                          key={msg.id}
                          className={
                            msg.role === 'user'
                              ? 'flex justify-end group'
                              : 'flex justify-start'
                          }
                        >
                          {msg.role === 'user' ? (
                            <div className="max-w-[85%] flex flex-col items-end gap-1.5">
                              {isEditing ? (
                                <div className="w-full min-w-[280px] sm:min-w-[420px] rounded-xl p-3 bg-slate-100 dark:bg-slate-800 border border-sky-500 space-y-2">
                                  <textarea
                                    rows={3}
                                    value={editingText}
                                    onChange={(e) => setEditingText(e.target.value)}
                                    aria-label={strings.editPrompt}
                                    className="w-full resize-none rounded-lg bg-white dark:bg-slate-950 p-2.5 text-sm text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingMsgId(null)}
                                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                                    >
                                      {strings.cancel}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!editingText.trim() || isStreaming}
                                      onClick={() => {
                                        const nextPrompt = editingText.trim();
                                        if (!nextPrompt) return;
                                        setEditingMsgId(null);
                                        void sendMessage(nextPrompt, {
                                          baseMessages: messages.slice(0, msgIdx),
                                        });
                                      }}
                                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium disabled:opacity-40"
                                    >
                                      {strings.saveAndSend}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div className="rounded-xl px-4 py-3 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-[15px] leading-relaxed space-y-2">
                                    {msg.imagePreview && (
                                      <img
                                        src={msg.imagePreview}
                                        alt="Uploaded attachment"
                                        className="max-h-48 rounded-lg object-contain"
                                      />
                                    )}
                                    <p className="whitespace-pre-wrap">{msg.content}</p>
                                  </div>
                                  {!isStreaming && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingMsgId(msg.id);
                                        setEditingText(msg.content);
                                      }}
                                      aria-label={strings.editPrompt}
                                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-800 dark:hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>{strings.editPrompt}</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="w-full space-y-3">
                              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {strings.brandName}
                              </div>

                              {msg.content ? (
                                <MarkdownRenderer
                                  content={msg.content}
                                  openCanvasLabel={strings.openCanvas}
                                  onOpenCanvas={(code, lang) =>
                                    setCanvasState({ open: true, code, language: lang })
                                  }
                                />
                              ) : (
                                <div className="text-sm text-slate-400">...</div>
                              )}

                              {msg.sources && msg.sources.length > 0 && (
                                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                    {strings.sourcesTitle}
                                  </div>
                                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                    {msg.sources.map((src, idx) => (
                                      <a
                                        key={src.url}
                                        href={src.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                                      >
                                        <span className="tabular-nums font-mono">[{idx + 1}]</span>
                                        <span className="truncate max-w-[220px]">{src.title}</span>
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {msg.content && !isStreaming && (
                                <div className="flex items-center gap-4 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(msg.content);
                                      setCopiedId(msg.id);
                                      setTimeout(() => setCopiedId(null), 1800);
                                    }}
                                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                                  >
                                    {copiedId === msg.id ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {copiedId === msg.id ? strings.copied : strings.copy}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleSpeakMessage(msg)}
                                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                                  >
                                    <Volume2 className="w-3.5 h-3.5" />
                                    <span>
                                      {speakingId === msg.id
                                        ? strings.listeningAudio
                                        : strings.listen}
                                    </span>
                                  </button>
                                  {isLastAssistant && (
                                    <button
                                      type="button"
                                      onClick={handleRegenerateLast}
                                      className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>{strings.regenerate}</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Composer */}
            <div className="shrink-0 px-4 md:px-6 pb-4 pt-2 bg-white dark:bg-slate-950">
              <div className="max-w-3xl mx-auto space-y-2">
                {searchNotice && (
                  <div className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                    <span>{searchNotice}</span>
                    <button
                      type="button"
                      onClick={() => setSearchNotice(null)}
                      aria-label="Dismiss notice"
                      className="p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {chatError && (
                  <div
                    role="alert"
                    className="px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
                  >
                    <span>{chatError}</span>
                    <button
                      type="button"
                      onClick={() => setChatError(null)}
                      aria-label="Dismiss error"
                      className="p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/70 dark:bg-slate-900 p-3 focus-within:ring-2 focus-within:ring-sky-500/40 focus-within:border-sky-500 transition-shadow">
                  {(attachedImage || attachedTextFile) && (
                    <div className="mb-2.5 flex flex-wrap items-center gap-2">
                      {attachedImage && (
                        <div className="inline-flex items-center gap-2 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                          <img
                            src={attachedImage.previewUrl}
                            alt="Attachment preview"
                            className="w-12 h-12 rounded object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setAttachedImage(null)}
                            aria-label="Remove attached image"
                            className="p-1 text-slate-500 hover:text-red-600"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      {attachedTextFile && (
                        <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-200">
                          <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span className="font-mono max-w-[180px] truncate">
                            {attachedTextFile.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAttachedTextFile(null)}
                            aria-label="Remove attached file"
                            className="p-0.5 text-slate-400 hover:text-red-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <label htmlFor="chat-composer" className="sr-only">
                    {strings.composerPlaceholder}
                  </label>
                  <textarea
                    id="chat-composer"
                    rows={2}
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                    placeholder={strings.composerPlaceholder}
                    className="w-full resize-none bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none max-h-40"
                  />

                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200">
                        <Code2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <label htmlFor="assistant-mode-select" className="sr-only">
                          Assistant Mode
                        </label>
                        <select
                          id="assistant-mode-select"
                          value={assistantMode}
                          onChange={(e) => setAssistantMode(e.target.value as AssistantMode)}
                          className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
                        >
                          <option value="general" className="dark:bg-slate-900">
                            {strings.modeGeneral}
                          </option>
                          <option value="coder" className="dark:bg-slate-900">
                            {strings.modeCoder}
                          </option>
                          <option value="translator" className="dark:bg-slate-900">
                            {strings.modeTranslator}
                          </option>
                          <option value="analyst" className="dark:bg-slate-900">
                            {strings.modeAnalyst}
                          </option>
                        </select>
                      </div>

                      {appSettings.enableSearchGrounding && (
                        <button
                          type="button"
                          onClick={() => setUseSearch((s) => !s)}
                          aria-pressed={useSearch}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            useSearch
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>{strings.webSearch}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setDeepThinking((d) => !d)}
                        aria-pressed={deepThinking}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          deepThinking
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Brain className="w-3.5 h-3.5" />
                        <span>
                          {deepThinking ? strings.deepReasoning : strings.fastMode}
                        </span>
                      </button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md,.json,.csv,.ts,.tsx,.js,.jsx,.py,.html,.css,.sql,.yml,.yaml"
                        onChange={handleFilePick}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label={strings.attachFileLabel}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{strings.attachFileLabel}</span>
                      </button>
                    </div>

                    <div className="ml-auto flex items-center gap-2 shrink-0">
                      {isStreaming ? (
                        <button
                          type="button"
                          onClick={() => abortControllerRef.current?.abort()}
                          aria-label={strings.stop}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                        >
                          <Square className="w-3.5 h-3.5" />
                          <span>{strings.stop}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void sendMessage()}
                          disabled={!composerText.trim()}
                          aria-label={strings.send}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{strings.send}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}
      </div>

      {showAuthModal && (
        <AuthModal
          language={language}
          onLanguageChange={(l) => void handleLanguageChange(l)}
          allowRegistration={appSettings.allowRegistration}
          canDismiss={isGuest || Boolean(firebaseUser)}
          onClose={() => setShowAuthModal(false)}
          onRegisteredName={(name, lang) => {
            pendingRegNameRef.current = { name, lang };
          }}
          onContinueAsGuest={() => {
            setIsGuest(true);
            setShowAuthModal(false);
          }}
        />
      )}

      <VoiceLiveDrawer
        isOpen={voiceOpen}
        language={language}
        onClose={() => setVoiceOpen(false)}
        onSaveTranscript={(entries) => void handleSaveVoiceTranscript(entries)}
      />

      <CodeCanvasDrawer
        isOpen={canvasState.open}
        initialCode={canvasState.code}
        initialLanguage={canvasState.language}
        language={language}
        onClose={() => setCanvasState((s) => ({ ...s, open: false }))}
        onAskAiAction={(prompt) => {
          setCanvasState((s) => ({ ...s, open: false }));
          void sendMessage(prompt);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChatWorkspace />
    </ErrorBoundary>
  );
}
