import React, { useState } from 'react';
import { Filter, ListOrdered, RotateCcw, BookmarkX, ChevronDown, ChevronUp } from 'lucide-react';
import { DEFAULT_FILTERS, SUBJECTS, VIEW_MODES } from '../constants/subjects';

export default function FilterBar({
  subjectKey,
  filters,
  onFilterChange,
  onResetFilters,
  filterOptions,
  stats,
  filteredCount,
  currentIndex,
  onOpenDrawer,
}) {
  const subject = SUBJECTS[subjectKey];
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeDropdownCount = [
    filters.province !== DEFAULT_FILTERS.province,
    filters.type !== DEFAULT_FILTERS.type,
    filters.difficulty !== DEFAULT_FILTERS.difficulty,
    filters.tag !== DEFAULT_FILTERS.tag,
  ].filter(Boolean).length;

  const hasActiveFilter = filters.mode !== DEFAULT_FILTERS.mode || activeDropdownCount > 0;
  const masteredPct = stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0;

  return (
    <section className="surface-card rounded-2xl p-3.5 sm:p-5 space-y-3 sm:space-y-4">
      {/* 上排：科目进度与题单跳转入口 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold"
              style={{
                backgroundColor: subject.accentSoftVar,
                color: subject.accentVar,
              }}
            >
              {subject.emoji} {subject.label}独立空间
            </span>
            <span className="text-xs hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              {subject.tagline}
            </span>
          </div>

          <div
            className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span>
              掌握{' '}
              <strong style={{ color: 'var(--status-mastered)' }}>{stats.mastered}</strong>/{stats.total}
              <span className="hidden sm:inline">（{masteredPct}%）</span>
            </span>
            <span>
              模糊 <strong style={{ color: 'var(--status-fuzzy)' }}>{stats.fuzzy}</strong>
            </span>
            <span>
              错题 <strong style={{ color: 'var(--status-unknown)' }}>{stats.wrongBook}</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* 手机端折叠/展开详细筛选按钮 */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="sm:hidden inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium border transition"
            style={{
              backgroundColor: activeDropdownCount > 0 ? subject.accentSoftVar : 'var(--bg-subtle)',
              borderColor: activeDropdownCount > 0 ? subject.accentVar : 'var(--border-color)',
              color: activeDropdownCount > 0 ? subject.accentVar : 'var(--text-primary)',
            }}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>筛选{activeDropdownCount > 0 ? `(${activeDropdownCount})` : ''}</span>
            {mobileFiltersOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenDrawer}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-primary)',
            }}
          >
            <ListOrdered className="w-4 h-4" style={{ color: subject.accentVar }} />
            <span>
              题单{filteredCount > 0 ? ` ${currentIndex + 1}/${filteredCount}` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* 温和进度条 */}
      <div
        className="w-full h-1.5 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
        aria-label={`${subject.label}掌握进度 ${masteredPct}%`}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${masteredPct}%`,
            backgroundColor: subject.accentVar,
          }}
        />
      </div>

      {/* 中排：视图模式（手机端单行横向滑动，不占过多竖屏高度） */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
        {VIEW_MODES.map((m) => {
          const active = filters.mode === m.key;
          const count =
            m.key === 'all'
              ? stats.total
              : m.key === 'wrongbook'
                ? stats.wrongBook
                : m.key === 'unseen'
                  ? stats.unseen
                  : m.key === 'fuzzy'
                    ? stats.fuzzy
                    : stats.mastered;

          return (
            <button
              key={m.key}
              type="button"
              onClick={() => onFilterChange('mode', m.key)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition"
              style={
                active
                  ? {
                      backgroundColor:
                        m.key === 'wrongbook' ? 'var(--status-unknown-bg)' : subject.accentSoftVar,
                      borderColor:
                        m.key === 'wrongbook' ? 'var(--status-unknown)' : subject.accentVar,
                      color:
                        m.key === 'wrongbook' ? 'var(--status-unknown)' : subject.accentVar,
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {m.key === 'wrongbook' && <BookmarkX className="w-3.5 h-3.5" />}
              <span>{m.label}</span>
              <span className="opacity-80 text-xs">({count})</span>
            </button>
          );
        })}
      </div>

      {/* 下排：省份 / 题型 / 难度 / 考点筛选（手机端可折叠，桌面端常驻） */}
      <div
        className={`${
          mobileFiltersOpen ? 'grid grid-cols-2' : 'hidden'
        } sm:flex sm:flex-wrap items-center gap-2 pt-1`}
      >
        <span
          className="hidden sm:inline-flex items-center gap-1 text-xs mr-1"
          style={{ color: 'var(--text-muted)' }}
        >
          <Filter className="w-3.5 h-3.5" />
          精准筛选
        </span>

        <SelectPill
          label="省份"
          value={filters.province}
          options={filterOptions.provinces}
          allLabel="全部省份（辽吉黑）"
          onChange={(v) => onFilterChange('province', v)}
        />
        <SelectPill
          label="题型"
          value={filters.type}
          options={filterOptions.types}
          allLabel="全部题型"
          onChange={(v) => onFilterChange('type', v)}
        />
        <SelectPill
          label="难度"
          value={filters.difficulty}
          options={filterOptions.difficulties}
          allLabel="全部难度"
          onChange={(v) => onFilterChange('difficulty', v)}
        />
        <SelectPill
          label="考点"
          value={filters.tag}
          options={filterOptions.tags}
          allLabel="全部考点"
          onChange={(v) => onFilterChange('tag', v)}
        />

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置筛选
          </button>
        )}
      </div>
    </section>
  );
}

function SelectPill({ label, value, options, allLabel, onChange }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full sm:w-auto px-2.5 py-2 sm:py-1.5 rounded-lg text-xs sm:text-sm border outline-none transition cursor-pointer"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: value !== 'all' ? 'var(--border-strong)' : 'var(--border-color)',
        color: 'var(--text-primary)',
      }}
    >
      <option value="all">{allLabel}</option>
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
}
