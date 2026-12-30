import React, { useMemo } from 'react';
import katex from 'katex';
import { ZoomIn } from 'lucide-react';
import { parseBlocks, parseInline, resolveAssetUrl } from '../utils/mathParser';

function renderKatexHtml(latex, displayMode) {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      output: 'htmlAndMathml',
    });
  } catch {
    return latex;
  }
}

function InlineTokens({ tokens, onImageClick }) {
  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'text':
        return <React.Fragment key={idx}>{token.content}</React.Fragment>;
      case 'br':
        return <br key={idx} />;
      case 'math-inline':
        return (
          <span
            key={idx}
            className="inline-block align-baseline mx-[1px]"
            dangerouslySetInnerHTML={{ __html: renderKatexHtml(token.content, false) }}
          />
        );
      case 'bold':
        return (
          <strong key={idx} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            <InlineTokens tokens={token.children} onImageClick={onImageClick} />
          </strong>
        );
      case 'code':
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded text-[0.9em] font-mono"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            {token.content}
          </code>
        );
      case 'image-inline': {
        const resolvedSrc = resolveAssetUrl(token.src);
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onImageClick?.({ src: resolvedSrc, alt: token.alt })}
            className="group relative inline-flex flex-col items-center my-2 rounded-xl overflow-hidden diagram-frame p-2 transition hover:opacity-95 focus:outline-none focus:ring-2"
            title="点击放大查看配图"
          >
            <img
              src={resolvedSrc}
              alt={token.alt}
              loading="lazy"
              className="max-h-60 w-auto object-contain rounded"
            />
            <span
              className="mt-1.5 inline-flex items-center gap-1 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <ZoomIn className="w-3.5 h-3.5" />
              {token.alt}（点击放大）
            </span>
          </button>
        );
      }
      default:
        return null;
    }
  });
}

/**
 * KaTeX 数学公式与配图渲染组件
 * - inline=true：单行/选项模式（不产生外层块级间距）
 * - inline=false：完整段落、列表、块级公式与可点击放大的题目配图
 */
export default function MathText({ text, inline = false, onImageClick, className = '' }) {
  const parsed = useMemo(() => {
    if (!text) return [];
    return inline ? parseInline(String(text)) : parseBlocks(String(text));
  }, [text, inline]);

  if (!text) return null;

  if (inline) {
    return (
      <span className={className}>
        <InlineTokens tokens={parsed} onImageClick={onImageClick} />
      </span>
    );
  }

  return (
    <div className={`space-y-3 leading-relaxed ${className}`}>
      {parsed.map((block, idx) => {
        if (block.type === 'math-block') {
          return (
            <div
              key={idx}
              className="overflow-x-auto py-1"
              dangerouslySetInnerHTML={{ __html: renderKatexHtml(block.content, true) }}
            />
          );
        }

        if (block.type === 'image') {
          const resolvedSrc = resolveAssetUrl(block.src);
          return (
            <figure key={idx} className="my-4 flex flex-col items-center">
              <button
                type="button"
                onClick={() => onImageClick?.({ src: resolvedSrc, alt: block.alt })}
                className="group relative rounded-xl diagram-frame p-3 sm:p-4 max-w-full cursor-zoom-in transition-transform duration-200 hover:scale-[1.01] focus:outline-none focus:ring-2"
                aria-label={`放大查看：${block.alt}`}
              >
                <img
                  src={resolvedSrc}
                  alt={block.alt}
                  loading="lazy"
                  className="max-h-72 sm:max-h-80 w-auto max-w-full object-contain rounded-lg mx-auto"
                />
                <span
                  className="absolute right-3 bottom-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium shadow-sm opacity-90 group-hover:opacity-100 transition"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.72)',
                    color: '#F8FAFC',
                  }}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  点击放大
                </span>
              </button>
              {block.alt && (
                <figcaption className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {block.alt}
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.type === 'list') {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1.5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>
                  <InlineTokens tokens={parseInline(item)} onImageClick={onImageClick} />
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-wrap">
            <InlineTokens tokens={parseInline(block.content)} onImageClick={onImageClick} />
          </p>
        );
      })}
    </div>
  );
}
