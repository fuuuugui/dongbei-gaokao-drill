import React, { useEffect } from 'react';
import { X, Bookmark, RotateCcw } from 'lucide-react';
import { SUBJECTS } from '../constants/subjects';

const STATUS_BADGE = {
  mastered: { label: '已掌握', color: 'var(--status-mastered)', bg: 'var(--status-mastered-bg)' },
  fuzzy: { label: '模糊', color: 'var(--status-fuzzy)', bg: 'var(--status-fuzzy-bg)' },
  unknown: { label: '不会', color: 'var(--status-unknown)', bg: 'var(--status-unknown-bg)' },
};

export default function QuestionDrawer({
  isOpen,
  onClose,
  subjectKey,
  questions,
  currentQuestionId,
  masteryMap,
  wrongBookIds,
  onSelectQuestion,
  onResetSubjectProgress,
}) {
  const subject = SUBJECTS[subjectKey];

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${subject.label}单题快速跳转`}
    >
      <aside
        className="w-full max-w-md h-full flex flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <h2 className="text-base font-bold">
              {subject.emoji} {subject.label}题单跳转
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              当前筛选结果共 {questions.length} 题，点击题号立即直达
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg transition hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
            aria-label="关闭题单"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {questions.length === 0 ? (
            <div className="text-center py-12 text-sm" style={{ color: 'var(--text-muted)' }}>
              当前筛选条件下暂无题目
            </div>
          ) : (
            questions.map((q, idx) => {
              const isCurrent = q.id === currentQuestionId;
              const status = masteryMap[q.id];
              const badge = STATUS_BADGE[status];
              const inWrongBook = wrongBookIds.includes(q.id);

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onSelectQuestion(q.id);
                    onClose();
                  }}
                  className="w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3"
                  style={{
                    backgroundColor: isCurrent ? subject.accentSoftVar : 'var(--bg-elevated)',
                    borderColor: isCurrent ? subject.accentVar : 'var(--border-color)',
                  }}
                >
                  <span
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold"
                    style={{
                      backgroundColor: isCurrent ? subject.accentVar : 'var(--bg-subtle)',
                      color: isCurrent ? '#FFFFFF' : 'var(--text-secondary)',
                    }}
                  >
                    {idx + 1}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">
                        {q.province} · {q.type} · {q.difficulty}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {inWrongBook && (
                          <span
                            className="inline-flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: 'var(--status-unknown-bg)',
                              color: 'var(--status-unknown)',
                            }}
                          >
                            <Bookmark className="w-3 h-3" />
                            错题
                          </span>
                        )}
                        {badge && (
                          <span
                            className="text-[11px] px-1.5 py-0.5 rounded font-medium"
                            style={{ backgroundColor: badge.bg, color: badge.color }}
                          >
                            {badge.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                      {q.exam_name || q.id}
                    </p>

                    {Array.isArray(q.tags) && q.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {q.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div
          className="px-5 py-3.5 border-t flex items-center justify-between gap-3 text-xs"
          style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}
        >
          <span>仅影响「{subject.label}」本地进度</span>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `确定清空「${subject.label}」的全部掌握记录与错题本吗？（不会影响另一科目的任何数据）`
                )
              ) {
                onResetSubjectProgress();
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition hover:opacity-85"
            style={{
              borderColor: 'var(--border-color)',
              color: 'var(--status-unknown)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            清空本科目进度
          </button>
        </div>
      </aside>
    </div>
  );
}
