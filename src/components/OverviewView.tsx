import { ArrowRight, BookOpen, CheckCircle2, Layers, Target } from 'lucide-react';
import { useState } from 'react';
import {
  DailyActivity,
  Flashcard,
  HubTab,
  QuizAttempt,
  QuizQuestion,
  StudyCategory,
  StudySettings,
} from '../types/study';
import { computeStreak, formatRelativeDue, getMaturityTier, isCardDue, toLocalDateKey } from '../utils/sm2';

interface OverviewViewProps {
  categories: StudyCategory[];
  flashcards: Flashcard[];
  questions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  dailyActivity: DailyActivity[];
  settings: StudySettings;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  onNavigateTab: (tab: HubTab) => void;
  onStartStudyCategory: (categoryId: string, mode: 'flashcards' | 'quizzes') => void;
}

export function OverviewView({
  categories,
  flashcards,
  questions,
  quizAttempts,
  dailyActivity,
  settings,
  selectedCategoryId,
  onSelectCategory,
  onNavigateTab,
  onStartStudyCategory,
}: OverviewViewProps) {
  const [imgError, setImgError] = useState(false);
  const nowMs = Date.now();
  const todayKey = toLocalDateKey(new Date(nowMs));

  const scopedCards =
    selectedCategoryId === 'all'
      ? flashcards
      : flashcards.filter((c) => c.categoryId === selectedCategoryId);

  const scopedQuestions =
    selectedCategoryId === 'all'
      ? questions
      : questions.filter((q) => q.categoryId === selectedCategoryId);

  const dueCards = scopedCards.filter((c) => isCardDue(c, nowMs));
  const masteredCount = scopedCards.filter((c) => {
    const tier = getMaturityTier(c);
    return tier === 'Mature' || tier === 'Young';
  }).length;
  const masteryPct = scopedCards.length > 0 ? Math.round((masteredCount / scopedCards.length) * 100) : 0;

  const totalQuizQuestionsAnswered = quizAttempts.reduce((acc, a) => acc + a.totalQuestions, 0);
  const totalQuizCorrect = quizAttempts.reduce((acc, a) => acc + a.correctCount, 0);
  const quizAccuracy =
    totalQuizQuestionsAnswered > 0 ? Math.round((totalQuizCorrect / totalQuizQuestionsAnswered) * 100) : 0;

  const todayReviews = dailyActivity.find((d) => d.date === todayKey)?.reviews ?? 0;
  const streakDays = computeStreak(dailyActivity);

  const activeCategoryObj =
    selectedCategoryId === 'all' ? null : categories.find((c) => c.id === selectedCategoryId) ?? null;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const upcomingDueList = [...dueCards].sort((a, b) => a.dueAt - b.dueAt).slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Editorial Briefing Split + 4-Column KPI Strip */}
      <section className="rounded-xl border border-amber-200/80 bg-white overflow-hidden dark:border-stone-800 dark:bg-[#1E1717]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-medium text-red-700 dark:text-amber-400">
                {activeCategoryObj ? `${activeCategoryObj.code} · ${activeCategoryObj.name}` : 'StudyBuddy · All Subjects'}
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums text-stone-600 dark:text-stone-400">
                  {todayReviews} / {settings.dailyReviewGoal} daily goal
                </span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 text-balance dark:text-stone-100">
                {activeCategoryObj
                  ? `${activeCategoryObj.name} Study Briefing`
                  : 'Your Daily Recall & Practice Hub'}
              </h1>
              <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-stone-600 dark:text-stone-300">
                {activeCategoryObj
                  ? activeCategoryObj.description
                  : 'Review categorized flashcards, challenge yourself with timed or study-mode quizzes, and track long-term memory intervals across every subject.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartStudyCategory(selectedCategoryId, 'flashcards')}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
              >
                <Layers className="h-4 w-4" />
                {dueCards.length > 0 ? `Study ${dueCards.length} Due Cards` : 'Browse Flashcards'}
              </button>
              <button
                type="button"
                onClick={() => onStartStudyCategory(selectedCategoryId, 'quizzes')}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-300 px-4 py-2.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 dark:border-amber-500/50 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
              >
                <Target className="h-4 w-4" />
                Launch Practice Quiz ({scopedQuestions.length} Qs)
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full border-t lg:border-t-0 lg:border-l border-amber-200/80 dark:border-stone-800 bg-amber-50/50 dark:bg-stone-900">
            {!imgError ? (
              <img
                src="/src/assets/images/studybuddy_editorial_1795803424024.jpg"
                alt="StudyBuddy grid notebook with red ribbon, brass pen, and red-and-yellow index cards"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-amber-50 via-white to-red-50 p-6 text-center dark:from-stone-900 dark:via-stone-900 dark:to-red-950/30">
                <BookOpen className="h-8 w-8 text-red-600 dark:text-amber-400" />
                <span className="mt-2 font-display text-sm font-semibold text-stone-800 dark:text-stone-200">
                  StudyBuddy Index Library
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 4-column KPI strip directly below the hero split */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-amber-200/70 border-t border-amber-200/80 dark:divide-stone-800 dark:border-stone-800">
          <div className="p-5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">Due Now</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-amber-400">
              {dueCards.length}
            </div>
            <div className="mt-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
              of {scopedCards.length} total cards
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">Retention Mastery</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-100">
              {masteryPct}%
            </div>
            <div className="mt-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
              {masteredCount} graduated cards
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">Quiz Accuracy</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-100">
              {quizAttempts.length > 0 ? `${quizAccuracy}%` : '—'}
            </div>
            <div className="mt-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
              {quizAttempts.length} completed sessions
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">Active Study Streak</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-100">
              {streakDays}d
            </div>
            <div className="mt-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
              {todayReviews} reviews logged today
            </div>
          </div>
        </div>
      </section>

      {/* Subject Categories Directory */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-100">
              Study Categories ({categories.length})
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Pick a subject to study flashcards, take a practice quiz, or inspect spaced repetition intervals.
            </p>
          </div>
          {selectedCategoryId !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="text-xs font-medium text-red-600 hover:underline whitespace-nowrap shrink-0 dark:text-amber-400"
            >
              Show All Subjects
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {categories.map((cat) => {
            const catCards = flashcards.filter((c) => c.categoryId === cat.id);
            const catDue = catCards.filter((c) => isCardDue(c, nowMs)).length;
            const catGraduated = catCards.filter(
              (c) => getMaturityTier(c) === 'Young' || getMaturityTier(c) === 'Mature'
            ).length;
            const catPct = catCards.length > 0 ? Math.round((catGraduated / catCards.length) * 100) : 0;
            const catQs = questions.filter((q) => q.categoryId === cat.id).length;
            const isSelected = selectedCategoryId === cat.id;

            return (
              <div
                key={cat.id}
                className={`rounded-xl border bg-white p-5 transition-colors flex flex-col justify-between gap-4 dark:bg-[#1E1717] ${
                  isSelected
                    ? 'border-red-500 ring-1 ring-red-500/20 dark:border-amber-400'
                    : 'border-amber-200/80 dark:border-stone-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    <span className="font-mono font-semibold text-red-700 dark:text-amber-400">{cat.code}</span>
                    <span>
                      {catCards.length} cards · {catQs} Qs
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 line-clamp-2 dark:text-stone-400">
                    {cat.description}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                      <span className="text-stone-500 dark:text-stone-400">
                        Mastery ({catPct}%)
                      </span>
                      <span
                        className={
                          catDue > 0
                            ? 'font-semibold text-red-600 dark:text-amber-400'
                            : 'font-medium text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {catDue > 0 ? `${catDue} due` : 'Caught up'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-amber-100 overflow-hidden dark:bg-stone-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-red-600 to-amber-500 transition-all"
                        style={{ width: `${catPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-amber-100 dark:border-stone-800">
                    <button
                      type="button"
                      onClick={() => onStartStudyCategory(cat.id, 'flashcards')}
                      className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      Flashcards
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartStudyCategory(cat.id, 'quizzes')}
                      className="flex-1 rounded-lg border border-amber-300 bg-amber-100/80 px-3 py-2 text-xs font-semibold text-stone-900 hover:bg-amber-200 transition-colors whitespace-nowrap shrink-0 dark:border-amber-500/40 dark:bg-amber-400/90 dark:text-stone-950 dark:hover:bg-amber-300"
                    >
                      Quiz
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Actionable Feed: Due Queue + Recent Quiz Sessions */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-amber-200/80 bg-white p-5 dark:border-stone-800 dark:bg-[#1E1717]">
          <div className="flex items-center justify-between pb-3 border-b border-amber-100 dark:border-stone-800">
            <div>
              <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
                Immediate Review Queue
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Next cards scheduled by SM-2 priority
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('srs')}
              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline whitespace-nowrap shrink-0 dark:text-amber-400"
            >
              Open Tracker
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingDueList.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-2 text-sm font-medium text-stone-900 dark:text-stone-100">
                All due cards in this scope are reviewed
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Check the Spaced Repetition tab to inspect upcoming intervals or practice a quiz.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-amber-100/70 dark:divide-stone-800">
              {upcomingDueList.map((card) => {
                const cat = categoryMap.get(card.categoryId);
                return (
                  <li key={card.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {cat?.name ?? 'General'} · {card.deckName}
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-stone-900 truncate dark:text-stone-100">
                        {card.front}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-xs font-semibold text-red-600 tabular-nums dark:text-amber-400">
                        {formatRelativeDue(card.dueAt, nowMs)}
                      </span>
                      <div className="text-[11px] text-stone-400 tabular-nums">
                        EF {card.easeFactor.toFixed(2)}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-white p-5 dark:border-stone-800 dark:bg-[#1E1717]">
          <div className="flex items-center justify-between pb-3 border-b border-amber-100 dark:border-stone-800">
            <div>
              <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
                Recent Quiz Sessions
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Diagnostic scores across practice assessments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('quizzes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline whitespace-nowrap shrink-0 dark:text-amber-400"
            >
              Quiz Builder
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {quizAttempts.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">No quizzes completed yet</p>
              <button
                type="button"
                onClick={() => onNavigateTab('quizzes')}
                className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Start First Quiz
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-amber-100/70 dark:divide-stone-800">
              {quizAttempts.slice(0, 5).map((attempt) => {
                const pct = Math.round((attempt.correctCount / attempt.totalQuestions) * 100);
                const catNames = attempt.categoryIds
                  .map((id) => categoryMap.get(id)?.name ?? id)
                  .join(', ');
                return (
                  <li key={attempt.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        {catNames} · {attempt.mode === 'exam' ? 'Exam Mode' : 'Study Mode'}
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-stone-900 tabular-nums dark:text-stone-100">
                        {attempt.correctCount} / {attempt.totalQuestions} correct · {attempt.durationSec}s
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          pct >= 80
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : pct >= 60
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
