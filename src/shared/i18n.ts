import type { SupportedLanguage } from './types.ts';

export interface LanguageMeta {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  speechLocale: string;
  aiDirective: string;
}

export const LANGUAGE_LIST: readonly LanguageMeta[] = [
  {
    code: 'vi',
    nativeName: 'Tiếng Việt',
    englishName: 'Vietnamese',
    speechLocale: 'vi-VN',
    aiDirective: 'Respond naturally in Vietnamese unless the user writes in another language.',
  },
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    speechLocale: 'en-US',
    aiDirective: 'Respond clearly in English unless the user writes in another language.',
  },
  {
    code: 'ja',
    nativeName: '日本語',
    englishName: 'Japanese',
    speechLocale: 'ja-JP',
    aiDirective: 'Respond naturally in Japanese unless the user writes in another language.',
  },
  {
    code: 'ko',
    nativeName: '한국어',
    englishName: 'Korean',
    speechLocale: 'ko-KR',
    aiDirective: 'Respond naturally in Korean unless the user writes in another language.',
  },
  {
    code: 'zh',
    nativeName: '中文',
    englishName: 'Chinese',
    speechLocale: 'zh-CN',
    aiDirective: 'Respond naturally in Chinese unless the user writes in another language.',
  },
  {
    code: 'fr',
    nativeName: 'Français',
    englishName: 'French',
    speechLocale: 'fr-FR',
    aiDirective: 'Respond naturally in French unless the user writes in another language.',
  },
  {
    code: 'es',
    nativeName: 'Español',
    englishName: 'Spanish',
    speechLocale: 'es-ES',
    aiDirective: 'Respond naturally in Spanish unless the user writes in another language.',
  },
] as const;

export interface UIStrings {
  brandName: string;
  newChat: string;
  searchChats: string;
  today: string;
  earlier: string;
  noConversations: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  composerPlaceholder: string;
  webSearch: string;
  deepReasoning: string;
  fastMode: string;
  liveVoice: string;
  attachImage: string;
  send: string;
  stop: string;
  copy: string;
  copied: string;
  listen: string;
  listeningAudio: string;
  sourcesTitle: string;
  signIn: string;
  register: string;
  signOut: string;
  continueWithGoogle: string;
  continueAsGuest: string;
  guestBadge: string;
  emailLabel: string;
  passwordLabel: string;
  displayNameLabel: string;
  preferredLanguageLabel: string;
  authSubtitle: string;
  emailProviderNotice: string;
  openFirebaseConsole: string;
  unauthorizedDomainNotice: string;
  openAuthorizedDomains: string;
  verifyEmailNotice: string;
  resendVerification: string;
  adminConsole: string;
  backToChat: string;
  adminUsersTitle: string;
  adminSettingsTitle: string;
  totalUsers: string;
  activeAdmins: string;
  totalMessages: string;
  colUser: string;
  colEmail: string;
  colRole: string;
  colLanguage: string;
  colMessages: string;
  colStatus: string;
  colActions: string;
  roleAdmin: string;
  roleUser: string;
  statusActive: string;
  statusSuspended: string;
  promoteAdmin: string;
  demoteUser: string;
  suspendUser: string;
  activateUser: string;
  systemPromptLabel: string;
  allowRegistrationLabel: string;
  enableSearchLabel: string;
  enableVoiceLabel: string;
  saveSettings: string;
  settingsSaved: string;
  voiceTitle: string;
  voiceSubtitle: string;
  voiceStart: string;
  voiceStop: string;
  voiceMute: string;
  voiceUnmute: string;
  voiceSelectLabel: string;
  voiceConnecting: string;
  voiceConnected: string;
  voiceEnded: string;
  voiceSaveToChat: string;
  voiceUserLabel: string;
  voiceAiLabel: string;
  deleteConversation: string;
  errInvalidName: string;
  errInvalidEmail: string;
  errWeakPassword: string;
  errSuspendedAccount: string;
  errRegistrationDisabled: string;
  themeToggle: string;
  searchQuotaFallbackNotice: string;
  modeGeneral: string;
  modeCoder: string;
  modeTranslator: string;
  modeAnalyst: string;
  openCanvas: string;
  canvasTitle: string;
  tabCode: string;
  tabPreview: string;
  downloadFile: string;
  askAiFix: string;
  askAiExplain: string;
  askAiOptimize: string;
  askAiTests: string;
  consoleOutput: string;
  regenerate: string;
  editPrompt: string;
  saveAndSend: string;
  cancel: string;
  exportMarkdown: string;
  renameConversation: string;
  attachFileLabel: string;
  starters: { title: string; prompt: string }[];
}

