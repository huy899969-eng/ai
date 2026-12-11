import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import { getLanguageMeta } from '../src/shared/i18n.ts';
import type {
  AssistantMode,
  ChatTurnInput,
  SupportedLanguage,
  TextAttachment,
} from '../src/shared/types.ts';

export function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

const initialApiKey = getGeminiApiKey();
if (!initialApiKey) {
  console.warn('GEMINI_API_KEY is not set. AI endpoints will return a configuration error.');
}

// Default Gemini client for generateContent / generateContentStream
export const ai = new GoogleGenAI({
  apiKey: initialApiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Live API (BidiGenerateContent) & /voices
export const liveAi = new GoogleGenAI({
  apiKey: initialApiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Text-to-Speech (gemini-3.8-flash-lite-tts)
export const ttsAi = new GoogleGenAI({
  apiKey: initialApiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const MODE_DIRECTIVES: Record<AssistantMode, string> = {
  general: 'Provide clear, well-structured, and helpful answers across any topic.',
  coder:
    'Act as a senior software architect and coding specialist. Provide clean, idiomatic, production-ready code with clear fenced language tags (e.g., ```ts, ```html, ```python), highlight edge cases, and keep explanations concise and actionable.',
  translator:
    'Act as an expert multilingual translator and editor. Preserve nuance, tone, and domain terminology accurately, and provide alternatives when helpful.',
  analyst:
    'Act as a structured research and data analyst. Organize comparisons in crisp Markdown tables, show step-by-step reasoning, and summarize key takeaways.',
};

export function buildSystemInstruction(
  language: SupportedLanguage,
  customPrompt?: string,
  mode: AssistantMode = 'general',
): string {
  const meta = getLanguageMeta(language);
  const base = [
    'You are Lumina AI, an intelligent, accurate, and warm multilingual AI assistant.',
    meta.aiDirective,
    MODE_DIRECTIVES[mode] ?? MODE_DIRECTIVES.general,
    'Always match the user’s active language if they switch languages mid-conversation.',
    'Format structured explanations clearly with Markdown headings, lists, and fenced code blocks when helpful.',
    'For mathematical formulas, use clean KaTeX-compatible LaTeX wrapped in $...$ for inline math or $$...$$ for display math (never escape backslashes improperly).',
    'When Google Search grounding is active, synthesize up-to-date facts clearly without inventing citations.',
  ];
  if (customPrompt && customPrompt.trim().length > 0) {
    base.push(`Workspace administrator instruction: ${customPrompt.trim()}`);
  }
  return base.join('\n');
}

export function buildChatContents(
  history: ChatTurnInput[],
  latestMessage: string,
  image?: { data: string; mimeType: string },
  textFile?: TextAttachment,
): Content[] {
  const contents: Content[] = history.slice(-20).map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));

  const latestParts: Content['parts'] = [];
  if (image && image.data && image.mimeType) {
    latestParts.push({
      inlineData: {
        data: image.data,
        mimeType: image.mimeType,
      },
    });
  }
  const finalPromptText = textFile
    ? `Attached file (${textFile.name}):\n\`\`\`\n${textFile.content}\n\`\`\`\n\n${latestMessage}`
    : latestMessage;

  latestParts.push({ text: finalPromptText });

  contents.push({
    role: 'user',
    parts: latestParts,
  });

  return contents;
}

export function getThinkingLevel(deepThinking: boolean): ThinkingLevel {
  return deepThinking ? ThinkingLevel.HIGH : ThinkingLevel.LOW;
}
