import React from 'react';
import { BookOpen, Keyboard, Moon, Sun, Sunrise } from 'lucide-react';
import { SUBJECTS, THEMES } from '../constants/subjects';

const THEME_ICONS = {
  warm: Sunrise,
  light: Sun,
  dark: Moon,
};

export default function Header({
  activeSubject,
  onSubjectChange,
  theme,
  onThemeChange,
  stores,
  questionCounts,
  onOpenShortcuts,
}) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
        borderColor: 'var(--border-color)',
      }}
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {/* 左侧品牌标题 */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: SUBJECTS[activeSubject].accentSoftVar,
              color: SUBJECTS[activeSubject].accentVar,
            }}
          >
            <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="leading-tight min-w-0">
            <h1 className="text-sm sm:text-lg font-bold tracking-tight truncate">
              东三省高三数理精练
            </h1>
            <p className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--text-muted)' }}>
              辽 · 吉 · 黑单题刷题本
            </p>
          </div>
        </div>

        {/* 右侧（手机端与标题同行，桌面端居右）：三套护眼主题切换 + 桌面快捷键提示 */}
        <div className="flex items-center gap-1.5 sm:gap-2 sm:order-3">
          <div
            className="inline-flex items-center p-0.5 sm:p-1 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
            role="group"
            aria-label="护眼主题切换"
          >
            {THEMES.map((item) => {
              const Icon = THEME_ICONS[item.id];
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onThemeChange(item.id)}
                  title={`${item.label}：${item.desc}`}
                  aria-label={item.label}
                  className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.08)',
                        }
                      : {
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenShortcuts}
            className="hidden sm:inline-flex p-2 rounded-xl border transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
            title="快捷键与使用说明"
            aria-label="快捷键与使用说明"
          >
            <Keyboard className="w-4 h-4" />
          </button>
        </div>

        {/* 📐 数学 / ⚡ 物理 完全独立切换按钮（手机端占满整行便于拇指点击） */}
        <nav
          aria-label="科目切换"
          className="w-full sm:w-auto sm:order-2 grid grid-cols-2 sm:inline-flex items-center p-1 rounded-2xl border gap-1"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-color)',
          }}
        >
          {['math', 'physics'].map((key) => {
            const subject = SUBJECTS[key];
            const isActive = activeSubject === key;
            const wrongCount = stores[key]?.wrongBook?.length || 0;
            const totalCount = questionCounts[key] || 0;

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSubjectChange(key)}
                className="relative flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--bg-surface)',
                        color: subject.accentVar,
                        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.08)',
                      }
                    : {
                        color: 'var(--text-secondary)',
                      }
                }
                aria-pressed={isActive}
              >
                <span>{subject.buttonText}</span>
                {totalCount > 0 && (
                  <span
                    className="text-[11px] font-medium px-1.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: isActive ? subject.accentSoftVar : 'transparent',
                      color: isActive ? subject.accentVar : 'var(--text-muted)',
                    }}
                  >
                    {totalCount}题
                  </span>
                )}
                {wrongCount > 0 && (
                  <span
                    className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--status-unknown-bg)',
                      color: 'var(--status-unknown)',
                    }}
                    title={`${subject.label}错题本有 ${wrongCount} 题`}
                  >
                    错{wrongCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