const VI_STRINGS: UIStrings = {
  brandName: 'Lumina AI',
  newChat: 'Cuộc trò chuyện mới',
  searchChats: 'Tìm lịch sử trò chuyện...',
  today: 'Hôm nay',
  earlier: 'Trước đó',
  noConversations: 'Chưa có cuộc trò chuyện nào',
  welcomeTitle: 'Xin chào! Tôi có thể giúp gì cho bạn?',
  welcomeSubtitle:
    'Trò chuyện đa ngôn ngữ, tra cứu thông tin web thời gian thực qua Google Search, hoặc bật Live Voice để nói chuyện trực tiếp.',
  composerPlaceholder: 'Nhập câu hỏi bằng bất kỳ ngôn ngữ nào (Enter để gửi, Shift+Enter xuống dòng)...',
  webSearch: 'Tìm kiếm Web',
  deepReasoning: 'Suy luận sâu',
  fastMode: 'Trả lời nhanh',
  liveVoice: 'Giọng nói Live',
  attachImage: 'Đính kèm ảnh',
  send: 'Gửi',
  stop: 'Dừng',
  copy: 'Sao chép',
  copied: 'Đã chép',
  listen: 'Nghe',
  listeningAudio: 'Đang phát...',
  sourcesTitle: 'Nguồn tham khảo từ Google Search',
  signIn: 'Đăng nhập',
  register: 'Đăng ký',
  signOut: 'Đăng xuất',
  continueWithGoogle: 'Tiếp tục với Google',
  continueAsGuest: 'Dùng thử chế độ Khách',
  guestBadge: 'Chế độ Khách',
  emailLabel: 'Email',
  passwordLabel: 'Mật khẩu',
  displayNameLabel: 'Họ và tên',
  preferredLanguageLabel: 'Ngôn ngữ ưu tiên',
  authSubtitle: 'Đăng nhập hoặc đăng ký tài khoản để lưu lịch sử trò chuyện và đồng bộ cài đặt.',
  emailProviderNotice:
    'Đăng nhập Email/Mật khẩu cần được bật trong Firebase Console (Authentication > Sign-in method). Bạn có thể đăng nhập ngay bằng Google hoặc mở Console để bật.',
  openFirebaseConsole: 'Mở Firebase Auth Providers',
  unauthorizedDomainNotice:
    'Tên miền hiện tại chưa được cấp phép trong Firebase Authentication (Authorized domains). Hãy thêm tên miền này trong Firebase Console hoặc đăng nhập bằng Email/Mật khẩu / Khách.',
  openAuthorizedDomains: 'Mở Firebase Authorized Domains',
  verifyEmailNotice: 'Vui lòng xác thực email trong hộp thư để đồng bộ dữ liệu lên đám mây.',
  resendVerification: 'Gửi lại email xác thực',
  adminConsole: 'Quản trị Admin',
  backToChat: 'Quay lại trò chuyện',
  adminUsersTitle: 'Quản lý người dùng & Phân quyền',
  adminSettingsTitle: 'Cấu hình hệ thống AI',
  totalUsers: 'Tổng người dùng',
  activeAdmins: 'Quản trị viên',
  totalMessages: 'Tổng tin nhắn',
  colUser: 'Người dùng',
  colEmail: 'Email',
  colRole: 'Vai trò',
  colLanguage: 'Ngôn ngữ',
  colMessages: 'Tin nhắn',
  colStatus: 'Trạng thái',
  colActions: 'Thao tác',
  roleAdmin: 'Admin',
  roleUser: 'Người dùng',
  statusActive: 'Hoạt động',
  statusSuspended: 'Tạm khóa',
  promoteAdmin: 'Cấp quyền Admin',
  demoteUser: 'Hạ về User',
  suspendUser: 'Tạm khóa',
  activateUser: 'Mở khóa',
  systemPromptLabel: 'Chỉ dẫn hệ thống mặc định (System Prompt)',
  allowRegistrationLabel: 'Cho phép đăng ký người dùng mới',
  enableSearchLabel: 'Bật Google Search Grounding',
  enableVoiceLabel: 'Bật hội thoại giọng nói Live API',
  saveSettings: 'Lưu cấu hình',
  settingsSaved: 'Đã lưu cấu hình thành công',
  voiceTitle: 'Hội thoại giọng nói trực tiếp',
  voiceSubtitle: 'Nói chuyện hai chiều theo thời gian thực với Gemini Live bằng bất kỳ ngôn ngữ nào.',
  voiceStart: 'Bắt đầu nói chuyện',
  voiceStop: 'Kết thúc cuộc gọi',
  voiceMute: 'Tắt micro',
  voiceUnmute: 'Bật micro',
  voiceSelectLabel: 'Giọng nói AI',
  voiceConnecting: 'Đang kết nối phiên giọng nói...',
  voiceConnected: 'Đang lắng nghe — hãy bắt đầu nói',
  voiceEnded: 'Phiên giọng nói đã kết thúc',
  voiceSaveToChat: 'Lưu nội dung vào đoạn chat',
  voiceUserLabel: 'Bạn',
  voiceAiLabel: 'Lumina AI',
  deleteConversation: 'Xóa cuộc trò chuyện',
  errInvalidName: 'Vui lòng nhập họ tên hợp lệ (2–120 ký tự).',
  errInvalidEmail: 'Địa chỉ email không hợp lệ.',
  errWeakPassword: 'Mật khẩu phải có ít nhất 6 ký tự.',
  errSuspendedAccount: 'Tài khoản của bạn đang bị tạm khóa bởi quản trị viên.',
  errRegistrationDisabled: 'Chức năng đăng ký mới hiện đang tạm đóng bởi quản trị viên.',
  themeToggle: 'Đổi giao diện Sáng / Tối',
  searchQuotaFallbackNotice:
    'Hạn mức Google Search tạm hết — đã trả lời trực tiếp bằng mô hình Gemini.',
  modeGeneral: 'Trợ lý chung',
  modeCoder: 'Lập trình Code',
  modeTranslator: 'Dịch & Biên tập',
  modeAnalyst: 'Phân tích dữ liệu',
  openCanvas: 'Mở Canvas',
  canvasTitle: 'Code Canvas',
  tabCode: 'Mã nguồn',
  tabPreview: 'Chạy thử / Xem trước',
  downloadFile: 'Tải tệp',
  askAiFix: 'Sửa lỗi',
  askAiExplain: 'Giải thích',
  askAiOptimize: 'Tối ưu code',
  askAiTests: 'Viết Unit Test',
  consoleOutput: 'Kết quả Console',
  regenerate: 'Tạo lại',
  editPrompt: 'Sửa',
  saveAndSend: 'Lưu & Gửi lại',
  cancel: 'Hủy',
  exportMarkdown: 'Xuất .md',
  renameConversation: 'Đổi tên cuộc trò chuyện',
  attachFileLabel: 'Đính kèm ảnh hoặc tệp code',
  starters: [
    {
      title: 'Tin tức công nghệ mới nhất',
      prompt: 'Tổng hợp các xu hướng AI và công nghệ nổi bật nhất tuần này kèm nguồn tham khảo.',
    },
    {
      title: 'Viết & tối ưu mã nguồn',
      prompt: 'Viết hàm TypeScript xử lý retry với exponential backoff và giải thích chi tiết.',
    },
    {
      title: 'Dịch thuật & giao tiếp đa ngôn ngữ',
      prompt: 'Dịch đoạn giới thiệu dự án phần mềm sang tiếng Anh, tiếng Nhật và tiếng Hàn chuyên nghiệp.',
    },
    {
      title: 'Lên kế hoạch học tập',
      prompt: 'Lập lộ trình 4 tuần học thiết kế hệ thống phân tán cho kỹ sư backend.',
    },
  ],
};

