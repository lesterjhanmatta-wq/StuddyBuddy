import { useCallback, useEffect, useState } from 'react';
import { buildSeedData } from '../data/seedData';
import {
  Flashcard,
  QuestionDifficulty,
  QuestionFormat,
  QuizAttempt,
  QuizQuestion,
  ReviewRating,
  StudyCategory,
  StudySettings,
  StudyStoreState,
} from '../types/study';
import { calculateNextSchedule, toLocalDateKey } from '../utils/sm2';

const STORAGE_KEY = 'studybuddy_hub_v3';

function loadInitialState(): StudyStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudyStoreState>;
      if (
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.flashcards) &&
        Array.isArray(parsed.questions) &&
        parsed.settings
      ) {
        return {
          categories: parsed.categories,
          flashcards: parsed.flashcards,
          questions: parsed.questions,
          quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
          dailyActivity: Array.isArray(parsed.dailyActivity) ? parsed.dailyActivity : [],
          settings: {
            dailyReviewGoal: parsed.settings.dailyReviewGoal ?? 20,
            newCardsPerDay: parsed.settings.newCardsPerDay ?? 10,
            startingEase: parsed.settings.startingEase ?? 2.5,
            theme: parsed.settings.theme === 'dark' ? 'dark' : 'light',
          },
        };
      }
    }
  } catch {
    // Fall back to fresh seed state
  }
  return buildSeedData();
}

