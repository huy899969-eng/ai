export type SupportedLanguage = 'vi' | 'en' | 'ja' | 'ko' | 'zh' | 'fr' | 'es';

export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  preferredLanguage: SupportedLanguage;
  isActive: boolean;
  messageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  language: SupportedLanguage;
  usedSearch: boolean;
  sourceUrls: string[];
  sources?: GroundingSource[];
  imagePreview?: string;
  createdAt?: number | unknown;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  language: SupportedLanguage;
  searchEnabled: boolean;
  messageCount: number;
  createdAt?: number | unknown;
  updatedAt?: number | unknown;
}

export interface AppSettings {
  defaultSystemPrompt: string;
  allowRegistration: boolean;
  enableSearchGrounding: boolean;
  enableVoiceMode: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface VoicePreset {
  id: string;
  name: string;
  description: string;
}

export type AssistantMode = 'general' | 'coder' | 'translator' | 'analyst';

export interface TextAttachment {
  name: string;
  content: string;
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}