const EN_STRINGS: UIStrings = {
  brandName: 'Lumina AI',
  newChat: 'New Chat',
  searchChats: 'Search conversations...',
  today: 'Today',
  earlier: 'Earlier',
  noConversations: 'No conversations yet',
  welcomeTitle: 'Hello! How can I help you today?',
  welcomeSubtitle:
    'Chat across languages, ground answers with live Google Search, or launch real-time Live Voice conversation.',
  composerPlaceholder: 'Ask anything in any language (Enter to send, Shift+Enter for new line)...',
  webSearch: 'Web Search',
  deepReasoning: 'Deep Thinking',
  fastMode: 'Fast Mode',
  liveVoice: 'Live Voice',
  attachImage: 'Attach image',
  send: 'Send',
  stop: 'Stop',
  copy: 'Copy',
  copied: 'Copied',
  listen: 'Listen',
  listeningAudio: 'Playing...',
  sourcesTitle: 'Google Search Sources',
  signIn: 'Sign In',
  register: 'Register',
  signOut: 'Sign Out',
  continueWithGoogle: 'Continue with Google',
  continueAsGuest: 'Continue as Guest',
  guestBadge: 'Guest Mode',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  displayNameLabel: 'Full Name',
  preferredLanguageLabel: 'Preferred Language',
  authSubtitle: 'Sign in or create an account to save your chat history and sync preferences.',
  emailProviderNotice:
    'Email/Password sign-in must be enabled in Firebase Console (Authentication > Sign-in method). You can sign in right away with Google or open Console to enable it.',
  openFirebaseConsole: 'Open Firebase Auth Providers',
  unauthorizedDomainNotice:
    'This domain is not yet authorized in Firebase Authentication (Authorized domains). Add it in Firebase Console or continue with Email/Password or Guest Mode.',
  openAuthorizedDomains: 'Open Firebase Authorized Domains',
  verifyEmailNotice: 'Please verify your email address in your inbox to enable cloud sync.',
  resendVerification: 'Resend verification email',
  adminConsole: 'Admin Console',
  backToChat: 'Back to Chat',
  adminUsersTitle: 'User Management & Roles',
  adminSettingsTitle: 'AI Platform Settings',
  totalUsers: 'Total Users',
  activeAdmins: 'Admins',
  totalMessages: 'Total Messages',
  colUser: 'User',
  colEmail: 'Email',
  colRole: 'Role',
  colLanguage: 'Language',
  colMessages: 'Messages',
  colStatus: 'Status',
  colActions: 'Actions',
  roleAdmin: 'Admin',
  roleUser: 'User',
  statusActive: 'Active',
  statusSuspended: 'Suspended',
  promoteAdmin: 'Make Admin',
  demoteUser: 'Set User',
  suspendUser: 'Suspend',
  activateUser: 'Activate',
  systemPromptLabel: 'Default System Instruction',
  allowRegistrationLabel: 'Allow new user registration',
  enableSearchLabel: 'Enable Google Search Grounding',
  enableVoiceLabel: 'Enable Live API Voice Mode',
  saveSettings: 'Save Settings',
  settingsSaved: 'Settings saved successfully',
  voiceTitle: 'Real-Time Live Voice',
  voiceSubtitle: 'Speak naturally in real time with Gemini Live in any language.',
  voiceStart: 'Start Voice Call',
  voiceStop: 'End Call',
  voiceMute: 'Mute Mic',
  voiceUnmute: 'Unmute Mic',
  voiceSelectLabel: 'AI Voice',
  voiceConnecting: 'Connecting live voice session...',
  voiceConnected: 'Listening — speak naturally',
  voiceEnded: 'Voice session ended',
  voiceSaveToChat: 'Save transcript to chat',
  voiceUserLabel: 'You',
  voiceAiLabel: 'Lumina AI',
  deleteConversation: 'Delete conversation',
  errInvalidName: 'Please enter a valid full name (2–120 characters).',
  errInvalidEmail: 'Please enter a valid email address.',
  errWeakPassword: 'Password must be at least 6 characters.',
  errSuspendedAccount: 'Your account has been suspended by an administrator.',
  errRegistrationDisabled: 'New user registration is currently disabled by an administrator.',
  themeToggle: 'Toggle Light / Dark Theme',
  searchQuotaFallbackNotice:
    'Google Search grounding quota is temporarily unavailable — answered directly with Gemini.',
  modeGeneral: 'General',
  modeCoder: 'Code Pro',
  modeTranslator: 'Translator',
  modeAnalyst: 'Analyst',
  openCanvas: 'Open Canvas',
  canvasTitle: 'Code Canvas',
  tabCode: 'Code',
  tabPreview: 'Preview / Run',
  downloadFile: 'Download',
  askAiFix: 'Fix Bugs',
  askAiExplain: 'Explain',
  askAiOptimize: 'Optimize',
  askAiTests: 'Write Tests',
  consoleOutput: 'Console Output',
  regenerate: 'Regenerate',
  editPrompt: 'Edit',
  saveAndSend: 'Save & Send',
  cancel: 'Cancel',
  exportMarkdown: 'Export .md',
  renameConversation: 'Rename conversation',
  attachFileLabel: 'Attach image or code file',
  starters: [
    {
      title: 'Latest AI & Tech News',
      prompt: 'Summarize this week’s biggest breakthroughs in AI and software engineering with cited sources.',
    },
    {
      title: 'Code Architecture & Debug',
      prompt: 'Write a clean TypeScript exponential-backoff retry helper with jitter and unit tests.',
    },
    {
      title: 'Multilingual Localization',
      prompt: 'Translate a SaaS product launch announcement into natural Vietnamese, Japanese, and Spanish.',
    },
    {
      title: 'Structured Study Plan',
      prompt: 'Create a 4-week study roadmap for distributed systems engineering.',
    },
  ],
};

