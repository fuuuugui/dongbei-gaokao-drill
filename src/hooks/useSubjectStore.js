import { useCallback, useState } from 'react';
import { DEFAULT_FILTERS, SUBJECTS } from '../constants/subjects';

function createEmptySubjectState() {
  return {
    currentQuestionId: null,
    filters: { ...DEFAULT_FILTERS },
    mastery: {},
    wrongBook: [],
    selectedOptions: {},
  };
}

function loadSubjectState(subjectKey) {
  const config = SUBJECTS[subjectKey];
  if (!config) return createEmptySubjectState();

  try {
    const raw = window.localStorage.getItem(config.storageKey);
    if (!raw) return createEmptySubjectState();
    const parsed = JSON.parse(raw);
    return {
      currentQuestionId: typeof parsed.currentQuestionId === 'string' ? parsed.currentQuestionId : null,
      filters: {
        ...DEFAULT_FILTERS,
        ...(parsed.filters && typeof parsed.filters === 'object' ? parsed.filters : {}),
      },
      mastery: parsed.mastery && typeof parsed.mastery === 'object' ? parsed.mastery : {},
      wrongBook: Array.isArray(parsed.wrongBook)
        ? Array.from(new Set(parsed.wrongBook.filter((id) => typeof id === 'string')))
        : [],
      selectedOptions:
        parsed.selectedOptions && typeof parsed.selectedOptions === 'object'
          ? parsed.selectedOptions
          : {},
    };
  } catch {
    return createEmptySubjectState();
  }
}

function persistSubjectState(subjectKey, state) {
  const config = SUBJECTS[subjectKey];
  if (!config) return;
  try {
    window.localStorage.setItem(config.storageKey, JSON.stringify(state));
  } catch {
    // ignore quota or privacy mode errors
  }
}

/**
 * 数学与物理完全隔离的本地状态管理 Hook：
 * - 各自读写独立的 localStorage key（dongbei_drill_v1_math / dongbei_drill_v1_physics）
 * - 进度、筛选、掌握标记、作答记录、错题本严格互不干扰
 */
export function useSubjectStore() {
  const [stores, setStores] = useState(() => ({
    math: loadSubjectState('math'),
    physics: loadSubjectState('physics'),
  }));

  const updateSubject = useCallback((subjectKey, updater) => {
    setStores((prev) => {
      const current = prev[subjectKey] || createEmptySubjectState();
      const next = updater(current);
      persistSubjectState(subjectKey, next);
      return {
        ...prev,
        [subjectKey]: next,
      };
    });
  }, []);

  const setCurrentQuestionId = useCallback(
    (subjectKey, questionId) => {
      updateSubject(subjectKey, (curr) => {
        if (curr.currentQuestionId === questionId) return curr;
        return { ...curr, currentQuestionId: questionId };
      });
    },
    [updateSubject]
  );

  const setFilter = useCallback(
    (subjectKey, field, value) => {
      updateSubject(subjectKey, (curr) => ({
        ...curr,
        filters: {
          ...curr.filters,
          [field]: value,
        },
      }));
    },
    [updateSubject]
  );

  const resetFilters = useCallback(
    (subjectKey) => {
      updateSubject(subjectKey, (curr) => ({
        ...curr,
        filters: { ...DEFAULT_FILTERS },
      }));
    },
    [updateSubject]
  );

  const markMastery = useCallback(
    (subjectKey, questionId, status) => {
      updateSubject(subjectKey, (curr) => {
        const nextMastery = { ...curr.mastery, [questionId]: status };
        let nextWrongBook = curr.wrongBook;

        // 标记为「不会」时，自动收入当前科目的本地错题本
        if (status === 'unknown' && !curr.wrongBook.includes(questionId)) {
          nextWrongBook = [...curr.wrongBook, questionId];
        }

        return {
          ...curr,
          mastery: nextMastery,
          wrongBook: nextWrongBook,
        };
      });
    },
    [updateSubject]
  );

  const toggleWrongBook = useCallback(
    (subjectKey, questionId) => {
      updateSubject(subjectKey, (curr) => {
        const exists = curr.wrongBook.includes(questionId);
        const nextWrongBook = exists
          ? curr.wrongBook.filter((id) => id !== questionId)
          : [...curr.wrongBook, questionId];
        return {
          ...curr,
          wrongBook: nextWrongBook,
        };
      });
    },
    [updateSubject]
  );

  const toggleOption = useCallback(
    (subjectKey, questionId, letter, isMultiple) => {
      updateSubject(subjectKey, (curr) => {
        const prevSelected = Array.isArray(curr.selectedOptions[questionId])
          ? curr.selectedOptions[questionId]
          : [];

        let nextSelected;
        if (isMultiple) {
          nextSelected = prevSelected.includes(letter)
            ? prevSelected.filter((item) => item !== letter)
            : [...prevSelected, letter].sort();
        } else {
          nextSelected = prevSelected.includes(letter) ? [] : [letter];
        }

        return {
          ...curr,
          selectedOptions: {
            ...curr.selectedOptions,
            [questionId]: nextSelected,
          },
        };
      });
    },
    [updateSubject]
  );

  const clearSelection = useCallback(
    (subjectKey, questionId) => {
      updateSubject(subjectKey, (curr) => {
        const nextSelectedOptions = { ...curr.selectedOptions };
        delete nextSelectedOptions[questionId];
        return {
          ...curr,
          selectedOptions: nextSelectedOptions,
        };
      });
    },
    [updateSubject]
  );

  const resetSubjectProgress = useCallback(
    (subjectKey) => {
      updateSubject(subjectKey, () => createEmptySubjectState());
    },
    [updateSubject]
  );

  return {
    stores,
    setCurrentQuestionId,
    setFilter,
    resetFilters,
    markMastery,
    toggleWrongBook,
    toggleOption,
    clearSelection,
    resetSubjectProgress,
  };
}
