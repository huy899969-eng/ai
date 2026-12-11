import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { getStrings } from '../shared/i18n.ts';
import type { SupportedLanguage } from '../shared/types.ts';
import {
  buildSandboxedPreviewHtml,
  getFileExtensionForLanguage,
  isPreviewableLanguage,
} from '../shared/validation.ts';

interface CodeCanvasDrawerProps {
  isOpen: boolean;
  initialCode: string;
  initialLanguage: string;
  language: SupportedLanguage;
  onClose: () => void;
  onAskAiAction: (prompt: string) => void;
}

interface ConsoleEntry {
  id: string;
  level: 'log' | 'warn' | 'error';
  text: string;
}

export function CodeCanvasDrawer({
  isOpen,
  initialCode,
  initialLanguage,
  language,
  onClose,
  onAskAiAction,
}: CodeCanvasDrawerProps) {
  const strings = getStrings(language);
  const [code, setCode] = useState(initialCode);
  const [codeLang, setCodeLang] = useState(initialLanguage || 'text');
  const [activeTab, setActiveTab] = useState<'code' | 'preview'>('code');
  const [previewKey, setPreviewKey] = useState(0);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [copied, setCopied] = useState(false);

  const canPreview = isPreviewableLanguage(codeLang);

  useEffect(() => {
    if (!isOpen) return;
    setCode(initialCode);
    setCodeLang(initialLanguage || 'text');
    setActiveTab('code');
    setConsoleLogs([]);
    setPreviewKey((k) => k + 1);
  }, [isOpen, initialCode, initialLanguage]);

  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: unknown;
        level?: unknown;
        text?: unknown;
      } | null;
      if (!data || data.source !== 'lumina-canvas') return;
      const level =
        data.level === 'error' || data.level === 'warn' ? data.level : 'log';
      const text = typeof data.text === 'string' ? data.text : String(data.text ?? '');
      setConsoleLogs((prev) => [
        ...prev.slice(-49),
        { id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, level, text },
      ]);
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isOpen]);

  const previewHtml = useMemo(() => {
    if (!canPreview || activeTab !== 'preview') return '';
    return buildSandboxedPreviewHtml(code, codeLang);
  }, [canPreview, activeTab, code, codeLang]);

  if (!isOpen) return null;

  const handleCopy = () => {
    void navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const ext = getFileExtensionForLanguage(codeLang);
    const filename = `lumina-snippet.${ext}`;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const runPreview = () => {
    setConsoleLogs([]);
    setActiveTab('preview');
    setPreviewKey((k) => k + 1);
  };

  const triggerAiAction = (directive: string) => {
    const trimmed = code.slice(0, 12000);
    const prompt = `${directive}\n\n\`\`\`${codeLang}\n${trimmed}\n\`\`\``;
    onAskAiAction(prompt);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.canvasTitle}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45"
    >
      <div className="w-full max-w-2xl h-full bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="h-14 shrink-0 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Code2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {strings.canvasTitle}
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
              {codeLang}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? strings.copied : strings.copy}</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{strings.downloadFile}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={strings.cancel}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs & Quick AI Code Actions */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              aria-pressed={activeTab === 'code'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'code'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{strings.tabCode}</span>
            </button>

            {canPreview && (
              <button
                type="button"
                onClick={runPreview}
                aria-pressed={activeTab === 'preview'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'preview'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {activeTab === 'preview' ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{strings.tabPreview}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                triggerAiAction(
                  language === 'vi'
                    ? 'Hãy kiểm tra và sửa mọi lỗi tiềm ẩn trong đoạn code sau, giải thích ngắn gọn phần đã sửa:'
                    : 'Find and fix any bugs or edge cases in this code, and summarize the fixes:',
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-sky-600 dark:text-sky-400" />
              <span>{strings.askAiFix}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerAiAction(
                  language === 'vi'
                    ? 'Hãy giải thích từng bước cách hoạt động của đoạn code sau:'
                    : 'Explain step-by-step how this code works:',
                )
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {strings.askAiExplain}
            </button>
            <button
              type="button"
              onClick={() =>
                triggerAiAction(
                  language === 'vi'
                    ? 'Hãy tối ưu hiệu năng và độ sạch cho đoạn code sau:'
                    : 'Refactor and optimize this code for clarity and performance:',
                )
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {strings.askAiOptimize}
            </button>
            <button
              type="button"
              onClick={() =>
                triggerAiAction(
                  language === 'vi'
                    ? 'Hãy viết bộ unit test đầy đủ cho đoạn code sau:'
                    : 'Write comprehensive unit tests covering normal and edge cases for this code:',
                )
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {strings.askAiTests}
            </button>
          </div>
        </div>

        {/* Main Workspace: Editor OR Sandboxed Preview + Console */}
        <div className="flex-1 min-h-0 flex flex-col">
          {activeTab === 'code' ? (
            <div className="flex-1 min-h-0 p-4 flex flex-col">
              <label htmlFor="code-canvas-editor" className="sr-only">
                {strings.canvasTitle}
              </label>
              <textarea
                id="code-canvas-editor"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="flex-1 w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 bg-white">
                <iframe
                  key={previewKey}
                  title="Code Canvas Preview"
                  sandbox="allow-scripts"
                  srcDoc={previewHtml}
                  className="w-full h-full border-0 bg-white"
                />
              </div>

              <div className="h-36 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200 flex flex-col">
                <div className="px-3.5 py-1.5 border-b border-slate-800 flex items-center gap-2 text-[11px] font-medium text-slate-400">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>{strings.consoleOutput}</span>
                </div>
                <div className="flex-1 overflow-y-auto px-3.5 py-2 font-mono text-xs space-y-1">
                  {consoleLogs.length === 0 ? (
                    <div className="text-slate-500">—</div>
                  ) : (
                    consoleLogs.map((entry) => (
                      <div
                        key={entry.id}
                        className={
                          entry.level === 'error'
                            ? 'text-red-400'
                            : entry.level === 'warn'
                              ? 'text-amber-300'
                              : 'text-slate-200'
                        }
                      >
                        &gt; {entry.text}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
