import { Plus, Sun, Moon } from 'lucide-react';
import { useState } from 'react';
import { Flashcard, QuizQuestion, StudyCategory } from '../types/study';
import { isCardDue } from '../utils/sm2';

interface CategoryRailProps {
  categories: StudyCategory[];
  flashcards: Flashcard[];
  questions: QuizQuestion[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  onAddCategory: (name: string, code: string, description: string) => StudyCategory;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function CategoryRail({
  categories,
  flashcards,
  questions,
  selectedCategoryId,
  onSelectCategory,
  onAddCategory,
  theme,
  onToggleTheme,
}: CategoryRailProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');

  const nowMs = Date.now();
  const totalDue = flashcards.filter((c) => isCardDue(c, nowMs)).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = onAddCategory(name, code, description);
    onSelectCategory(created.id);
    setName('');
    setCode('');
    setDescription('');
    setIsAdding(false);
  };

  return (
    <aside className="w-full lg:w-64 lg:shrink-0">
      {/* Mobile / Tablet horizontal category bar */}
      <div className="flex lg:hidden items-center justify-between gap-3 overflow-x-auto pb-3 border-b border-amber-200/80 dark:border-stone-800">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              selectedCategoryId === 'all'
                ? 'bg-red-600 text-white'
                : 'bg-white text-stone-700 border border-amber-200 hover:text-stone-950 dark:bg-[#1E1717] dark:border-stone-800 dark:text-stone-300'
            }`}
          >
            All Subjects ({flashcards.length})
          </button>
          {categories.map((cat) => {
            const count = flashcards.filter((f) => f.categoryId === cat.id).length;
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                  active
                    ? 'bg-red-600 text-white'
                    : 'bg-white text-stone-700 border border-amber-200 hover:text-stone-950 dark:bg-[#1E1717] dark:border-stone-800 dark:text-stone-300'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="rounded-lg border border-amber-200 bg-white p-2 text-stone-600 hover:text-stone-950 shrink-0 dark:border-stone-800 dark:bg-[#1E1717] dark:text-stone-300"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      {/* Desktop vertical category rail */}
      <div className="hidden lg:flex flex-col gap-5 sticky top-24">
        <div className="rounded-xl border border-amber-200/80 bg-white p-4 dark:border-stone-800 dark:bg-[#1E1717]">
          <div className="flex items-center justify-between pb-3 border-b border-amber-100 dark:border-stone-800">
            <h2 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
              Subject Categories
            </h2>
            <button
              type="button"
              onClick={() => setIsAdding((v) => !v)}
              aria-label="Add subject category"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-amber-50 transition-colors whitespace-nowrap shrink-0 dark:text-amber-400 dark:hover:bg-red-950/50"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          {isAdding && (
            <form onSubmit={handleCreate} className="mt-3 space-y-2.5 pb-3 border-b border-amber-100 dark:border-stone-800">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Subject name (e.g. Biology)"
                required
                className="w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-red-500 focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Code (e.g. BIO-101)"
                className="w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 font-mono text-xs text-stone-900 placeholder:text-stone-400 focus:border-red-500 focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short focus summary"
                className="w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-red-500 focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                selectedCategoryId === 'all'
                  ? 'bg-amber-100/90 font-semibold text-red-900 dark:bg-red-950/60 dark:text-amber-300'
                  : 'text-stone-700 hover:bg-amber-50/60 dark:text-stone-300 dark:hover:bg-stone-800/60'
              }`}
            >
              <span className="truncate">All Subjects</span>
              <span className="font-mono text-xs tabular-nums text-red-700 dark:text-amber-400">
                {totalDue > 0 ? `${totalDue} due` : `${flashcards.length}`}
              </span>
            </button>

            {categories.map((cat) => {
              const catCards = flashcards.filter((f) => f.categoryId === cat.id);
              const catDue = catCards.filter((c) => isCardDue(c, nowMs)).length;
              const catQuestions = questions.filter((q) => q.categoryId === cat.id).length;
              const active = selectedCategoryId === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left transition-colors ${
                    active
                      ? 'bg-amber-100/90 text-red-900 dark:bg-red-950/60 dark:text-amber-300'
                      : 'text-stone-700 hover:bg-amber-50/60 dark:text-stone-300 dark:hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${active ? 'font-semibold' : 'font-medium'}`}>
                      {cat.name}
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums shrink-0 ${
                        catDue > 0
                          ? 'font-medium text-red-600 dark:text-amber-400'
                          : 'text-stone-400 dark:text-stone-500'
                      }`}
                    >
                      {catDue > 0 ? `${catDue} due` : '0 due'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    <span className="font-mono">{cat.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{catCards.length} cards</span>
                    <span aria-hidden="true">·</span>
                    <span>{catQuestions} Qs</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace appearance toggle in sidebar */}
        <div className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-white px-4 py-3 dark:border-stone-800 dark:bg-[#1E1717]">
          <span className="text-xs font-medium text-stone-600 dark:text-stone-400">
            Workspace Theme
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                Light
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-red-600" />
                Dark
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
