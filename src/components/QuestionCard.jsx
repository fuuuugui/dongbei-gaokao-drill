import React, { useMemo, useRef } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import MathText from './MathText';
import { MASTERY_OPTIONS, SUBJECTS } from '../constants/subjects';
import { normalizeHints, resolveAssetUrl } from '../utils/mathParser';

function parseOption(rawOption, index) {
  const fallbackLetter = String.fromCharCode(65 + index);
  const str = String(rawOption || '').trim();
  const match = str.match(/^([A-H])\s*[.、．:：)]\s*(.*)$/s);
  if (match) {
    return { letter: match[1].toUpperCase(), body: match[2].trim() };
  }
  return { letter: fallbackLetter, body: str };
}

function extractAnswerLetters(answer) {
  if (!answer) return [];
  const cleaned = String(answer).trim().toUpperCase();
  if (/^[A-H]+$/.test(cleaned)) {
    return cleaned.split('');
  }
  const lettersOnly = cleaned.replace(/[^A-H]/g, '');
  if (lettersOnly.length > 0 && cleaned.length <= 8) {
    return Array.from(new Set(lettersOnly.split('')));
  }
  return [];
}

function normalizeExtraImages(images) {
  if (!Array.isArray(images)) return [];
  return images
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { src: resolveAssetUrl(item), alt: `题目配图 ${idx + 1}` };
      }
      if (item && typeof item === 'object' && (item.src || item.url)) {
        return {
          src: resolveAssetUrl(item.src || item.url),
          alt: item.alt || item.caption || `题目配图 ${idx + 1}`,
        };
      }
      return null;
    })
    .filter(Boolean);
}

