import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Layers,
  Play,
  Plus,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  QuestionDifficulty,
  QuestionFormat,
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestion,
  StudyCategory,
} from '../types/study';

interface QuizzesViewProps {
  categories: StudyCategory[];
  questions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  selectedCategoryId: string;
  onAddQuestion: (input: {
    categoryId: string;
    format: QuestionFormat;
    difficulty: QuestionDifficulty;
    prompt: string;
    options?: string[];
    correctIndex?: number;
    acceptedAnswers?: string[];
    explanation: string;
  }) => void;
  onRecordAttempt: (attempt: Omit<QuizAttempt, 'id'>) => void;
  onConvertMissedToFlashcards: (questionIds: string[]) => number;
}

type QuizPhase = 'configure' | 'active' | 'results';

export function QuizzesView({
  categories,
  questions,
  quizAttempts,
  selectedCategoryId,
  onAddQuestion,
  onRecordAttempt,
  onConvertMissedToFlashcards,
}: QuizzesViewProps) {
  const [phase, setPhase] = useState<QuizPhase>('configure');

  const [chosenCategoryIds, setChosenCategoryIds] = useState<string[]>(
    selectedCategoryId === 'all' ? categories.map((c) => c.id) : [selectedCategoryId]
  );
  const [quizMode, setQuizMode] = useState<'study' | 'exam'>('study');
  const [questionLimit, setQuestionLimit] = useState<number>(10);
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | QuestionDifficulty>('All');

  const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
  const [cursor, setCursor] = useState(0);
  const [selectedMcq, setSelectedMcq] = useState<Record<string, number>>({});
  const [recallInputs, setRecallInputs] = useState<Record<string, string>>({});
  const [submittedIds, setSubmittedIds] = useState<Record<string, boolean>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [elapsedSec, setElapsedSec] = useState(0);

  const [lastAttempt, setLastAttempt] = useState<Omit<QuizAttempt, 'id'> | null>(null);
  const [convertedNotice, setConvertedNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [newCatId, setNewCatId] = useState(categories[0]?.id ?? '');
  const [newFormat, setNewFormat] = useState<QuestionFormat>('mcq');
  const [newDifficulty, setNewDifficulty] = useState<QuestionDifficulty>('Intermediate');
  const [newPrompt, setNewPrompt] = useState('');
  const [newOptions, setNewOptions] = useState(['', '', '', '']);
  const [newCorrectIdx, setNewCorrectIdx] = useState(0);
  const [newRecallAnswers, setNewRecallAnswers] = useState('');
  const [newExplanation, setNewExplanation] = useState('');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  useEffect(() => {
    if (phase === 'configure') {
      if (selectedCategoryId === 'all') {
        setChosenCategoryIds(categories.map((c) => c.id));
      } else {
        setChosenCategoryIds([selectedCategoryId]);
      }
    }
  }, [selectedCategoryId, categories, phase]);

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const matchingPool = useMemo(() => {
    return questions.filter((q) => {
      if (!chosenCategoryIds.includes(q.categoryId)) return false;
      if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [questions, chosenCategoryIds, difficultyFilter]);

  const toggleCategoryChoice = (catId: string) => {
    setChosenCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const evaluateQuestion = (q: QuizQuestion): boolean => {
    if (q.format === 'mcq') {
      return selectedMcq[q.id] === q.correctIndex;
    }
    const raw = (recallInputs[q.id] ?? '').trim().toLowerCase();
    if (!raw) return false;
    return (q.acceptedAnswers ?? []).some((ans) => ans.trim().toLowerCase() === raw);
  };

  const startQuiz = (customPool?: QuizQuestion[]) => {
    const source = customPool ?? matchingPool;
    if (source.length === 0) return;
    const shuffled = [...source].sort(() => Math.random() - 0.5);
    const limit = questionLimit === 0 ? shuffled.length : Math.min(questionLimit, shuffled.length);
    const picked = customPool ? shuffled : shuffled.slice(0, limit);

    setActiveQuestions(picked);
    setCursor(0);
    setSelectedMcq({});
    setRecallInputs({});
    setSubmittedIds({});
    setFlaggedIds({});
    setElapsedSec(0);
    setLastAttempt(null);
    setConvertedNotice(null);
    setPhase('active');
  };

  const finishQuiz = () => {
    const answers: QuizAnswerRecord[] = activeQuestions.map((q) => ({
      questionId: q.id,
      isCorrect: evaluateQuestion(q),
      selectedIndex: q.format === 'mcq' ? selectedMcq[q.id] : undefined,
      textResponse: q.format === 'recall' ? recallInputs[q.id] : undefined,
    }));

    const correctCount = answers.filter((a) => a.isCorrect).length;
    const missedQuestionIds = answers.filter((a) => !a.isCorrect).map((a) => a.questionId);
    const usedCategoryIds = Array.from(new Set(activeQuestions.map((q) => q.categoryId)));

    const attempt: Omit<QuizAttempt, 'id'> = {
      completedAt: Date.now(),
      categoryIds: usedCategoryIds,
      mode: quizMode,
      totalQuestions: activeQuestions.length,
      correctCount,
      durationSec: elapsedSec,
      missedQuestionIds,
      answers,
    };

    onRecordAttempt(attempt);
    setLastAttempt(attempt);
    setPhase('results');
  };

  const handleSaveNewQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim() || !newExplanation.trim() || !newCatId) return;

    if (newFormat === 'mcq') {
      const cleanedOpts = newOptions.map((o) => o.trim()).filter(Boolean);
      if (cleanedOpts.length < 2) return;
      onAddQuestion({
        categoryId: newCatId,
        format: 'mcq',
        difficulty: newDifficulty,
        prompt: newPrompt,
        options: cleanedOpts,
        correctIndex: Math.min(newCorrectIdx, cleanedOpts.length - 1),
        explanation: newExplanation,
      });
    } else {
      const accepted = newRecallAnswers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (accepted.length === 0) return;
      onAddQuestion({
        categoryId: newCatId,
        format: 'recall',
        difficulty: newDifficulty,
        prompt: newPrompt,
        acceptedAnswers: accepted,
        explanation: newExplanation,
      });
    }

    setNewPrompt('');
    setNewOptions(['', '', '', '']);
    setNewRecallAnswers('');
    setNewExplanation('');
    setModalOpen(false);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // CONFIGURE PHASE
  if (phase === 'configure') {
    const plannedCount =
      questionLimit === 0 ? matchingPool.length : Math.min(questionLimit, matchingPool.length);

    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-amber-200/80 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1717]">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-amber-100 dark:border-stone-800">
            <div>
              <h1 className="font-display text-2xl font-bold text-stone-900 dark:text-stone-100">
                Practice Quiz Builder
              </h1>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Build custom quizzes across {categories.length} subjects ({questions.length} total questions available).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setNewCatId(selectedCategoryId !== 'all' ? selectedCategoryId : categories[0]?.id ?? '');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-100 px-3.5 py-2 text-xs font-semibold text-stone-950 hover:bg-amber-200 whitespace-nowrap shrink-0 dark:border-amber-500/40 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Question
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  1. Included Subject Categories
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setChosenCategoryIds(categories.map((c) => c.id))}
                    className="font-medium text-red-600 hover:underline dark:text-amber-400"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setChosenCategoryIds([])}
                    className="font-medium text-stone-500 hover:underline dark:text-stone-400"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {categories.map((cat) => {
                  const count = questions.filter(
                    (q) =>
                      q.categoryId === cat.id &&
                      (difficultyFilter === 'All' || q.difficulty === difficultyFilter)
                  ).length;
                  const checked = chosenCategoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategoryChoice(cat.id)}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-3 text-left transition-colors ${
                        checked
                          ? 'border-red-500 bg-amber-50 text-stone-950 dark:border-amber-400 dark:bg-red-950/40 dark:text-stone-100'
                          : 'border-amber-200/70 bg-white text-stone-600 hover:bg-amber-50/40 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-400'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-sm font-semibold truncate">{cat.name}</div>
                        <div className="font-mono text-xs text-red-700 dark:text-amber-400">
                          {cat.code}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums shrink-0">
                        {count} Qs
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div>
                <span className="block text-sm font-semibold text-stone-900 dark:text-stone-100 mb-2">
                  2. Assessment Mode
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setQuizMode('study')}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      quizMode === 'study'
                        ? 'border-red-500 bg-amber-50 dark:border-amber-400 dark:bg-red-950/40'
                        : 'border-amber-200/70 bg-white dark:border-stone-800 dark:bg-stone-900/50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Study Mode
                    </div>
                    <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      Instant grading & explanations per item
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizMode('exam')}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      quizMode === 'exam'
                        ? 'border-red-500 bg-amber-50 dark:border-amber-400 dark:bg-red-950/40'
                        : 'border-amber-200/70 bg-white dark:border-stone-800 dark:bg-stone-900/50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Exam Mode
                    </div>
                    <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      Timed run, full review after submission
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Question Count
                  </label>
                  <div className="flex items-center gap-1 rounded-lg bg-amber-100/70 p-1 dark:bg-stone-900">
                    {[
                      { val: 5, label: '5' },
                      { val: 10, label: '10' },
                      { val: 20, label: '20' },
                      { val: 0, label: 'All' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setQuestionLimit(opt.val)}
                        className={`flex-1 rounded-md py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                          questionLimit === opt.val
                            ? 'bg-white text-red-700 shadow-xs dark:bg-stone-800 dark:text-amber-300'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Difficulty Filter
                  </label>
                  <select
                    value={difficultyFilter}
                    onChange={(e) => setDifficultyFilter(e.target.value as 'All' | QuestionDifficulty)}
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    <option value="All">All Difficulties</option>
                    <option value="Foundational">Foundational</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={matchingPool.length === 0}
                  onClick={() => startQuiz()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  Start Quiz ({plannedCount} of {matchingPool.length} available)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Quiz History Table */}
        <div className="rounded-xl border border-amber-200/80 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1717]">
          <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
            Completed Assessment Log
          </h2>
          {quizAttempts.length === 0 ? (
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              No quiz attempts recorded yet. Complete a practice run above to track weak spots.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-amber-200/70 text-xs font-medium text-stone-500 dark:border-stone-800 dark:text-stone-400">
                    <th className="pb-2.5 pr-4">Categories</th>
                    <th className="pb-2.5 pr-4">Mode</th>
                    <th className="pb-2.5 pr-4 text-right">Score</th>
                    <th className="pb-2.5 pr-4 text-right">Duration</th>
                    <th className="pb-2.5 text-right">Follow-Up</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100/70 dark:divide-stone-800">
                  {quizAttempts.map((att) => {
                    const pct = Math.round((att.correctCount / att.totalQuestions) * 100);
                    const names = att.categoryIds.map((id) => categoryMap.get(id)?.name ?? id).join(', ');
                    return (
                      <tr key={att.id} className="hover:bg-amber-50/40 dark:hover:bg-stone-800/40">
                        <td className="py-3 pr-4 font-medium text-stone-900 dark:text-stone-100">
                          {names}
                        </td>
                        <td className="py-3 pr-4 text-xs text-stone-500 dark:text-stone-400">
                          {att.mode === 'exam' ? 'Exam' : 'Study'}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold">
                          <span
                            className={
                              pct >= 80
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : pct >= 60
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-red-600 dark:text-red-400'
                            }
                          >
                            {att.correctCount}/{att.totalQuestions} ({pct}%)
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
                          {formatTimer(att.durationSec)}
                        </td>
                        <td className="py-3 text-right">
                          {att.missedQuestionIds.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const missedQs = questions.filter((q) =>
                                  att.missedQuestionIds.includes(q.id)
                                );
                                if (missedQs.length > 0) startQuiz(missedQs);
                              }}
                              className="text-xs font-medium text-red-600 hover:underline whitespace-nowrap dark:text-amber-400"
                            >
                              Retest {att.missedQuestionIds.length} Missed
                            </button>
                          ) : (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400">
                              100% Cleared
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Quiz Question Modal */}
        {modalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-amber-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-[#1E1717]">
              <div className="flex items-center justify-between pb-3 border-b border-amber-100 dark:border-stone-800">
                <h2 id="quiz-modal-title" className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                  Add Practice Question
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-amber-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveNewQuestion} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      Category
                    </label>
                    <select
                      value={newCatId}
                      onChange={(e) => setNewCatId(e.target.value)}
                      className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      Format
                    </label>
                    <select
                      value={newFormat}
                      onChange={(e) => setNewFormat(e.target.value as QuestionFormat)}
                      className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    >
                      <option value="mcq">Multiple Choice</option>
                      <option value="recall">Type-In Recall</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      Difficulty
                    </label>
                    <select
                      value={newDifficulty}
                      onChange={(e) => setNewDifficulty(e.target.value as QuestionDifficulty)}
                      className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    >
                      <option value="Foundational">Foundational</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Question Prompt
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={newPrompt}
                    onChange={(e) => setNewPrompt(e.target.value)}
                    placeholder="Write the practice question..."
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>

                {newFormat === 'mcq' ? (
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                      Answer Choices (select radio button for correct answer)
                    </span>
                    {newOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correct-opt"
                          checked={newCorrectIdx === idx}
                          onChange={() => setNewCorrectIdx(idx)}
                          aria-label={`Mark option ${idx + 1} as correct`}
                        />
                        <input
                          type="text"
                          required={idx < 2}
                          value={opt}
                          onChange={(e) => {
                            const copy = [...newOptions];
                            copy[idx] = e.target.value;
                            setNewOptions(copy);
                          }}
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                      Accepted Short Answers (comma-separated)
                    </label>
                    <input
                      type="text"
                      required
                      value={newRecallAnswers}
                      onChange={(e) => setNewRecallAnswers(e.target.value)}
                      placeholder="e.g. mitochondria, mitochondrion"
                      className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Explanation
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={newExplanation}
                    onChange={(e) => setNewExplanation(e.target.value)}
                    placeholder="Why is this answer correct?"
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-amber-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:text-stone-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Save Question
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ACTIVE QUIZ PHASE
  if (phase === 'active') {
    const q = activeQuestions[cursor];
    const isSubmittedInStudy = quizMode === 'study' && Boolean(submittedIds[q.id]);
    const isCorrectNow = evaluateQuestion(q);

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-white px-5 py-3.5 dark:border-stone-800 dark:bg-[#1E1717]">
          <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            Question {cursor + 1} of {activeQuestions.length} ·{' '}
            {categoryMap.get(q.categoryId)?.name ?? 'Subject'} · {q.difficulty}
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-stone-700 tabular-nums dark:text-stone-300">
              <Clock className="h-3.5 w-3.5 text-red-600 dark:text-amber-400" />
              {formatTimer(elapsedSec)}
            </span>
            <button
              type="button"
              onClick={() =>
                setFlaggedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
              }
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                flaggedIds[q.id]
                  ? 'bg-amber-200 text-stone-950 dark:bg-amber-500/30 dark:text-amber-200'
                  : 'text-stone-600 hover:bg-amber-50 dark:text-stone-400 dark:hover:bg-stone-800'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              {flaggedIds[q.id] ? 'Flagged' : 'Flag'}
            </button>
          </div>
        </div>

        {/* Question Navigator Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          {activeQuestions.map((item, idx) => {
            const answered =
              item.format === 'mcq'
                ? selectedMcq[item.id] !== undefined
                : (recallInputs[item.id] ?? '').trim().length > 0;
            const current = idx === cursor;
            const flagged = flaggedIds[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCursor(idx)}
                className={`h-8 min-w-8 rounded-md px-2 font-mono text-xs font-semibold tabular-nums transition-colors border ${
                  current
                    ? 'border-red-600 bg-red-600 text-white'
                    : flagged
                    ? 'border-amber-400 bg-amber-100 text-stone-950 dark:bg-amber-950/40 dark:text-amber-300'
                    : answered
                    ? 'border-amber-300 bg-amber-50 text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100'
                    : 'border-amber-200/70 bg-white text-stone-500 dark:border-stone-800 dark:bg-[#1E1717] dark:text-stone-400'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Main Question Card */}
        <div className="rounded-xl border border-amber-200/80 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-[#1E1717]">
          <h2 className="font-display text-lg sm:text-xl font-semibold leading-snug text-stone-900 dark:text-stone-100">
            {q.prompt}
          </h2>

          {q.format === 'mcq' && q.options ? (
            <div className="mt-6 space-y-2.5">
              {q.options.map((opt, optIdx) => {
                const isSelected = selectedMcq[q.id] === optIdx;
                const isCorrectOption = q.correctIndex === optIdx;

                let optionStyle =
                  'border-amber-200/80 bg-white text-stone-800 hover:bg-amber-50/50 dark:border-stone-800 dark:bg-stone-900/60 dark:text-stone-200 dark:hover:bg-stone-800';
                if (isSubmittedInStudy) {
                  if (isCorrectOption) {
                    optionStyle =
                      'border-emerald-500 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100';
                  } else if (isSelected) {
                    optionStyle =
                      'border-red-500 bg-red-50/80 text-red-950 dark:border-red-500 dark:bg-red-950/40 dark:text-red-100';
                  }
                } else if (isSelected) {
                  optionStyle =
                    'border-red-600 bg-amber-50 text-stone-950 dark:border-amber-400 dark:bg-red-950/50 dark:text-stone-100';
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    disabled={isSubmittedInStudy}
                    onClick={() => {
                      setSelectedMcq((prev) => ({ ...prev, [q.id]: optIdx }));
                      if (quizMode === 'study') {
                        setSubmittedIds((prev) => ({ ...prev, [q.id]: true }));
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-3 rounded-lg border px-4 py-3.5 text-left text-sm transition-colors ${optionStyle}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold opacity-70">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span>{opt}</span>
                    </div>
                    {isSubmittedInStudy && isCorrectOption && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Correct
                      </span>
                    )}
                    {isSubmittedInStudy && isSelected && !isCorrectOption && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0 dark:text-red-400">
                        <XCircle className="h-4 w-4" />
                        Incorrect
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400">
                Type exact concept or keyword
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={isSubmittedInStudy}
                  value={recallInputs[q.id] ?? ''}
                  onChange={(e) =>
                    setRecallInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && quizMode === 'study') {
                      e.preventDefault();
                      setSubmittedIds((prev) => ({ ...prev, [q.id]: true }));
                    }
                  }}
                  placeholder="Enter your answer..."
                  className="flex-1 rounded-lg border border-amber-200 bg-white px-4 py-2.5 text-sm text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                />
                {quizMode === 'study' && !isSubmittedInStudy && (
                  <button
                    type="button"
                    onClick={() => setSubmittedIds((prev) => ({ ...prev, [q.id]: true }))}
                    className="rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Check
                  </button>
                )}
              </div>
              {isSubmittedInStudy && (
                <div
                  className={`text-xs font-semibold ${
                    isCorrectNow
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {isCorrectNow
                    ? 'Accepted match!'
                    : `Expected: ${(q.acceptedAnswers ?? []).join(' / ')}`}
                </div>
              )}
            </div>
          )}

          {isSubmittedInStudy && (
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-sm text-stone-800 dark:border-stone-700 dark:bg-stone-900/70 dark:text-stone-300">
              <div className="font-semibold text-stone-900 dark:text-stone-100 mb-1">
                Explanation
              </div>
              {q.explanation}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-amber-100 pt-5 dark:border-stone-800">
            <button
              type="button"
              disabled={cursor === 0}
              onClick={() => setCursor((c) => Math.max(0, c - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-amber-50 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPhase('configure')}
                className="rounded-lg px-3 py-2 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400"
              >
                Quit Run
              </button>
              {cursor < activeQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCursor((c) => c + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishQuiz}
                  className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-stone-950 hover:bg-amber-300"
                >
                  Submit & Grade Quiz
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // RESULTS PHASE
  const pct = lastAttempt
    ? Math.round((lastAttempt.correctCount / lastAttempt.totalQuestions) * 100)
    : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-amber-200/80 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-[#1E1717]">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-amber-100 dark:border-stone-800">
          <div>
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Assessment Complete · {lastAttempt?.mode === 'exam' ? 'Exam Mode' : 'Study Mode'}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-stone-900 tabular-nums dark:text-stone-100">
              Score: {lastAttempt?.correctCount} / {lastAttempt?.totalQuestions} ({pct}%)
            </h1>
            <p className="mt-1 text-xs text-stone-500 tabular-nums dark:text-stone-400">
              Completed in {formatTimer(lastAttempt?.durationSec ?? 0)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {lastAttempt && lastAttempt.missedQuestionIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const created = onConvertMissedToFlashcards(lastAttempt.missedQuestionIds);
                  setConvertedNotice(
                    created > 0
                      ? `Added ${created} missed question${created > 1 ? 's' : ''} to your Flashcards deck for SM-2 review.`
                      : 'Missed questions are already present in your Flashcards deck.'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Layers className="h-3.5 w-3.5" />
                Send {lastAttempt.missedQuestionIds.length} Missed to Flashcards
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhase('configure')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-100 px-4 py-2.5 text-xs font-semibold text-stone-950 hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-400 dark:text-stone-950"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Quiz
            </button>
          </div>
        </div>

        {convertedNotice && (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            {convertedNotice}
          </div>
        )}

        <div className="mt-6 space-y-4">
          {activeQuestions.map((q, idx) => {
            const ans = lastAttempt?.answers.find((a) => a.questionId === q.id);
            const ok = ans?.isCorrect ?? false;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-amber-200/70 p-4 dark:border-stone-800"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Q{idx + 1} · {categoryMap.get(q.categoryId)?.name}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      ok
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                    {ok ? 'Correct' : 'Missed'}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {q.prompt}
                </p>
                <div className="mt-2 text-xs text-stone-600 dark:text-stone-300">
                  <span className="font-semibold">Correct Answer: </span>
                  {q.format === 'mcq' && q.options && q.correctIndex !== undefined
                    ? q.options[q.correctIndex]
                    : (q.acceptedAnswers ?? []).join(' / ')}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                  {q.explanation}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