export function useStudyStore() {
  const [state, setState] = useState<StudyStoreState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const reviewFlashcard = useCallback((cardId: string, rating: ReviewRating) => {
    const nowMs = Date.now();
    const todayKey = toLocalDateKey(new Date(nowMs));

    setState((prev) => {
      const nextCards = prev.flashcards.map((card) => {
        if (card.id !== cardId) return card;
        const schedule = calculateNextSchedule(card, rating, nowMs, prev.settings);
        return {
          ...card,
          state: schedule.state,
          easeFactor: schedule.easeFactor,
          intervalDays: schedule.intervalDays,
          repetitions: schedule.repetitions,
          lapses: schedule.lapses,
          dueAt: schedule.dueAt,
          lastReviewedAt: nowMs,
        };
      });

      const existingIdx = prev.dailyActivity.findIndex((d) => d.date === todayKey);
      const nextActivity = [...prev.dailyActivity];
      const wasCorrect = rating >= 3 ? 1 : 0;

      if (existingIdx >= 0) {
        nextActivity[existingIdx] = {
          ...nextActivity[existingIdx],
          reviews: nextActivity[existingIdx].reviews + 1,
          correctReviews: nextActivity[existingIdx].correctReviews + wasCorrect,
        };
      } else {
        nextActivity.push({
          date: todayKey,
          reviews: 1,
          quizzes: 0,
          correctReviews: wasCorrect,
        });
      }

      return {
        ...prev,
        flashcards: nextCards,
        dailyActivity: nextActivity,
      };
    });
  }, []);

  const addFlashcard = useCallback(
    (input: {
      categoryId: string;
      deckName: string;
      front: string;
      back: string;
      hint?: string;
      formulaOrCode?: string;
    }) => {
      const nowMs = Date.now();
      setState((prev) => {
        const newCard: Flashcard = {
          id: `fc-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          categoryId: input.categoryId,
          deckName: input.deckName.trim() || 'General Deck',
          front: input.front.trim(),
          back: input.back.trim(),
          hint: input.hint?.trim() || undefined,
          formulaOrCode: input.formulaOrCode?.trim() || undefined,
          state: 'new',
          easeFactor: prev.settings.startingEase,
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
          dueAt: nowMs,
          createdAt: nowMs,
        };
        return {
          ...prev,
          flashcards: [newCard, ...prev.flashcards],
        };
      });
    },
    []
  );

  const updateFlashcard = useCallback(
    (
      cardId: string,
      updates: Partial<Pick<Flashcard, 'categoryId' | 'deckName' | 'front' | 'back' | 'hint' | 'formulaOrCode'>>
    ) => {
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((c) => (c.id === cardId ? { ...c, ...updates } : c)),
      }));
    },
    []
  );

  const deleteFlashcard = useCallback((cardId: string) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const resetCardProgress = useCallback((cardId: string) => {
    const nowMs = Date.now();
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((c) =>
        c.id === cardId
          ? {
              ...c,
              state: 'new',
              easeFactor: prev.settings.startingEase,
              intervalDays: 0,
              repetitions: 0,
              lapses: 0,
              dueAt: nowMs,
              lastReviewedAt: undefined,
            }
          : c
      ),
    }));
  }, []);

  const addCategory = useCallback((name: string, code: string, description: string): StudyCategory => {
    const nowMs = Date.now();
    const newCat: StudyCategory = {
      id: `cat-${nowMs}-${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      code: code.trim().toUpperCase() || 'SUB-101',
      description: description.trim() || 'Custom study subject.',
      createdAt: nowMs,
    };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    return newCat;
  }, []);

  const addQuizQuestion = useCallback(
    (input: {
      categoryId: string;
      format: QuestionFormat;
      difficulty: QuestionDifficulty;
      prompt: string;
      options?: string[];
      correctIndex?: number;
      acceptedAnswers?: string[];
      explanation: string;
    }) => {
      const nowMs = Date.now();
      const newQuestion: QuizQuestion = {
        id: `q-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
        categoryId: input.categoryId,
        format: input.format,
        difficulty: input.difficulty,
        prompt: input.prompt.trim(),
        options: input.format === 'mcq' ? input.options : undefined,
        correctIndex: input.format === 'mcq' ? input.correctIndex : undefined,
        acceptedAnswers: input.format === 'recall' ? input.acceptedAnswers : undefined,
        explanation: input.explanation.trim(),
        createdAt: nowMs,
      };
      setState((prev) => ({
        ...prev,
        questions: [newQuestion, ...prev.questions],
      }));
    },
    []
  );

  const recordQuizAttempt = useCallback((attempt: Omit<QuizAttempt, 'id'>) => {
    const todayKey = toLocalDateKey(new Date(attempt.completedAt));
    setState((prev) => {
      const fullAttempt: QuizAttempt = {
        ...attempt,
        id: `qa-${attempt.completedAt}-${Math.random().toString(36).slice(2, 6)}`,
      };

      const existingIdx = prev.dailyActivity.findIndex((d) => d.date === todayKey);
      const nextActivity = [...prev.dailyActivity];
      if (existingIdx >= 0) {
        nextActivity[existingIdx] = {
          ...nextActivity[existingIdx],
          quizzes: nextActivity[existingIdx].quizzes + 1,
        };
      } else {
        nextActivity.push({
          date: todayKey,
          reviews: 0,
          quizzes: 1,
          correctReviews: 0,
        });
      }

      return {
        ...prev,
        quizAttempts: [fullAttempt, ...prev.quizAttempts],
        dailyActivity: nextActivity,
      };
    });
  }, []);

  const convertQuestionsToFlashcards = useCallback((questionIds: string[]) => {
    const nowMs = Date.now();
    let createdCount = 0;

    setState((prev) => {
      const existingPrompts = new Set(prev.flashcards.map((f) => f.front.toLowerCase()));
      const additions: Flashcard[] = [];

      for (const qId of questionIds) {
        const q = prev.questions.find((item) => item.id === qId);
        if (!q) continue;
        if (existingPrompts.has(q.prompt.toLowerCase())) continue;

        const answerText =
          q.format === 'mcq' && q.options && q.correctIndex !== undefined
            ? `${q.options[q.correctIndex]} — ${q.explanation}`
            : `${(q.acceptedAnswers ?? []).join(' / ')} — ${q.explanation}`;

        additions.push({
          id: `fc-from-q-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          categoryId: q.categoryId,
          deckName: 'Missed Quiz Review',
          front: q.prompt,
          back: answerText,
          state: 'new',
          easeFactor: prev.settings.startingEase,
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
          dueAt: nowMs,
          createdAt: nowMs,
        });
        createdCount += 1;
      }

      if (additions.length === 0) return prev;
      return {
        ...prev,
        flashcards: [...additions, ...prev.flashcards],
      };
    });

    return createdCount;
  }, []);

  const updateSettings = useCallback((patch: Partial<StudySettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const importStateJson = useCallback((rawJson: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(rawJson) as StudyStoreState;
      if (
        !Array.isArray(parsed.categories) ||
        !Array.isArray(parsed.flashcards) ||
        !Array.isArray(parsed.questions)
      ) {
        return { ok: false, error: 'Invalid backup structure: missing categories, flashcards, or questions.' };
      }
      setState({
        categories: parsed.categories,
        flashcards: parsed.flashcards,
        questions: parsed.questions,
        quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
        dailyActivity: Array.isArray(parsed.dailyActivity) ? parsed.dailyActivity : [],
        settings: parsed.settings ?? {
          dailyReviewGoal: 20,
          newCardsPerDay: 10,
          startingEase: 2.5,
          theme: 'light',
        },
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to parse JSON file.' };
    }
  }, []);

  const resetToSeed = useCallback(() => {
    setState((prev) => {
      const fresh = buildSeedData();
      return {
        ...fresh,
        settings: {
          ...fresh.settings,
          theme: prev.settings.theme,
        },
      };
    });
  }, []);

  return {
    state,
    reviewFlashcard,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
    resetCardProgress,
    addCategory,
    addQuizQuestion,
    recordQuizAttempt,
    convertQuestionsToFlashcards,
    updateSettings,
    toggleTheme,
    importStateJson,
    resetToSeed,
  };
}