export default function QuestionCard({
  subjectKey,
  question,
  index,
  total,
  masteryStatus,
  inWrongBook,
  selectedOptions,
  revealedHintCount,
  showSolution,
  onRevealNextHint,
  onResetHints,
  onToggleSolution,
  onToggleOption,
  onClearSelection,
  onMarkMastery,
  onToggleWrongBook,
  onPrev,
  onNext,
  onImageClick,
  onTagClick,
}) {
  const subject = SUBJECTS[subjectKey];
  const swipeStartRef = useRef(null);

  const hints = useMemo(() => normalizeHints(question.hint), [question.hint]);
  const parsedOptions = useMemo(
    () => (Array.isArray(question.options) ? question.options.map(parseOption) : []),
    [question.options]
  );
  const extraImages = useMemo(() => normalizeExtraImages(question.images), [question.images]);
  const answerLetters = useMemo(() => extractAnswerLetters(question.answer), [question.answer]);

  const isChoiceQuestion = parsedOptions.length > 0;
  const isMultipleChoice =
    Boolean(question.type && question.type.includes('多选')) || answerLetters.length > 1;

  const hasSelection = selectedOptions.length > 0;
  const isUserCorrect =
    showSolution &&
    isChoiceQuestion &&
    hasSelection &&
    answerLetters.length > 0 &&
    selectedOptions.length === answerLetters.length &&
    answerLetters.every((letter) => selectedOptions.includes(letter));

  const difficultyStyle =
    question.difficulty === '拔高' || question.difficulty === '难题'
      ? { backgroundColor: 'var(--status-unknown-bg)', color: 'var(--status-unknown)' }
      : question.difficulty === '基础'
        ? { backgroundColor: 'var(--status-mastered-bg)', color: 'var(--status-mastered)' }
        : { backgroundColor: 'var(--status-fuzzy-bg)', color: 'var(--status-fuzzy)' };

  // 手机端左右轻滑切题（自动避开宽公式横向滚动区域）
  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    if (e.target instanceof Element && e.target.closest('.katex-display')) {
      swipeStartRef.current = null;
      return;
    }
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
  };

  const handleTouchEnd = (e) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed < 500 && Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0) onNext();
      else onPrev();
    }
  };

  return (
    <article
      className="surface-card rounded-2xl overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 卡片顶部：元数据与错题本标记 */}
      <div
        className="px-4 sm:px-7 py-3.5 sm:py-4 border-b flex flex-wrap items-center justify-between gap-2.5"
        style={{
          borderColor: 'var(--border-color)',
          backgroundColor: 'color-mix(in srgb, var(--bg-subtle) 45%, var(--bg-surface))',
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span
            className="text-xs font-bold px-2.5 py-1 rounded-lg"
            style={{
              backgroundColor: subject.accentSoftVar,
              color: subject.accentVar,
            }}
          >
            {index + 1} / {total}
          </span>
          {question.province && (
            <span
              className="text-xs font-medium px-2 sm:px-2.5 py-1 rounded-lg border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              {question.province}
            </span>
          )}
          {question.type && (
            <span
              className="text-xs font-medium px-2 sm:px-2.5 py-1 rounded-lg"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {question.type}
            </span>
          )}
          {question.difficulty && (
            <span
              className="text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-lg"
              style={difficultyStyle}
            >
              {question.difficulty}
            </span>
          )}
          {question.exam_name && (
            <span className="text-xs hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              {question.exam_name}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleWrongBook(question.id)}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium border transition hover:opacity-90"
          style={
            inWrongBook
              ? {
                  backgroundColor: 'var(--status-unknown-bg)',
                  borderColor: 'var(--status-unknown)',
                  color: 'var(--status-unknown)',
                }
              : {
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }
          }
          title={inWrongBook ? '点击移出当前科目错题本' : '手动收入当前科目错题本'}
        >
          {inWrongBook ? (
            <>
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>已在错题本</span>
            </>
          ) : (
            <>
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>收进错题</span>
            </>
          )}
        </button>
      </div>

      {/* 手机端试卷来源与考点标签 */}
      <div className="px-4 sm:px-7 pt-3.5 flex flex-wrap items-center justify-between gap-2">
        {question.exam_name && (
          <p className="text-xs sm:hidden w-full" style={{ color: 'var(--text-muted)' }}>
            来源：{question.exam_name}
          </p>
        )}

        {Array.isArray(question.tags) && question.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {question.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagClick?.(tag)}
                className="text-xs px-2.5 py-0.5 rounded-full transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
                title={`按考点「${tag}」筛选`}
              >
                # {tag}
              </button>
            ))}
          </div>
        )}

        <span className="text-[11px] font-mono ml-auto" style={{ color: 'var(--text-muted)' }}>
          {question.id}
        </span>
      </div>

      {/* 题干正文（KaTeX + 可点击放大配图） */}
      <div className="px-4 sm:px-7 py-4 sm:py-6">
        <div
          className="text-[15.5px] sm:text-[17px] leading-[1.85]"
          style={{ color: 'var(--text-primary)' }}
        >
          <MathText text={question.stem} onImageClick={onImageClick} />
        </div>

        {/* 兼容独立 images 字段的配图展示 */}
        {extraImages.length > 0 && (
          <div className="mt-5 flex flex-wrap justify-center gap-4">
            {extraImages.map((img, i) => (
              <button
                key={`${img.src}-${i}`}
                type="button"
                onClick={() => onImageClick?.(img)}
                className="group relative rounded-xl diagram-frame p-3 cursor-zoom-in transition hover:scale-[1.01]"
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  loading="lazy"
                  className="max-h-72 w-auto object-contain rounded"
                />
                <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-slate-900/75 text-white">
                  <ZoomIn className="w-3.5 h-3.5" />
                  点击放大
                </span>
              </button>
            ))}
          </div>
        )}

        {/* 交互式选项区（单选 / 多选题） */}
        {isChoiceQuestion && (
          <div className="mt-5 sm:mt-6 space-y-2.5">
            <div
              className="flex items-center justify-between text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>
                {isMultipleChoice
                  ? '多选题：可点选多个选项，展开解析后核对'
                  : '单选题：点击选项作答，展开解析后核对'}
              </span>
              {hasSelection && (
                <button
                  type="button"
                  onClick={() => onClearSelection(question.id)}
                  className="inline-flex items-center gap-1 hover:underline shrink-0 ml-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <RotateCcw className="w-3 h-3" />
                  清空
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {parsedOptions.map((opt) => {
                const isSelected = selectedOptions.includes(opt.letter);
                const isRightOption = showSolution && answerLetters.includes(opt.letter);
                const isWrongSelected =
                  showSolution && isSelected && !answerLetters.includes(opt.letter);

                let borderColor = 'var(--border-color)';
                let backgroundColor = 'var(--bg-elevated)';
                let badgeBg = 'var(--bg-subtle)';
                let badgeColor = 'var(--text-secondary)';

                if (isRightOption) {
                  borderColor = 'var(--status-mastered)';
                  backgroundColor = 'var(--status-mastered-bg)';
                  badgeBg = 'var(--status-mastered)';
                  badgeColor = '#FFFFFF';
                } else if (isWrongSelected) {
                  borderColor = 'var(--status-unknown)';
                  backgroundColor = 'var(--status-unknown-bg)';
                  badgeBg = 'var(--status-unknown)';
                  badgeColor = '#FFFFFF';
                } else if (isSelected) {
                  borderColor = subject.accentVar;
                  backgroundColor = subject.accentSoftVar;
                  badgeBg = subject.accentVar;
                  badgeColor = '#FFFFFF';
                }

                return (
                  <button
                    key={opt.letter}
                    type="button"
                    onClick={() => onToggleOption(question.id, opt.letter, isMultipleChoice)}
                    className="w-full text-left px-3.5 sm:px-4 py-3 sm:py-3.5 rounded-xl border transition-all flex items-start gap-3"
                    style={{ borderColor, backgroundColor }}
                  >
                    <span
                      className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold mt-0.5 transition-colors"
                      style={{ backgroundColor: badgeBg, color: badgeColor }}
                    >
                      {opt.letter}
                    </span>
                    <div className="flex-1 text-[15px] sm:text-base leading-relaxed pt-0.5 min-w-0">
                      <MathText text={opt.body} inline onImageClick={onImageClick} />
                    </div>
                    {isRightOption && (
                      <CheckCircle2
                        className="w-5 h-5 shrink-0 mt-1"
                        style={{ color: 'var(--status-mastered)' }}
                      />
                    )}
                    {isWrongSelected && (
                      <XCircle
                        className="w-5 h-5 shrink-0 mt-1"
                        style={{ color: 'var(--status-unknown)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {showSolution && hasSelection && answerLetters.length > 0 && (
              <div
                className="mt-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium"
                style={{
                  backgroundColor: isUserCorrect
                    ? 'var(--status-mastered-bg)'
                    : 'var(--status-fuzzy-bg)',
                  color: isUserCorrect ? 'var(--status-mastered)' : 'var(--status-fuzzy)',
                }}
              >
                {isUserCorrect
                  ? '回答完全正确！思路非常清晰，继续保持这份稳健。'
                  : `你的选择：${selectedOptions.join('')}，参考答案：${answerLetters.join('')} —— 别灰心，看清解析里的关键一步！`}
              </div>
            )}
          </div>
        )}

        {/* 渐进式提示 + 完整解析 操作按钮区 */}
        <div className="mt-6 sm:mt-7 flex flex-wrap items-center gap-2.5 sm:gap-3">
          {hints.length > 0 && (
            <button
              type="button"
              onClick={onRevealNextHint}
              disabled={revealedHintCount >= hints.length}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-sm font-medium border transition disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-hint-bg)',
                borderColor: 'var(--accent-hint-border)',
                color: 'var(--accent-hint-text)',
              }}
            >
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>
                {revealedHintCount === 0
                  ? '思路提示'
                  : revealedHintCount < hints.length
                    ? `下一步 (${revealedHintCount}/${hints.length})`
                    : `已全展开 (${hints.length})`}
              </span>
              <kbd className="kbd-badge hidden sm:inline-flex ml-1">H</kbd>
            </button>
          )}

          {revealedHintCount > 0 && (
            <button
              type="button"
              onClick={onResetHints}
              className="text-xs px-2.5 py-2 rounded-lg transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              收起提示
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSolution}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-sm font-semibold border transition hover:opacity-95"
            style={
              showSolution
                ? {
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }
                : {
                    backgroundColor: subject.accentVar,
                    borderColor: subject.accentVar,
                    color: '#FFFFFF',
                  }
            }
          >
            {showSolution ? (
              <>
                <EyeOff className="w-4 h-4 shrink-0" />
                <span>收起解析</span>
              </>
            ) : (
              <>
                <Eye className="w-4 h-4 shrink-0" />
                <span>答案与解析</span>
              </>
            )}
            <kbd
              className="kbd-badge hidden sm:inline-flex ml-1"
              style={
                showSolution
                  ? undefined
                  : {
                      backgroundColor: 'rgba(255,255,255,0.2)',
                      borderColor: 'rgba(255,255,255,0.35)',
                      color: '#FFFFFF',
                      boxShadow: 'none',
                    }
              }
            >
              Space
            </kbd>
          </button>
        </div>

        {/* 渐进式提示展开面板 */}
        {revealedHintCount > 0 && hints.length > 0 && (
          <div
            className="mt-5 rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{
              backgroundColor: 'var(--accent-hint-bg)',
              borderColor: 'var(--accent-hint-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold"
                style={{ color: 'var(--accent-hint-text)' }}
              >
                <Lightbulb className="w-4 h-4" />
                渐进式思路提示（{Math.min(revealedHintCount, hints.length)} / {hints.length}）
              </span>
              {revealedHintCount < hints.length && (
                <span className="text-xs opacity-80" style={{ color: 'var(--accent-hint-text)' }}>
                  先顺着想一步，卡住再点下一步
                </span>
              )}
            </div>

            <ol className="space-y-2.5">
              {hints.slice(0, revealedHintCount).map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-relaxed rounded-xl p-3"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--bg-surface) 75%, transparent)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-xs font-bold mt-0.5"
                    style={{
                      backgroundColor: 'var(--accent-hint-border)',
                      color: 'var(--accent-hint-text)',
                    }}
                  >
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <MathText text={step} onImageClick={onImageClick} />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* 完整参考答案与解析面板 */}
        {showSolution && (
          <div
            className="mt-5 rounded-2xl border p-4 sm:p-6 space-y-4"
            style={{
              backgroundColor: 'var(--accent-solution-bg)',
              borderColor: 'var(--accent-solution-border)',
            }}
          >
            <div
              className="flex flex-wrap items-center gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--accent-solution-border)' }}
            >
              <Sparkles
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--accent-solution-text)' }}
              />
              <span className="text-sm font-bold" style={{ color: 'var(--accent-solution-text)' }}>
                参考答案：
              </span>
              <span
                className="text-base font-bold px-2.5 py-0.5 rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--accent-solution-text)',
                }}
              >
                <MathText text={question.answer} inline onImageClick={onImageClick} />
              </span>
            </div>

            <div
              className="text-[15px] sm:text-base leading-[1.85]"
              style={{ color: 'var(--text-primary)' }}
            >
              <MathText text={question.solution} onImageClick={onImageClick} />
            </div>
          </div>
        )}
      </div>

      {/* 掌握度自评区（手机端 3 列紧凑并排，不占过多纵向空间） */}
      <div
        className="px-4 sm:px-7 py-4 border-t space-y-2.5 sm:space-y-3"
        style={{
          borderColor: 'var(--border-color)',
          backgroundColor: 'color-mix(in srgb, var(--bg-subtle) 35%, var(--bg-surface))',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            复盘打标（标「不会」自动进{subject.label}错题本）
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
          {MASTERY_OPTIONS.map((opt) => {
            const active = masteryStatus === opt.key;
            const Icon =
              opt.key === 'mastered'
                ? CheckCircle2
                : opt.key === 'fuzzy'
                  ? HelpCircle
                  : XCircle;

            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onMarkMastery(question.id, opt.key)}
                className="flex flex-col sm:flex-row items-center sm:justify-between px-2 sm:px-4 py-2.5 sm:py-3 rounded-xl border transition-all text-center sm:text-left gap-1 sm:gap-2"
                style={
                  active
                    ? {
                        backgroundColor: opt.bgVar,
                        borderColor: opt.colorVar,
                        color: opt.colorVar,
                        boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-color)',
                        color: 'var(--text-primary)',
                      }
                }
              >
                <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" style={{ color: opt.colorVar }} />
                  <div>
                    <div className="text-xs sm:text-sm font-semibold leading-tight">{opt.label}</div>
                    <div
                      className="text-[10px] sm:text-[11px] mt-0.5 hidden sm:block"
                      style={{ color: active ? opt.colorVar : 'var(--text-muted)' }}
                    >
                      {opt.encourage}
                    </div>
                  </div>
                </div>
                <kbd className="kbd-badge hidden sm:inline-flex">{opt.shortcut}</kbd>
              </button>
            );
          })}
        </div>
      </div>

      {/* 桌面端卡片底部切题栏（手机端由底部吸底拇指栏接管，避免重复） */}
      <div
        className="hidden sm:flex px-7 py-4 border-t items-center justify-between gap-3"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <button
          type="button"
          onClick={onPrev}
          disabled={index <= 0}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium border transition disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-primary)',
          }}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>上一题</span>
          <kbd className="kbd-badge ml-1">←</kbd>
        </button>

        <div className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {index + 1}
          </span>{' '}
          / {total}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={index >= total - 1}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border transition disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95"
          style={{
            backgroundColor: index >= total - 1 ? 'var(--bg-subtle)' : subject.accentSoftVar,
            borderColor: index >= total - 1 ? 'var(--border-color)' : subject.accentVar,
            color: index >= total - 1 ? 'var(--text-muted)' : subject.accentVar,
          }}
        >
          <span>{index >= total - 1 ? '本组已刷完' : '下一题，稳步前进'}</span>
          <kbd className="kbd-badge ml-1">→</kbd>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
