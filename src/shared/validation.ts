import type { GroundingSource, SupportedLanguage } from './types.ts';

// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const MAX_ID_LENGTH = 128;
export const MAX_EMAIL_LENGTH = 255;
export const MAX_DISPLAY_NAME_LENGTH = 120;
export const MAX_TITLE_LENGTH = 160;
export const MAX_MESSAGE_LENGTH = 32000;
export const MAX_SYSTEM_PROMPT_LENGTH = 2000;
export const MAX_SOURCE_URLS = 10;

export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  'vi',
  'en',
  'ja',
  'ko',
  'zh',
  'fr',
  'es',
] as const;

export const BOOTSTRAP_ADMIN_EMAIL = 'huy899969@gmail.com';

export function isValidId(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= MAX_ID_LENGTH &&
    VALID_ID_REGEX.test(value)
  );
}

export function isSupportedLanguage(lang: string): lang is SupportedLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(lang);
}

export function isValidEmail(email: string): boolean {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length < 3 || trimmed.length > MAX_EMAIL_LENGTH) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function sanitizeUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function truncateTitle(text: string, maxLen = MAX_TITLE_LENGTH): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, Math.max(1, maxLen - 3)).trimEnd() + '...';
}

export function clampMessageContent(text: string): string {
  return text.slice(0, MAX_MESSAGE_LENGTH);
}

export function validateRegistrationInput(input: {
  displayName: string;
  email: string;
  password: string;
}): { valid: boolean; errorKey?: string } {
  const name = input.displayName.trim();
  if (name.length < 2 || name.length > MAX_DISPLAY_NAME_LENGTH) {
    return { valid: false, errorKey: 'errInvalidName' };
  }
  if (!isValidEmail(input.email)) {
    return { valid: false, errorKey: 'errInvalidEmail' };
  }
  if (typeof input.password !== 'string' || input.password.length < 6) {
    return { valid: false, errorKey: 'errWeakPassword' };
  }
  return { valid: true };
}

export function extractGroundingSources(rawChunks: unknown): GroundingSource[] {
  if (!Array.isArray(rawChunks)) return [];
  const seen = new Set<string>();
  const results: GroundingSource[] = [];

  for (const chunk of rawChunks) {
    if (!chunk || typeof chunk !== 'object') continue;
    const web = (chunk as { web?: { uri?: unknown; title?: unknown } }).web;
    if (!web || typeof web.uri !== 'string') continue;
    const safeUrl = sanitizeUrl(web.uri);
    if (!safeUrl || seen.has(safeUrl)) continue;
    seen.add(safeUrl);
    const title =
      typeof web.title === 'string' && web.title.trim().length > 0
        ? web.title.trim().slice(0, 140)
        : new URL(safeUrl).hostname;
    results.push({ title, url: safeUrl });
    if (results.length >= MAX_SOURCE_URLS) break;
  }
  return results;
}

export function generateSafeId(prefix = 'id'): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  const raw = `${prefix}_${ts}_${randomPart}`;
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, MAX_ID_LENGTH);
}

export function formatApiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  let extracted = raw;
  let statusCode: number | undefined;

  for (let depth = 0; depth < 3; depth++) {
    const trimmed = extracted.trim();
    const jsonStart = trimmed.indexOf('{');
    const jsonCandidate = jsonStart >= 0 ? trimmed.slice(jsonStart) : trimmed;
    try {
      const parsed = JSON.parse(jsonCandidate) as {
        code?: number;
        status?: string;
        message?: string;
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') statusCode = parsed.error.code;
        if (typeof parsed.error.message === 'string') {
          extracted = parsed.error.message;
          continue;
        }
      }
      if (typeof parsed?.code === 'number') statusCode = parsed.code;
      if (typeof parsed?.message === 'string') {
        extracted = parsed.message;
        continue;
      }
      break;
    } catch {
      break;
    }
  }

  if (statusCode === 429 || /RESOURCE_EXHAUSTED|quota/i.test(extracted)) {
    return 'Gemini API quota exceeded (429). Please wait ~60 seconds or check your API key quota in Google AI Studio.';
  }
  if (statusCode === 503 || /UNAVAILABLE|high demand|overloaded/i.test(extracted)) {
    return 'Gemini model is experiencing temporary high demand (503). Please try again in a few seconds.';
  }
  if (statusCode === 403 || (statusCode === 400 && /API_KEY|PERMISSION_DENIED/i.test(extracted))) {
    return 'Gemini API key is missing or unauthorized. Please verify your key in Settings > Secrets.';
  }
  return extracted.replace(/\s+/g, ' ').trim().slice(0, 280) || 'Unable to generate AI response.';
}

