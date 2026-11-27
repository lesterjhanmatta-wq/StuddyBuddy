import {
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
  Eye,
  Lightbulb,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Flashcard, ReviewRating, StudyCategory, StudySettings } from '../types/study';
import { formatRelativeDue, getMaturityTier, isCardDue, previewRatingIntervals } from '../utils/sm2';

interface FlashcardsViewProps {
  categories: StudyCategory[];
  flashcards: Flashcard[];
  selectedCategoryId: string;
  settings: StudySettings;
  initialSubMode?: 'study' | 'browse';
  onReviewCard: (cardId: string, rating: ReviewRating) => void;
  onAddCard: (input: {
    categoryId: string;
    deckName: string;
    front: string;
    back: string;
    hint?: string;
    formulaOrCode?: string;
  }) => void;
  onUpdateCard: (
    cardId: string,
    updates: Partial<Pick<Flashcard, 'categoryId' | 'deckName' | 'front' | 'back' | 'hint' | 'formulaOrCode'>>
  ) => void;
  onDeleteCard: (cardId: string) => void;
}

type QueueFilter = 'due' | 'all' | 'new' | 'mastered';

export function FlashcardsView({
  categories,
  flashcards,
  selectedCategoryId,
  settings,
  initialSubMode = 'study',
  onReviewCard,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
}: FlashcardsViewProps) {
  const [subMode, setSubMode] = useState<'study' | 'browse'>(initialSubMode);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('due');
  const [searchQuery, setSearchQuery] = useState('');
  const [reverseSides, setReverseSides] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const [sessionQueueIds, setSessionQueueIds] = useState<string[] | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionGoodOrEasy, setSessionGoodOrEasy] = useState(0);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [formCategory, setFormCategory] = useState(
    selectedCategoryId !== 'all' ? selectedCategoryId : categories[0]?.id ?? ''
  );
  const [formDeck, setFormDeck] = useState('');
  const [formFront, setFormFront] = useState('');
  const [formBack, setFormBack] = useState('');
  const [formHint, setFormHint] = useState('');
  const [formFormula, setFormFormula] = useState('');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const scopedCards = useMemo(() => {
    const now = Date.now();
    return flashcards.filter((card) => {
      if (selectedCategoryId !== 'all' && card.categoryId !== selectedCategoryId) return false;
      if (queueFilter === 'due') return isCardDue(card, now);
      if (queueFilter === 'new') return card.state === 'new';
      if (queueFilter === 'mastered') {
        const tier = getMaturityTier(card);
        return tier === 'Young' || tier === 'Mature';
      }
      return true;
    });
  }, [flashcards, selectedCategoryId, queueFilter]);

  const browseCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedCards.filter((card) => {
      if (!q) return true;
      return (
        card.front.toLowerCase().includes(q) ||
        card.back.toLowerCase().includes(q) ||
        card.deckName.toLowerCase().includes(q)
      );
    });
  }, [scopedCards, searchQuery]);

  const activeStudyCards = useMemo(() => {
    const base = sessionQueueIds
      ? sessionQueueIds
          .map((id) => flashcards.find((c) => c.id === id))
          .filter((c): c is Flashcard => Boolean(c))
      : scopedCards;

    if (shuffleSeed === 0) return base;
    const copy = [...base];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 7 + shuffleSeed * 13) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [sessionQueueIds, flashcards, scopedCards, shuffleSeed]);

  useEffect(() => {
    setSessionQueueIds(null);
    setCurrentIdx(0);
    setIsFlipped(false);
    setShowHint(false);
    setSessionReviewed(0);
    setSessionGoodOrEasy(0);
  }, [selectedCategoryId, queueFilter]);

  const activeCard = activeStudyCards[currentIdx] ?? null;

  const startSnapshotSession = useCallback((cards: Flashcard[]) => {
    setSessionQueueIds(cards.map((c) => c.id));
    setCurrentIdx(0);
    setIsFlipped(false);
    setShowHint(false);
    setSessionReviewed(0);
    setSessionGoodOrEasy(0);
    setSubMode('study');
  }, []);

  const handleGrade = useCallback(
    (rating: ReviewRating) => {
      if (!activeCard) return;
      if (!sessionQueueIds) {
        setSessionQueueIds(activeStudyCards.map((c) => c.id));
      }
      onReviewCard(activeCard.id, rating);
      setSessionReviewed((n) => n + 1);
      if (rating >= 3) {
        setSessionGoodOrEasy((n) => n + 1);
      }
      setIsFlipped(false);
      setShowHint(false);
      setCurrentIdx((idx) => idx + 1);
    },
    [activeCard, activeStudyCards, onReviewCard, sessionQueueIds]
  );

  useEffect(() => {
    if (subMode !== 'study' || editorOpen || !activeCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'h' && activeCard.hint) {
        setShowHint((h) => !h);
      } else if (isFlipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleGrade(Number(e.key) as ReviewRating);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subMode, editorOpen, activeCard, isFlipped, handleGrade]);

  const openCreateModal = () => {
    setEditingCard(null);
    setFormCategory(selectedCategoryId !== 'all' ? selectedCategoryId : categories[0]?.id ?? '');
    setFormDeck('');
    setFormFront('');
    setFormBack('');
    setFormHint('');
    setFormFormula('');
    setEditorOpen(true);
  };

  const openEditModal = (card: Flashcard) => {
    setEditingCard(card);
    setFormCategory(card.categoryId);
    setFormDeck(card.deckName);
    setFormFront(card.front);
    setFormBack(card.back);
    setFormHint(card.hint ?? '');
    setFormFormula(card.formulaOrCode ?? '');
    setEditorOpen(true);
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFront.trim() || !formBack.trim() || !formCategory) return;
    if (editingCard) {
      onUpdateCard(editingCard.id, {
        categoryId: formCategory,
        deckName: formDeck.trim() || 'General Deck',
        front: formFront.trim(),
        back: formBack.trim(),
        hint: formHint.trim() || undefined,
        formulaOrCode: formFormula.trim() || undefined,
      });
    } else {
      onAddCard({
        categoryId: formCategory,
        deckName: formDeck.trim() || 'General Deck',
        front: formFront,
        back: formBack,
        hint: formHint,
        formulaOrCode: formFormula,
      });
    }
    setEditorOpen(false);
  };

  const intervalPreviews = activeCard ? previewRatingIntervals(activeCard, Date.now(), settings) : null;
  const sessionComplete = activeStudyCards.length > 0 && currentIdx >= activeStudyCards.length;

  return (
    <div className="space-y-6">
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200/80 bg-white p-4 dark:border-stone-800 dark:bg-[#1E1717]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-amber-100/70 p-1 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setSubMode('study')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subMode === 'study'
                  ? 'bg-white text-red-700 shadow-xs dark:bg-stone-800 dark:text-amber-300'
                  : 'text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              Study Stage
            </button>
            <button
              type="button"
              onClick={() => setSubMode('browse')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subMode === 'browse'
                  ? 'bg-white text-red-700 shadow-xs dark:bg-stone-800 dark:text-amber-300'
                  : 'text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              Deck Browser ({browseCards.length})
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-amber-200/80 p-1 dark:border-stone-800">
            {(
              [
                { id: 'due', label: 'Due Now' },
                { id: 'new', label: 'New' },
                { id: 'mastered', label: 'Graduated' },
                { id: 'all', label: 'All Cards' },
              ] as { id: QueueFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQueueFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  queueFilter === opt.id
                    ? 'bg-red-600 text-white'
                    : 'text-stone-600 hover:bg-amber-50 dark:text-stone-400 dark:hover:bg-stone-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {subMode === 'study' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setReverseSides((r) => !r);
                  setIsFlipped(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  reverseSides
                    ? 'border-red-500 bg-amber-100/80 text-red-900 dark:bg-red-950/50 dark:text-amber-300'
                    : 'border-amber-200 bg-white text-stone-700 hover:bg-amber-50/50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {reverseSides ? 'Back → Front' : 'Front → Back'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShuffleSeed((s) => s + 1);
                  setCurrentIdx(0);
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-amber-50/50 transition-colors whitespace-nowrap shrink-0 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-stone-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Card
          </button>
        </div>
      </div>

      {/* STUDY STAGE */}
      {subMode === 'study' && (
        <div>
          {activeStudyCards.length === 0 ? (
            <div className="rounded-xl border border-amber-200/80 bg-white p-12 text-center dark:border-stone-800 dark:bg-[#1E1717]">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <h2 className="mt-3 font-display text-xl font-semibold text-stone-900 dark:text-stone-100">
                No cards matching this filter right now
              </h2>
              <p className="mt-1.5 max-w-md mx-auto text-sm text-stone-500 dark:text-stone-400">
                {queueFilter === 'due'
                  ? 'You have completed all due flashcards in this category. Practice all cards or switch to a quiz.'
                  : 'Add a new flashcard to this subject or broaden your filter.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {queueFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setQueueFilter('all')}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                  >
                    Practice All Cards
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-lg border border-amber-300 bg-amber-100 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-200"
                >
                  Create Flashcard
                </button>
              </div>
            </div>
          ) : sessionComplete ? (
            <div className="rounded-xl border border-amber-200/80 bg-white p-10 text-center dark:border-stone-800 dark:bg-[#1E1717]">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <h2 className="mt-3 font-display text-2xl font-bold text-stone-900 dark:text-stone-100">
                Study Session Complete
              </h2>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 tabular-nums">
                Reviewed {sessionReviewed} cards ·{' '}
                {sessionReviewed > 0 ? Math.round((sessionGoodOrEasy / sessionReviewed) * 100) : 100}% recall
                confidence
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSessionQueueIds(null);
                    setCurrentIdx(0);
                    setIsFlipped(false);
                    setSessionReviewed(0);
                    setSessionGoodOrEasy(0);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reload Queue
                </button>
                {queueFilter === 'due' && (
                  <button
                    type="button"
                    onClick={() => setQueueFilter('all')}
                    className="rounded-lg border border-amber-300 bg-amber-100 px-4 py-2.5 text-sm font-semibold text-stone-900 hover:bg-amber-200"
                  >
                    Review Entire Deck Anyway
                  </button>
                )}
              </div>
            </div>
          ) : activeCard ? (
            <div className="mx-auto max-w-3xl space-y-4">
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                <span>
                  Card {currentIdx + 1} of {activeStudyCards.length} ·{' '}
                  {categoryMap.get(activeCard.categoryId)?.name ?? 'Subject'} · {activeCard.deckName}
                </span>
                <span>
                  Maturity: {getMaturityTier(activeCard)} · Ease {activeCard.easeFactor.toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-amber-100 overflow-hidden dark:bg-stone-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-600 to-amber-500 transition-all"
                  style={{
                    width: `${Math.round(((currentIdx + (isFlipped ? 0.5 : 0)) / activeStudyCards.length) * 100)}%`,
                  }}
                />
              </div>

              {/* Interactive 3D Flip Card */}
              <div className="card-perspective">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setIsFlipped((f) => !f);
                  }}
                  aria-label={isFlipped ? 'Flip card back to question' : 'Flip card to reveal answer'}
                  className={`card-inner relative min-h-[340px] w-full cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600 ${
                    isFlipped ? 'is-flipped' : ''
                  }`}
                >
                  {/* Front Face */}
                  <div className="card-face absolute inset-0 flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-7 sm:p-9 dark:border-stone-800 dark:bg-[#1E1717]">
                    <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                      <span>{reverseSides ? 'Answer Prompt' : 'Question Prompt'}</span>
                      <span className="font-mono tabular-nums text-red-700 dark:text-amber-400">
                        {formatRelativeDue(activeCard.dueAt)}
                      </span>
                    </div>

                    <div className="my-auto py-4">
                      <p className="font-display text-xl sm:text-2xl font-semibold leading-snug text-stone-900 dark:text-stone-100">
                        {reverseSides ? activeCard.back : activeCard.front}
                      </p>

                      {showHint && activeCard.hint && (
                        <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                          <span className="font-semibold">Hint: </span>
                          {activeCard.hint}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-amber-100 pt-4 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                      <span>Click card or press Space to flip</span>
                      {activeCard.hint && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowHint((h) => !h);
                          }}
                          className="inline-flex items-center gap-1 font-medium text-red-700 hover:underline dark:text-amber-400"
                        >
                          <Lightbulb className="h-3.5 w-3.5" />
                          {showHint ? 'Hide Hint (H)' : 'Show Hint (H)'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Back Face */}
                  <div className="card-face card-face-back absolute inset-0 flex flex-col justify-between rounded-xl border border-red-300 bg-white p-7 sm:p-9 dark:border-red-900/70 dark:bg-[#1E1717]">
                    <div className="flex items-center justify-between text-xs text-red-700 font-semibold dark:text-amber-400">
                      <span>{reverseSides ? 'Original Question' : 'Verified Answer'}</span>
                      <span className="font-mono font-normal tabular-nums text-stone-500 dark:text-stone-400">
                        Reps: {activeCard.repetitions} · Lapses: {activeCard.lapses}
                      </span>
                    </div>

                    <div className="my-auto space-y-4 py-4">
                      <p className="text-base sm:text-lg leading-relaxed text-stone-900 dark:text-stone-100">
                        {reverseSides ? activeCard.front : activeCard.back}
                      </p>

                      {activeCard.formulaOrCode && (
                        <pre className="overflow-x-auto rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 font-mono text-xs sm:text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-amber-200">
                          {activeCard.formulaOrCode}
                        </pre>
                      )}
                    </div>

                    <div className="border-t border-amber-100 pt-4 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                      Rate recall below (keys 1–4) to schedule next SM-2 interval
                    </div>
                  </div>
                </div>
              </div>

              {!isFlipped ? (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setIsFlipped(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal Answer (Space)
                  </button>
                </div>
              ) : (
                intervalPreviews && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {(
                      [
                        {
                          rating: 1 as ReviewRating,
                          title: 'Again',
                          keyHint: '1',
                          tone: 'border-red-300 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200 dark:hover:bg-red-950/70',
                        },
                        {
                          rating: 2 as ReviewRating,
                          title: 'Hard',
                          keyHint: '2',
                          tone: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/70',
                        },
                        {
                          rating: 3 as ReviewRating,
                          title: 'Good',
                          keyHint: '3',
                          tone: 'border-amber-400 bg-amber-200/70 text-stone-950 hover:bg-amber-200 dark:border-amber-500/60 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30',
                        },
                        {
                          rating: 4 as ReviewRating,
                          title: 'Easy',
                          keyHint: '4',
                          tone: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950/70',
                        },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.rating}
                        type="button"
                        onClick={() => handleGrade(btn.rating)}
                        className={`rounded-xl border px-4 py-3 text-left transition-colors ${btn.tone}`}
                      >
                        <div className="flex items-center justify-between text-xs opacity-80">
                          <span>Key {btn.keyHint}</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {intervalPreviews[btn.rating]}
                          </span>
                        </div>
                        <div className="mt-1 font-display text-sm font-bold">{btn.title}</div>
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* DECK BROWSER & EDITOR */}
      {subMode === 'browse' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search prompts, answers, or deck names..."
                className="w-full rounded-lg border border-amber-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-red-500 focus:outline-none dark:border-stone-800 dark:bg-[#1E1717] dark:text-stone-100"
              />
            </div>
            {browseCards.length > 0 && (
              <button
                type="button"
                onClick={() => startSnapshotSession(browseCards)}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
              >
                Study Filtered ({browseCards.length})
              </button>
            )}
          </div>

          {browseCards.length === 0 ? (
            <div className="rounded-xl border border-amber-200/80 bg-white p-10 text-center dark:border-stone-800 dark:bg-[#1E1717]">
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                No flashcards match your current search or filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {browseCards.map((card) => {
                const cat = categoryMap.get(card.categoryId);
                return (
                  <div
                    key={card.id}
                    className="rounded-xl border border-amber-200/80 bg-white p-5 flex flex-col justify-between gap-4 dark:border-stone-800 dark:bg-[#1E1717]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                        <span className="truncate">
                          {cat?.name ?? 'General'} · {card.deckName}
                        </span>
                        <span className="font-mono shrink-0 text-red-700 dark:text-amber-400">
                          {formatRelativeDue(card.dueAt)}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-base font-semibold text-stone-900 dark:text-stone-100">
                        {card.front}
                      </h3>
                      <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{card.back}</p>
                      {card.formulaOrCode && (
                        <pre className="mt-2.5 overflow-x-auto rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 font-mono text-xs text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-amber-200">
                          {card.formulaOrCode}
                        </pre>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-amber-100 pt-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400 tabular-nums">
                      <span>
                        {getMaturityTier(card)} · EF {card.easeFactor.toFixed(2)} · Interval{' '}
                        {Math.round(card.intervalDays)}d
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(card)}
                          aria-label="Edit flashcard"
                          className="rounded-md p-1.5 text-stone-500 hover:bg-amber-50 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCard(card.id)}
                          aria-label="Delete flashcard"
                          className="rounded-md p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT FLASHCARD MODAL */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="flashcard-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-[#1E1717]">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100 dark:border-stone-800">
              <h2 id="flashcard-modal-title" className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                {editingCard ? 'Edit Flashcard' : 'Create Flashcard'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-stone-400 hover:bg-amber-50 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCard} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Subject Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Sub-Deck Name
                  </label>
                  <input
                    type="text"
                    value={formDeck}
                    onChange={(e) => setFormDeck(e.target.value)}
                    placeholder="e.g. Fractions"
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Front Prompt (Question)
                </label>
                <textarea
                  rows={2}
                  required
                  value={formFront}
                  onChange={(e) => setFormFront(e.target.value)}
                  placeholder="Enter the concept or question..."
                  className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Back Answer (Explanation)
                </label>
                <textarea
                  rows={3}
                  required
                  value={formBack}
                  onChange={(e) => setFormBack(e.target.value)}
                  placeholder="Enter the concise, accurate answer..."
                  className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Optional Hint
                  </label>
                  <input
                    type="text"
                    value={formHint}
                    onChange={(e) => setFormHint(e.target.value)}
                    placeholder="Subtle recall cue"
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Formula / Rule Snippet
                  </label>
                  <input
                    type="text"
                    value={formFormula}
                    onChange={(e) => setFormFormula(e.target.value)}
                    placeholder="e.g. a² + b² = c²"
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-red-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  {editingCard ? 'Save Changes' : 'Create Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
