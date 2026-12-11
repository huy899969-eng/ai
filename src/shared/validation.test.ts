import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSandboxedPreviewHtml,
  extractGroundingSources,
  formatApiErrorMessage,
  formatConversationAsMarkdown,
  generateSafeId,
  getFileExtensionForLanguage,
  isPreviewableLanguage,
  isSupportedLanguage,
  isValidEmail,
  isValidId,
  MAX_SOURCE_URLS,
  normalizeLatexDelimiters,
  sanitizeUrl,
  truncateTitle,
  validateRegistrationInput,
} from './validation';
import { getLanguageMeta, getStrings, LANGUAGE_LIST } from './i18n';

test('formatApiErrorMessage unwraps nested Gemini 429 quota JSON cleanly', () => {
  const nested = JSON.stringify({
    error: {
      code: 429,
      message: JSON.stringify({
        error: {
          code: 429,
          status: 'RESOURCE_EXHAUSTED',
          message: 'You exceeded your current quota',
        },
      }),
    },
  });
  const formatted = formatApiErrorMessage(new Error(nested));
  assert.match(formatted, /quota exceeded \(429\)/i);
  assert.ok(!formatted.includes('{"error"'));
});

test('formatApiErrorMessage unwraps prefixed 503 UNAVAILABLE JSON cleanly', () => {
  const prefixed =
    'got status: UNAVAILABLE. {"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.","status":"UNAVAILABLE"}}';
  const formatted = formatApiErrorMessage(new Error(prefixed));
  assert.match(formatted, /high demand \(503\)/i);
  assert.ok(!formatted.includes('{"error"'));
});

test('isValidId enforces blueprint pattern and max length', () => {
  assert.equal(isValidId('conv_123-abc'), true);
  assert.equal(isValidId(''), false);
  assert.equal(isValidId('bad/id'), false);
  assert.equal(isValidId('a'.repeat(129)), false);
});

test('sanitizeUrl allows only http and https protocols', () => {
  assert.equal(sanitizeUrl('https://example.com/path'), 'https://example.com/path');
  assert.equal(sanitizeUrl('http://localhost:3000'), 'http://localhost:3000/');
  assert.equal(sanitizeUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeUrl('data:text/html,<script>'), null);
});

test('validateRegistrationInput rejects invalid name, email, and weak password', () => {
  assert.equal(
    validateRegistrationInput({ displayName: 'A', email: 'a@b.com', password: 'password1' }).valid,
    false,
  );
  assert.equal(
    validateRegistrationInput({ displayName: 'Minh Anh', email: 'not-an-email', password: 'password1' }).valid,
    false,
  );
  assert.equal(
    validateRegistrationInput({ displayName: 'Minh Anh', email: 'minh@example.com', password: '123' }).valid,
    false,
  );
  assert.equal(
    validateRegistrationInput({ displayName: 'Minh Anh', email: 'minh@example.com', password: 'secret123' }).valid,
    true,
  );
  assert.equal(isValidEmail('user@domain.com'), true);
});

test('extractGroundingSources deduplicates, sanitizes, and caps at MAX_SOURCE_URLS', () => {
  const raw = Array.from({ length: 15 }, (_, i) => ({
    web: {
      uri: `https://example.com/article-${i}`,
      title: `Article ${i}`,
    },
  }));
  raw.push({ web: { uri: 'https://example.com/article-0', title: 'Duplicate' } });
  raw.push({ web: { uri: 'javascript:alert(1)', title: 'Bad' } });

  const sources = extractGroundingSources(raw);
  assert.equal(sources.length, MAX_SOURCE_URLS);
  assert.equal(sources[0].url, 'https://example.com/article-0');
});

test('truncateTitle and generateSafeId respect constraints', () => {
  assert.equal(truncateTitle('   Hello   world   '), 'Hello world');
  assert.equal(truncateTitle(''), 'New Conversation');
  const id = generateSafeId('conv');
  assert.equal(isValidId(id), true);
});

test('i18n supports all 7 languages consistently', () => {
  assert.equal(LANGUAGE_LIST.length, 7);
  for (const lang of LANGUAGE_LIST) {
    assert.equal(isSupportedLanguage(lang.code), true);
    const strings = getStrings(lang.code);
    assert.ok(strings.welcomeTitle.length > 0);
    assert.ok(strings.starters.length >= 4);
    assert.equal(getLanguageMeta(lang.code).code, lang.code);
  }
});

test('Code Canvas preview utilities detect previewable languages and build sandboxed HTML', () => {
  assert.equal(isPreviewableLanguage('html'), true);
  assert.equal(isPreviewableLanguage('JavaScript'), true);
  assert.equal(isPreviewableLanguage('svg'), true);
  assert.equal(isPreviewableLanguage('python'), false);
  assert.equal(getFileExtensionForLanguage('typescript'), 'ts');
  assert.equal(getFileExtensionForLanguage('python'), 'py');

  const jsHtml = buildSandboxedPreviewHtml('console.log("hi"); </script>', 'js');
  assert.ok(jsHtml.includes('lumina-canvas'));
  assert.ok(jsHtml.includes('<\\/script>'));
});

test('formatConversationAsMarkdown produces structured Markdown transcript', () => {
  const md = formatConversationAsMarkdown('My Chat', [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'Hi there!' },
  ]);
  assert.match(md, /^# My Chat/);
  assert.match(md, /## User\n\nHello/);
  assert.match(md, /## Lumina AI\n\nHi there!/);
});

test('normalizeLatexDelimiters converts \\(...\\) and \\[...\\] without touching code blocks', () => {
  const input = [
    'Inline \\(x^2 + y^2\\) and block:',
    '\\[\\frac{1}{2}\\]',
    '```ts',
    'const s = "\\(not_math\\)";',
    '```',
  ].join('\n');
  const out = normalizeLatexDelimiters(input);
  assert.ok(out.includes('$x^2 + y^2$'));
  assert.ok(out.includes('$$\n\\frac{1}{2}\n$$'));
  assert.ok(out.includes('const s = "\\(not_math\\)";'));
});