export function isPreviewableLanguage(lang: string): boolean {
  const normalized = lang.trim().toLowerCase();
  return ['html', 'htm', 'svg', 'javascript', 'js', 'css'].includes(normalized);
}

export function getFileExtensionForLanguage(lang: string): string {
  const map: Record<string, string> = {
    typescript: 'ts',
    ts: 'ts',
    tsx: 'tsx',
    javascript: 'js',
    js: 'js',
    jsx: 'jsx',
    python: 'py',
    py: 'py',
    html: 'html',
    htm: 'html',
    css: 'css',
    svg: 'svg',
    json: 'json',
    sql: 'sql',
    bash: 'sh',
    sh: 'sh',
    markdown: 'md',
    md: 'md',
    yaml: 'yml',
    yml: 'yml',
  };
  return map[lang.trim().toLowerCase()] ?? 'txt';
}

export function buildSandboxedPreviewHtml(code: string, lang: string): string {
  const normalized = lang.trim().toLowerCase();
  const consoleBridge = `<script>
    (function () {
      function send(level, args) {
        try {
          var text = Array.prototype.slice.call(args).map(function (a) {
            return typeof a === 'object' ? JSON.stringify(a) : String(a);
          }).join(' ');
          parent.postMessage({ source: 'lumina-canvas', level: level, text: text }, '*');
        } catch (e) {}
      }
      var origLog = console.log, origErr = console.error, origWarn = console.warn;
      console.log = function () { send('log', arguments); origLog.apply(console, arguments); };
      console.error = function () { send('error', arguments); origErr.apply(console, arguments); };
      console.warn = function () { send('warn', arguments); origWarn.apply(console, arguments); };
      window.addEventListener('error', function (ev) {
        send('error', [ev.message || 'Runtime error']);
      });
    })();
  <\/script>`;

  if (normalized === 'html' || normalized === 'htm') {
    if (/<head[^>]*>/i.test(code)) {
      return code.replace(/<head[^>]*>/i, (m) => `${m}${consoleBridge}`);
    }
    return `<!doctype html><html><head><meta charset="utf-8">${consoleBridge}</head><body>${code}</body></html>`;
  }
  if (normalized === 'svg') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;font-family:sans-serif}</style>${consoleBridge}</head><body>${code}</body></html>`;
  }
  if (normalized === 'css') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>${code}</style>${consoleBridge}</head><body><div class="preview-box"><h2>CSS Preview</h2><p>Sample paragraph inside <code>.preview-box</code>.</p><button>Button</button></div></body></html>`;
  }
  // javascript / js
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:16px;font-family:ui-monospace,monospace;font-size:13px;color:#0f172a;background:#fff}</style>${consoleBridge}</head><body><div id="app"></div><script>
    try {
      ${code.replace(/<\/script>/gi, '<\\/script>')}
    } catch (err) {
      console.error(err && err.message ? err.message : String(err));
    }
  <\/script></body></html>`;
}

export function formatConversationAsMarkdown(
  title: string,
  messages: { role: string; content: string }[],
): string {
  const safeTitle = title.trim() || 'Conversation';
  const header = `# ${safeTitle}\n\n`;
  const body = messages
    .map((m) => `## ${m.role === 'user' ? 'User' : 'Lumina AI'}\n\n${m.content.trim()}`)
    .join('\n\n---\n\n');
  return header + body + '\n';
}

export function normalizeLatexDelimiters(markdown: string): string {
  // Split around fenced code blocks and inline code spans so code isn't altered
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg;
      // Convert \[ ... \] to block math $$ ... $$
      let out = seg.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => {
        return `\n$$\n${inner.trim()}\n$$\n`;
      });
      // Convert \( ... \) to inline math $ ... $
      out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner: string) => {
        return `$${inner.trim()}$`;
      });
      return out;
    })
    .join('');
}