const TRANSLATIONS: Record<SupportedLanguage, UIStrings> = {
  vi: VI_STRINGS,
  en: EN_STRINGS,
  ja: {
    ...EN_STRINGS,
    newChat: '新しいチャット',
    searchChats: '会話を検索...',
    today: '今日',
    earlier: '以前',
    welcomeTitle: 'こんにちは！今日はどのようなお手伝いができますか？',
    welcomeSubtitle: '多言語チャット、Google検索グラウンディング、リアルタイム音声対話を1つのスタジオで。',
    composerPlaceholder: '任意の言語で入力してください（Enterで送信、Shift+Enterで改行）...',
    webSearch: 'Web検索',
    deepReasoning: '深い推論',
    fastMode: '高速モード',
    liveVoice: 'ライブ音声',
    signIn: 'ログイン',
    register: '新規登録',
    signOut: 'ログアウト',
    continueWithGoogle: 'Googleで続行',
    continueAsGuest: 'ゲストとして試す',
    adminConsole: '管理コンソール',
    backToChat: 'チャットに戻る',
    voiceTitle: 'リアルタイム音声対話',
    voiceStart: '通話を開始',
    voiceStop: '通話を終了',
  },
  ko: {
    ...EN_STRINGS,
    newChat: '새 채팅',
    searchChats: '대화 검색...',
    today: '오늘',
    earlier: '이전',
    welcomeTitle: '안녕하세요! 오늘 무엇을 도와드릴까요?',
    welcomeSubtitle: '다국어 대화, 실시간 Google 검색 기반 답변, 라이브 음성 대화를 지원합니다.',
    composerPlaceholder: '원하는 언어로 입력하세요 (Enter 전송, Shift+Enter 줄바꿈)...',
    webSearch: '웹 검색',
    deepReasoning: '심층 추론',
    fastMode: '빠른 모드',
    liveVoice: '라이브 음성',
    signIn: '로그인',
    register: '회원가입',
    signOut: '로그아웃',
    continueWithGoogle: 'Google로 계속하기',
    continueAsGuest: '게스트로 체험',
    adminConsole: '관리자 콘솔',
    backToChat: '채팅으로 돌아가기',
    voiceTitle: '실시간 라이브 음성',
    voiceStart: '음성 통화 시작',
    voiceStop: '통화 종료',
  },
  zh: {
    ...EN_STRINGS,
    newChat: '新对话',
    searchChats: '搜索对话记录...',
    today: '今天',
    earlier: '更早',
    welcomeTitle: '你好！今天有什么可以帮您？',
    welcomeSubtitle: '支持多语言对话、Google 搜索实时联网问答以及低延迟实时语音对话。',
    composerPlaceholder: '使用任意语言输入问题（Enter 发送，Shift+Enter 换行）...',
    webSearch: '联网搜索',
    deepReasoning: '深度思考',
    fastMode: '快速模式',
    liveVoice: '实时语音',
    signIn: '登录',
    register: '注册',
    signOut: '退出登录',
    continueWithGoogle: '使用 Google 登录',
    continueAsGuest: '以访客身份试用',
    adminConsole: '管理员控制台',
    backToChat: '返回对话',
    voiceTitle: '实时语音对话',
    voiceStart: '开始语音通话',
    voiceStop: '结束通话',
  },
  fr: {
    ...EN_STRINGS,
    newChat: 'Nouvelle discussion',
    searchChats: 'Rechercher des discussions...',
    today: "Aujourd'hui",
    earlier: 'Plus tôt',
    welcomeTitle: "Bonjour ! Comment puis-je vous aider aujourd'hui ?",
    welcomeSubtitle: 'Discutez en plusieurs langues, recherchez sur le web via Google Search ou lancez la voix en direct.',
    composerPlaceholder: 'Posez votre question dans n’importe quelle langue...',
    webSearch: 'Recherche Web',
    deepReasoning: 'Raisonnement approfondi',
    fastMode: 'Mode rapide',
    liveVoice: 'Voix en direct',
    signIn: 'Connexion',
    register: "S'inscrire",
    signOut: 'Déconnexion',
    continueWithGoogle: 'Continuer avec Google',
    continueAsGuest: 'Continuer en invité',
    adminConsole: 'Console Admin',
    backToChat: 'Retour au chat',
    voiceTitle: 'Voix en direct',
    voiceStart: 'Démarrer l’appel',
    voiceStop: 'Terminer l’appel',
  },
  es: {
    ...EN_STRINGS,
    newChat: 'Nueva conversación',
    searchChats: 'Buscar conversaciones...',
    today: 'Hoy',
    earlier: 'Anteriores',
    welcomeTitle: '¡Hola! ¿En qué puedo ayudarte hoy?',
    welcomeSubtitle: 'Conversa en varios idiomas, busca información en tiempo real con Google Search o usa Voz en Vivo.',
    composerPlaceholder: 'Escribe en cualquier idioma (Enter para enviar, Shift+Enter salto de línea)...',
    webSearch: 'Búsqueda Web',
    deepReasoning: 'Razonamiento profundo',
    fastMode: 'Modo rápido',
    liveVoice: 'Voz en vivo',
    signIn: 'Iniciar sesión',
    register: 'Registrarse',
    signOut: 'Cerrar sesión',
    continueWithGoogle: 'Continuar con Google',
    continueAsGuest: 'Continuar como invitado',
    adminConsole: 'Consola Admin',
    backToChat: 'Volver al chat',
    voiceTitle: 'Voz en vivo en tiempo real',
    voiceStart: 'Iniciar llamada',
    voiceStop: 'Finalizar llamada',
  },
};

export function getStrings(lang: SupportedLanguage): UIStrings {
  return TRANSLATIONS[lang] ?? VI_STRINGS;
}

export function getLanguageMeta(lang: SupportedLanguage): LanguageMeta {
  return LANGUAGE_LIST.find((l) => l.code === lang) ?? LANGUAGE_LIST[0];
}
