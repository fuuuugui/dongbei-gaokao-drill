import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import Header from './components/Header';
import FilterBar from './components/FilterBar';
import QuestionCard from './components/QuestionCard';
import ImageLightbox from './components/ImageLightbox';
import QuestionDrawer from './components/QuestionDrawer';
import ShortcutModal from './components/ShortcutModal';
import { useTheme } from './hooks/useTheme';
import { useSubjectStore } from './hooks/useSubjectStore';
import {
  ENCOURAGEMENT_QUOTES,
  MASTERY_OPTIONS,
  SUBJECTS,
} from './constants/subjects';
import { normalizeHints } from './utils/mathParser';

const ACTIVE_SUBJECT_STORAGE_KEY = 'dongbei_drill_v1_active_subject';

function readInitialSubject() {
  try {
    const saved = window.localStorage.getItem(ACTIVE_SUBJECT_STORAGE_KEY);
    if (saved === 'math' || saved === 'physics') return saved;
  } catch {
    // ignore
  }
  return 'math';
}

function buildDataUrl(relativePath) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  return `${base}/${relativePath.replace(/^\//, '')}`;
}

export default function App() {
  const { theme, setTheme } = useTheme();
  const {
    stores,
    setCurrentQuestionId,
    setFilter,
    resetFilters,
    markMastery,
    toggleWrongBook,
    toggleOption,
    clearSelection,
    resetSubjectProgress,
  } = useSubjectStore();

  const [activeSubject, setActiveSubject] = useState(readInitialSubject);
  const [banks, setBanks] = useState({ math: [], physics: [] });
  const [loading, setLoading] = useState({ math: true, physics: true });
  const [errors, setErrors] = useState({ math: null, physics: null });

  // 单题瞬态交互状态（切题、切科时自动复位）
  const [revealedHintCount, setRevealedHintCount] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  // 弹窗与灯箱状态
  const [lightboxImage, setLightboxImage] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // 轻量鼓励 Toast
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage('');
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 动态加载 public/data/math_300.json 和 public/data/physics_300.json
  const fetchSubjectBank = useCallback(async (subjectKey) => {
    const config = SUBJECTS[subjectKey];
    setLoading((prev) => ({ ...prev, [subjectKey]: true }));
    setErrors((prev) => ({ ...prev, [subjectKey]: null }));

    try {
      const response = await fetch(buildDataUrl(config.dataPath), {
        cache: 'no-cache',
      });
      if (!response.ok) {
        throw new Error(`加载失败（HTTP ${response.status}）`);
      }
      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error('题库 JSON 格式异常：根节点必须为题目数组');
      }
      setBanks((prev) => ({ ...prev, [subjectKey]: data }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [subjectKey]: err instanceof Error ? err.message : '题库加载失败',
      }));
    } finally {
      setLoading((prev) => ({ ...prev, [subjectKey]: false }));
    }
  }, []);

  useEffect(() => {
    fetchSubjectBank('math');
    fetchSubjectBank('physics');
  }, [fetchSubjectBank]);

  const handleSubjectChange = useCallback((nextSubject) => {
    setActiveSubject(nextSubject);
    setRevealedHintCount(0);
    setShowSolution(false);
    setDrawerOpen(false);
    try {
      window.localStorage.setItem(ACTIVE_SUBJECT_STORAGE_KEY, nextSubject);
    } catch {
      // ignore
    }
  }, []);

  // 当前科目的完全独立数据集与状态
  const currentQuestions = banks[activeSubject] || [];
  const currentStore = stores[activeSubject];
  const currentFilters = currentStore.filters;
  const currentMastery = currentStore.mastery;
  const currentWrongBook = currentStore.wrongBook;

  // 当前科目的统计信息（仅统计存在于当前题库中的有效题号）
  const stats = useMemo(() => {
    const idSet = new Set(currentQuestions.map((q) => q.id));
    let mastered = 0;
    let fuzzy = 0;
    let unknown = 0;

    for (const q of currentQuestions) {
      const status = currentMastery[q.id];
      if (status === 'mastered') mastered += 1;
      else if (status === 'fuzzy') fuzzy += 1;
      else if (status === 'unknown') unknown += 1;
    }

    const wrongBook = currentWrongBook.filter((id) => idSet.has(id)).length;
    const unseen = currentQuestions.length - mastered - fuzzy - unknown;

    return {
      total: currentQuestions.length,
      mastered,
      fuzzy,
      unknown,
      unseen,
      wrongBook,
    };
  }, [currentQuestions, currentMastery, currentWrongBook]);

  // 动态收集当前科目的可筛选项
  const filterOptions = useMemo(() => {
    const provinces = new Set();
    const types = new Set();
    const difficulties = new Set();
    const tags = new Set();

    for (const q of currentQuestions) {
      if (q.province) provinces.add(q.province);
      if (q.type) types.add(q.type);
      if (q.difficulty) difficulties.add(q.difficulty);
      if (Array.isArray(q.tags)) {
        for (const t of q.tags) {
          if (t) tags.add(t);
        }
      }
    }

    return {
      provinces: Array.from(provinces),
      types: Array.from(types),
      difficulties: Array.from(difficulties),
      tags: Array.from(tags),
    };
  }, [currentQuestions]);

  // 应用当前科目的独立筛选器
  const filteredQuestions = useMemo(() => {
    return currentQuestions.filter((q) => {
      if (currentFilters.mode === 'wrongbook' && !currentWrongBook.includes(q.id)) {
        return false;
      }
      if (currentFilters.mode === 'mastered' && currentMastery[q.id] !== 'mastered') {
        return false;
      }
      if (currentFilters.mode === 'fuzzy' && currentMastery[q.id] !== 'fuzzy') {
        return false;
      }
      if (currentFilters.mode === 'unseen' && Boolean(currentMastery[q.id])) {
        return false;
      }
      if (currentFilters.province !== 'all' && q.province !== currentFilters.province) {
        return false;
      }
      if (currentFilters.type !== 'all' && q.type !== currentFilters.type) {
        return false;
      }
      if (currentFilters.difficulty !== 'all' && q.difficulty !== currentFilters.difficulty) {
        return false;
      }
      if (
        currentFilters.tag !== 'all' &&
        (!Array.isArray(q.tags) || !q.tags.includes(currentFilters.tag))
      ) {
        return false;
      }
      return true;
    });
  }, [currentQuestions, currentFilters, currentMastery, currentWrongBook]);

  // 定位当前单题索引
  const currentIndex = useMemo(() => {
    if (filteredQuestions.length === 0) return -1;
    const foundIdx = filteredQuestions.findIndex(
      (q) => q.id === currentStore.currentQuestionId
    );
    return foundIdx >= 0 ? foundIdx : 0;
  }, [filteredQuestions, currentStore.currentQuestionId]);

  const activeQuestion = currentIndex >= 0 ? filteredQuestions[currentIndex] : null;

  // 若筛选结果变动后当前索引自动落回首题，同步记录 currentQuestionId
  useEffect(() => {
    if (activeQuestion && activeQuestion.id !== currentStore.currentQuestionId) {
      setCurrentQuestionId(activeSubject, activeQuestion.id);
    }
  }, [activeQuestion, activeSubject, currentStore.currentQuestionId, setCurrentQuestionId]);

  // 单题跳转辅助函数
  const jumpToQuestion = useCallback(
    (questionId) => {
      setCurrentQuestionId(activeSubject, questionId);
      setRevealedHintCount(0);
      setShowSolution(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeSubject, setCurrentQuestionId]
  );

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      jumpToQuestion(filteredQuestions[currentIndex - 1].id);
    }
  }, [currentIndex, filteredQuestions, jumpToQuestion]);

  const handleNext = useCallback(() => {
    if (currentIndex >= 0 && currentIndex < filteredQuestions.length - 1) {
      jumpToQuestion(filteredQuestions[currentIndex + 1].id);
    }
  }, [currentIndex, filteredQuestions, jumpToQuestion]);

  const handleRevealNextHint = useCallback(() => {
    if (!activeQuestion) return;
    const hints = normalizeHints(activeQuestion.hint);
    if (hints.length === 0) {
      showToast('这道题暂无分步提示，可以试着按 Space 直接核对完整解析。');
      return;
    }
    setRevealedHintCount((prev) => {
      if (prev >= hints.length) return prev;
      return prev + 1;
    });
  }, [activeQuestion, showToast]);

  const handleToggleSolution = useCallback(() => {
    if (!activeQuestion) return;
    setShowSolution((prev) => !prev);
  }, [activeQuestion]);

  const handleMarkMastery = useCallback(
    (questionId, status) => {
      markMastery(activeSubject, questionId, status);
      const option = MASTERY_OPTIONS.find((item) => item.key === status);
      if (option) {
        showToast(option.toast);
      }
    },
    [activeSubject, markMastery, showToast]
  );

  const handleToggleWrongBook = useCallback(
    (questionId) => {
      const wasIn = currentWrongBook.includes(questionId);
      toggleWrongBook(activeSubject, questionId);
      showToast(
        wasIn
          ? `已从${SUBJECTS[activeSubject].label}错题本移出，干得漂亮！`
          : `已加入${SUBJECTS[activeSubject].label}错题本，考前重点复习。`
      );
    },
    [activeSubject, currentWrongBook, showToast, toggleWrongBook]
  );

  // 全局键盘快捷键：H 渐进提示 / Space 展开解析 / ← → 切题 / 1 2 3 掌握标记
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (lightboxImage || drawerOpen || shortcutsOpen) return;

      const target = e.target;
      const tagName = target?.tagName?.toLowerCase();
      if (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleRevealNextHint();
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        handleToggleSolution();
        return;
      }

      if (activeQuestion && (e.key === '1' || e.key === '2' || e.key === '3')) {
        e.preventDefault();
        const statusMap = { 1: 'mastered', 2: 'fuzzy', 3: 'unknown' };
        handleMarkMastery(activeQuestion.id, statusMap[e.key]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeQuestion,
    drawerOpen,
    handleMarkMastery,
    handleNext,
    handlePrev,
    handleRevealNextHint,
    handleToggleSolution,
    lightboxImage,
    shortcutsOpen,
  ]);

  const quote =
    ENCOURAGEMENT_QUOTES[
      (Math.max(0, currentIndex) + (activeSubject === 'physics' ? 2 : 0)) %
        ENCOURAGEMENT_QUOTES.length
    ];

  const isLoading = loading[activeSubject];
  const loadError = errors[activeSubject];
  const subjectConfig = SUBJECTS[activeSubject];

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Header
        activeSubject={activeSubject}
        onSubjectChange={handleSubjectChange}
        theme={theme}
        onThemeChange={setTheme}
        stores={stores}
        questionCounts={{ math: banks.math.length, physics: banks.physics.length }}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 pt-4 pb-24 sm:py-7 space-y-4 sm:space-y-5">
        <FilterBar
          subjectKey={activeSubject}
          filters={currentFilters}
          onFilterChange={(field, value) => {
            setFilter(activeSubject, field, value);
            setRevealedHintCount(0);
            setShowSolution(false);
          }}
          onResetFilters={() => {
            resetFilters(activeSubject);
            setRevealedHintCount(0);
            setShowSolution(false);
          }}
          filterOptions={filterOptions}
          stats={stats}
          filteredCount={filteredQuestions.length}
          currentIndex={Math.max(0, currentIndex)}
          onOpenDrawer={() => setDrawerOpen(true)}
        />

        {/* 题库加载态 / 错误态 / 空筛选态 / 核心单题卡片 */}
        {isLoading ? (
          <div className="surface-card rounded-2xl p-12 text-center space-y-3">
            <div
              className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin mx-auto"
              style={{ borderColor: subjectConfig.accentVar, borderTopColor: 'transparent' }}
            />
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              正在加载{subjectConfig.label}题库（<code>/{subjectConfig.dataPath}</code>）...
            </p>
          </div>
        ) : loadError ? (
          <div className="surface-card rounded-2xl p-10 text-center space-y-4">
            <AlertCircle
              className="w-10 h-10 mx-auto"
              style={{ color: 'var(--status-unknown)' }}
            />
            <div className="space-y-1">
              <h2 className="text-base font-bold">题库加载遇到了一点小问题</h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {loadError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchSubjectBank(activeSubject)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white"
              style={{ backgroundColor: subjectConfig.accentVar }}
            >
              <RefreshCw className="w-4 h-4" />
              重新加载题库
            </button>
          </div>
        ) : !activeQuestion ? (
          <div className="surface-card rounded-2xl p-10 sm:p-12 text-center space-y-4">
            <Sparkles
              className="w-10 h-10 mx-auto"
              style={{ color: subjectConfig.accentVar }}
            />
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-base sm:text-lg font-bold">
                {currentFilters.mode === 'wrongbook'
                  ? `${subjectConfig.label}错题本暂时为空`
                  : '当前筛选条件下没有匹配的题目'}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {currentFilters.mode === 'wrongbook'
                  ? subjectConfig.emptyWrongBookTip
                  : '试试切换省份、题型或重置筛选条件，立刻回到刷题节奏。'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => resetFilters(activeSubject)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition hover:opacity-90"
              style={{ backgroundColor: subjectConfig.accentVar }}
            >
              查看全部{subjectConfig.label}题目
            </button>
          </div>
        ) : (
          <QuestionCard
            subjectKey={activeSubject}
            question={activeQuestion}
            index={currentIndex}
            total={filteredQuestions.length}
            masteryStatus={currentMastery[activeQuestion.id]}
            inWrongBook={currentWrongBook.includes(activeQuestion.id)}
            selectedOptions={currentStore.selectedOptions[activeQuestion.id] || []}
            revealedHintCount={revealedHintCount}
            showSolution={showSolution}
            onRevealNextHint={handleRevealNextHint}
            onResetHints={() => setRevealedHintCount(0)}
            onToggleSolution={handleToggleSolution}
            onToggleOption={(qId, letter, isMulti) =>
              toggleOption(activeSubject, qId, letter, isMulti)
            }
            onClearSelection={(qId) => clearSelection(activeSubject, qId)}
            onMarkMastery={handleMarkMastery}
            onToggleWrongBook={handleToggleWrongBook}
            onPrev={handlePrev}
            onNext={handleNext}
            onImageClick={(img) => setLightboxImage(img)}
            onTagClick={(tag) => {
              setFilter(activeSubject, 'tag', tag);
              setRevealedHintCount(0);
              setShowSolution(false);
            }}
          />
        )}

        {/* 底部高三鼓励语 & 快捷键速览 */}
        <footer
          className="pt-2 pb-4 sm:pb-6 flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <p className="italic">「{quote}」</p>
          <p className="sm:hidden">左右轻滑卡片或点底部栏即可切题</p>
          <div className="hidden sm:flex flex-wrap items-center gap-3">
            <span>
              <kbd className="kbd-badge mr-1">H</kbd>渐进提示
            </span>
            <span>
              <kbd className="kbd-badge mr-1">Space</kbd>完整解析
            </span>
            <span>
              <kbd className="kbd-badge mr-1">←</kbd>
              <kbd className="kbd-badge mr-1">→</kbd>切题
            </span>
          </div>
        </footer>
      </main>

      {/* 手机端底部吸底拇指快捷操作栏 */}
      {activeQuestion && (
        <nav
          aria-label="手机端单题快捷操作"
          className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md px-3 pt-2 safe-bottom"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
            borderColor: 'var(--border-color)',
          }}
        >
          <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIndex <= 0}
              className="flex flex-col items-center justify-center py-2 rounded-xl border text-xs font-medium disabled:opacity-35"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>上一题</span>
            </button>

            <button
              type="button"
              onClick={handleRevealNextHint}
              className="flex flex-col items-center justify-center py-2 rounded-xl border text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-hint-bg)',
                borderColor: 'var(--accent-hint-border)',
                color: 'var(--accent-hint-text)',
              }}
            >
              <Lightbulb className="w-4 h-4" />
              <span>提示</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSolution}
              className="flex flex-col items-center justify-center py-2 rounded-xl border text-xs font-semibold"
              style={
                showSolution
                  ? {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }
                  : {
                      backgroundColor: subjectConfig.accentVar,
                      borderColor: subjectConfig.accentVar,
                      color: '#FFFFFF',
                    }
              }
            >
              {showSolution ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showSolution ? '收起' : '解析'}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={currentIndex >= filteredQuestions.length - 1}
              className="flex flex-col items-center justify-center py-2 rounded-xl border text-xs font-semibold disabled:opacity-35"
              style={{
                backgroundColor: subjectConfig.accentSoftVar,
                borderColor: subjectConfig.accentVar,
                color: subjectConfig.accentVar,
              }}
            >
              <ChevronRight className="w-4 h-4" />
              <span>下一题</span>
            </button>
          </div>
        </nav>
      )}

      {/* 图片点击放大预览 */}
      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      {/* 题单快速跳转抽屉 */}
      <QuestionDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        subjectKey={activeSubject}
        questions={filteredQuestions}
        currentQuestionId={activeQuestion?.id || null}
        masteryMap={currentMastery}
        wrongBookIds={currentWrongBook}
        onSelectQuestion={jumpToQuestion}
        onResetSubjectProgress={() => {
          resetSubjectProgress(activeSubject);
          setRevealedHintCount(0);
          setShowSolution(false);
          setDrawerOpen(false);
          showToast(`已清空${subjectConfig.label}的本地进度，轻装再出发！`);
        }}
      />

      {/* 快捷键弹窗 */}
      <ShortcutModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* 温和反馈 Toast（手机端自动避开吸底栏） */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium max-w-[90vw] text-center"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: subjectConfig.accentVar,
            color: 'var(--text-primary)',
          }}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
