import { HubTab } from '../types/study';

interface TopNavProps {
  activeTab: HubTab;
  onSelectTab: (tab: HubTab) => void;
  dueCount: number;
  onStartQuickReview: () => void;
}

const NAV_ITEMS: { id: HubTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'quizzes', label: 'Practice Quizzes' },
  { id: 'srs', label: 'Spaced Repetition' },
];

export function TopNav({ activeTab, onSelectTab, dueCount, onStartQuickReview }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-amber-200/80 bg-white/95 backdrop-blur-sm dark:border-stone-800 dark:bg-[#141010]/95">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="font-display text-xl font-bold tracking-tight text-red-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600 dark:text-amber-400"
        >
          StudyBuddy
        </button>

        {/* Zone 2: 4 Clean Single-Line Navigation Links */}
        <nav aria-label="Primary sections" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600 ${
                  isActive
                    ? 'text-red-700 dark:text-amber-400'
                    : 'text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-stone-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-red-600 dark:bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartQuickReview}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 whitespace-nowrap shrink-0 tabular-nums dark:bg-red-600 dark:hover:bg-red-500"
          >
            {dueCount > 0 ? `Review Due (${dueCount})` : 'Study Flashcards'}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile sections"
        className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-amber-200/70 px-4 py-1.5 dark:border-stone-800"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-amber-100 text-red-800 dark:bg-red-950/60 dark:text-amber-300'
                  : 'text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
