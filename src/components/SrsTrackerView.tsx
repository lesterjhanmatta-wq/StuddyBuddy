import {
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  DailyActivity,
  Flashcard,
  StudyCategory,
  StudySettings,
  StudyStoreState,
} from '../types/study';
import {
  DAY_MS,
  MaturityTier,
  formatIntervalLabel,
  formatRelativeDue,
  getMaturityTier,
  isCardDue,
  toLocalDateKey,
} from '../utils/sm2';

interface SrsTrackerViewProps {
  state: StudyStoreState;
  categories: StudyCategory[];
  flashcards: Flashcard[];
  dailyActivity: DailyActivity[];
  settings: StudySettings;
  selectedCategoryId: string;
  onResetCard: (cardId: string) => void;
  onUpdateSettings: (patch: Partial<StudySettings>) => void;
  onImportJson: (raw: string) => { ok: boolean; error?: string };
  onResetDemoData: () => void;
  onStudyCardNow: (categoryId: string) => void;
}

type SortKey = 'dueAt' | 'easeFactor' | 'intervalDays' | 'lapses';

export function SrsTrackerView({
  state,
  categories,
  flashcards,
  dailyActivity,
  settings,
  selectedCategoryId,
  onResetCard,
  onUpdateSettings,
  onImportJson,
  onResetDemoData,
  onStudyCardNow,
}: SrsTrackerViewProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'All' | MaturityTier>('All');
  const [sortBy, setSortBy] = useState<SortKey>('dueAt');
  const [sortAsc, setSortAsc] = useState(true);
  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const nowMs = Date.now();
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const scopedCards = useMemo(() => {
    return selectedCategoryId === 'all'
      ? flashcards
      : flashcards.filter((c) => c.categoryId === selectedCategoryId);
  }, [flashcards, selectedCategoryId]);

  const forecastDays = useMemo(() => {
    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    const todayStartMs = startOfToday.getTime();

    const buckets: { label: string; count: number; isToday: boolean }[] = [];
    for (let d = 0; d < 14; d++) {
      const dayStart = todayStartMs + d * DAY_MS;
      const dayEnd = dayStart + DAY_MS;
      const dt = new Date(dayStart);
      const label =
        d === 0
          ? 'Today'
          : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const count = scopedCards.filter((card) => {
        if (d === 0) return card.dueAt < dayEnd;
        return card.dueAt >= dayStart && card.dueAt < dayEnd;
      }).length;

      buckets.push({ label, count, isToday: d === 0 });
    }
    return buckets;
  }, [scopedCards, nowMs]);

  const maxForecastCount = Math.max(1, ...forecastDays.map((b) => b.count));

  const maturityCounts = useMemo(() => {
    const counts: Record<MaturityTier, number> = {
      New: 0,
      Learning: 0,
      Young: 0,
      Mature: 0,
    };
    for (const c of scopedCards) {
      counts[getMaturityTier(c)] += 1;
    }
    return counts;
  }, [scopedCards]);

  const heatmapDays = useMemo(() => {
    const map = new Map(dailyActivity.map((d) => [d.date, d]));
    const days: { date: string; reviews: number; quizzes: number }[] = [];
    for (let i = 27; i >= 0; i--) {
      const dt = new Date(nowMs - i * DAY_MS);
      const key = toLocalDateKey(dt);
      const entry = map.get(key);
      days.push({
        date: key,
        reviews: entry?.reviews ?? 0,
        quizzes: entry?.quizzes ?? 0,
      });
    }
    return days;
  }, [dailyActivity, nowMs]);

  const ledgerCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedCards
      .filter((c) => {
        if (tierFilter !== 'All' && getMaturityTier(c) !== tierFilter) return false;
        if (!q) return true;
        return (
          c.front.toLowerCase().includes(q) ||
          c.deckName.toLowerCase().includes(q) ||
          (categoryMap.get(c.categoryId)?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const diff = a[sortBy] - b[sortBy];
        return sortAsc ? diff : -diff;
      });
  }, [scopedCards, search, tierFilter, sortBy, sortAsc, categoryMap]);

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((v) => !v);
    } else {
      setSortBy(key);
      setSortAsc(true);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studybuddy-backup-${toLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportJson(String(reader.result ?? ''));
      setImportMessage({
        ok: res.ok,
        text: res.ok ? 'Backup imported and SM-2 schedules restored.' : res.error ?? 'Import failed.',
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const avgEase =
    scopedCards.length > 0
      ? (scopedCards.reduce((acc, c) => acc + c.easeFactor, 0) / scopedCards.length).toFixed(2)
      : '2.50';

  const dueNowCount = scopedCards.filter((c) => isCardDue(c, nowMs)).length;

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="rounded-xl border border-amber-200/80 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1717]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-stone-900 dark:text-stone-100">
              SM-2 Spaced Repetition Tracker
            </h1>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              Inspect scheduled review load, card maturity intervals, ease factor stability, and algorithm parameters.
            </p>
          </div>
          {dueNowCount > 0 && (
            <button
              type="button"
              onClick={() => onStudyCardNow(selectedCategoryId)}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0 tabular-nums"
            >
              Clear {dueNowCount} Due Cards
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-amber-200/70 rounded-lg border border-amber-200/80 dark:divide-stone-800 dark:border-stone-800">
          <div className="p-4">
            <div className="text-xs text-stone-500 dark:text-stone-400">New</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-100">
              {maturityCounts.New}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-stone-500 dark:text-stone-400">Learning / Relearning</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {maturityCounts.Learning}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-stone-500 dark:text-stone-400">Young (&lt; 21d)</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-600 dark:text-red-400">
              {maturityCounts.Young}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-stone-500 dark:text-stone-400">Mature (≥ 21d) · Avg EF {avgEase}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {maturityCounts.Mature}
            </div>
          </div>
        </div>
      </div>

      {/* Forecast Chart + 28-Day Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-amber-200/80 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1717]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
                14-Day Review Workload Forecast
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Scheduled card count per day based on current SM-2 due timestamps
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-end gap-2 h-44 pt-4">
            {forecastDays.map((day) => {
              const heightPct = Math.round((day.count / maxForecastCount) * 100);
              return (
                <div key={day.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                    {day.count > 0 ? day.count : ''}
                  </span>
                  <div className="w-full flex items-end justify-center h-28">
                    <div
                      title={`${day.label}: ${day.count} cards due`}
                      className={`w-full max-w-[26px] rounded-t-md transition-all ${
                        day.isToday
                          ? 'bg-red-600 dark:bg-red-500'
                          : day.count > 0
                          ? 'bg-amber-400 dark:bg-amber-500/80'
                          : 'bg-amber-100/70 dark:bg-stone-800/60'
                      }`}
                      style={{ height: `${Math.max(4, heightPct)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-stone-500 dark:text-stone-400 truncate max-w-full">
                    {day.isToday ? 'Today' : day.label.split(' ')[1]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-amber-200/80 bg-white p-6 flex flex-col justify-between gap-5 dark:border-stone-800 dark:bg-[#1E1717]">
          <div>
            <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              28-Day Study Consistency
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Daily flashcard reviews and practice quiz completions
            </p>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {heatmapDays.map((d) => {
                const total = d.reviews + d.quizzes * 5;
                let cellClass = 'bg-amber-50 dark:bg-stone-800/70';
                if (total >= 20) cellClass = 'bg-red-600 dark:bg-red-500';
                else if (total >= 12) cellClass = 'bg-amber-400 dark:bg-amber-500';
                else if (total >= 1) cellClass = 'bg-amber-200 dark:bg-amber-900/70';

                return (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.reviews} reviews, ${d.quizzes} quizzes`}
                    className={`aspect-square rounded-md ${cellClass} flex items-center justify-center font-mono text-[10px] tabular-nums ${
                      total >= 20
                        ? 'text-white'
                        : total >= 12
                        ? 'text-stone-950 font-semibold'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {d.reviews > 0 ? d.reviews : ''}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-amber-100 pt-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
            <span>Less</span>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-amber-50 dark:bg-stone-800/70" />
              <span className="h-3 w-3 rounded-xs bg-amber-200 dark:bg-amber-900/70" />
              <span className="h-3 w-3 rounded-xs bg-amber-400 dark:bg-amber-500" />
              <span className="h-3 w-3 rounded-xs bg-red-600 dark:bg-red-500" />
            </div>
            <span>More (20+ reviews)</span>
          </div>
        </div>
      </div>

      {/* Card Memory Ledger Table */}
      <div className="rounded-xl border border-amber-200/80 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1717]">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-amber-100 dark:border-stone-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
              Card Memory Ledger
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Inspect SM-2 ease factors, interval growth, and lapse counts per card
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter cards..."
                className="rounded-lg border border-amber-200 bg-amber-50/40 py-1.5 pl-8 pr-3 text-xs text-stone-900 focus:border-red-500 focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-amber-100/70 p-1 dark:bg-stone-900">
              {(['All', 'New', 'Learning', 'Young', 'Mature'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tierFilter === tier
                      ? 'bg-white text-red-700 shadow-xs dark:bg-stone-800 dark:text-amber-300'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-amber-200/70 text-xs font-medium text-stone-500 dark:border-stone-800 dark:text-stone-400">
                <th className="pb-2.5 pr-4">Card Prompt & Subject</th>
                <th className="pb-2.5 pr-4">Maturity</th>
                <th className="pb-2.5 pr-4 text-right">
                  <button type="button" onClick={() => handleSort('easeFactor')} className="hover:text-stone-900 dark:hover:text-stone-100">
                    Ease {sortBy === 'easeFactor' ? (sortAsc ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="pb-2.5 pr-4 text-right">
                  <button type="button" onClick={() => handleSort('intervalDays')} className="hover:text-stone-900 dark:hover:text-stone-100">
                    Interval {sortBy === 'intervalDays' ? (sortAsc ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="pb-2.5 pr-4 text-right">
                  <button type="button" onClick={() => handleSort('lapses')} className="hover:text-stone-900 dark:hover:text-stone-100">
                    Lapses {sortBy === 'lapses' ? (sortAsc ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="pb-2.5 pr-4 text-right">
                  <button type="button" onClick={() => handleSort('dueAt')} className="hover:text-stone-900 dark:hover:text-stone-100">
                    Schedule {sortBy === 'dueAt' ? (sortAsc ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="pb-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100/70 dark:divide-stone-800">
              {ledgerCards.map((card) => {
                const tier = getMaturityTier(card);
                const cat = categoryMap.get(card.categoryId);
                const due = isCardDue(card, nowMs);

                return (
                  <tr key={card.id} className="hover:bg-amber-50/40 dark:hover:bg-stone-800/40">
                    <td className="py-3 pr-4 max-w-sm">
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {cat?.name ?? 'General'} · {card.deckName}
                      </div>
                      <div className="font-medium text-stone-900 truncate dark:text-stone-100">
                        {card.front}
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          tier === 'Mature'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : tier === 'Young'
                            ? 'text-red-700 dark:text-red-400'
                            : tier === 'Learning'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        {tier === 'Mature' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : tier === 'Learning' ? (
                          <RefreshCw className="h-3.5 w-3.5" />
                        ) : tier === 'New' ? (
                          <Sparkles className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {tier}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-stone-700 dark:text-stone-300">
                      {card.easeFactor.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-stone-700 dark:text-stone-300">
                      {card.intervalDays > 0 ? formatIntervalLabel(card.intervalDays) : '—'}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-stone-700 dark:text-stone-300">
                      {card.lapses}
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                        due ? 'font-semibold text-red-600 dark:text-amber-400' : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {formatRelativeDue(card.dueAt, nowMs)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onResetCard(card.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-500 hover:bg-amber-50 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Algorithm Parameters & Backup Tools */}
      <div className="rounded-xl border border-amber-200/80 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1717]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              SM-2 Scheduler Parameters
            </h2>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-medium text-stone-700 dark:text-stone-300 mb-1 tabular-nums">
                  <span>Daily Review Goal</span>
                  <span className="font-mono">{settings.dailyReviewGoal} cards / day</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={settings.dailyReviewGoal}
                  onChange={(e) => onUpdateSettings({ dailyReviewGoal: Number(e.target.value) })}
                  className="w-full accent-red-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-stone-700 dark:text-stone-300 mb-1 tabular-nums">
                  <span>Starting Ease Factor</span>
                  <span className="font-mono">{settings.startingEase.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={1.8}
                  max={2.8}
                  step={0.05}
                  value={settings.startingEase}
                  onChange={(e) => onUpdateSettings({ startingEase: Number(e.target.value) })}
                  className="w-full accent-red-600"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              Library Backup & Reset
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              All flashcards, quiz histories, and spaced repetition schedules persist locally in your browser.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-amber-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-amber-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              {!confirmResetAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Restore Default Library
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      setConfirmResetAll(false);
                    }}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="text-xs font-medium text-stone-500 hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {importMessage && (
              <p
                className={`text-xs font-medium ${
                  importMessage.ok
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {importMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
