import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Check, Code2, Copy } from 'lucide-react';
import { normalizeLatexDelimiters, sanitizeUrl } from '../shared/validation.ts';

interface CodeBlockProps {
  className?: string;
  children?: React.ReactNode;
  onOpenCanvas?: (code: string, language: string) => void;
  openCanvasLabel?: string;
}

function CodeBlock({
  className,
  children,
  onOpenCanvas,
  openCanvasLabel = 'Open Canvas',
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || '');
  const lang = match?.[1] ?? 'text';
  const text = String(children ?? '').replace(/\n$/, '');

  const handleCopy = () => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!match && !text.includes('\n')) {
    return (
      <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.875em] font-mono text-slate-800 dark:text-slate-200">
        {children}
      </code>
    );
  }

  return (
    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 text-xs text-slate-400">
        <span className="font-mono">{lang === 'text' ? 'code' : lang}</span>
        <div className="flex items-center gap-1.5">
          {onOpenCanvas && (
            <button
              type="button"
              onClick={() => onOpenCanvas(text, lang)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-800 text-sky-400 transition-colors whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{openCanvasLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-800 text-slate-300 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs leading-relaxed font-mono">
        <code>{text}</code>
      </pre>
    </div>
  );
}

interface MarkdownRendererProps {
  content: string;
  onOpenCanvas?: (code: string, language: string) => void;
  openCanvasLabel?: string;
}

export function MarkdownRenderer({
  content,
  onOpenCanvas,
  openCanvasLabel,
}: MarkdownRendererProps) {
  const normalizedContent = normalizeLatexDelimiters(content);
  return (
    <div className="prose-chat text-[15px] leading-[1.65] text-slate-800 dark:text-slate-200 space-y-3 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: 'ignore', throwOnError: false }]]}
        components={{
          a: ({ href, children }) => {
            const safe = href ? sanitizeUrl(href) : null;
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-600 dark:text-sky-400 underline underline-offset-2 hover:opacity-80"
              >
                {children}
              </a>
            );
          },
          code: ({ className, children }) => (
            <CodeBlock
              className={className}
              onOpenCanvas={onOpenCanvas}
              openCanvasLabel={openCanvasLabel}
            >
              {children}
            </CodeBlock>
          ),
          p: ({ children }) => <p className="leading-[1.65]">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          h1: ({ children }) => (
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white mt-4 mb-2">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-3 mb-1.5">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-3 mb-1">
              {children}
            </h3>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-sm text-left tabular-nums">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-medium bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-slate-100 dark:border-slate-800/70">
              {children}
            </td>
          ),
          blockquote: ({ children }) => (
            <blockquote className="pl-3.5 py-1 italic text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 rounded-r-md">
              {children}
            </blockquote>
          ),
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
}
