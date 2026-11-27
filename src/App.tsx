/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CategoryRail } from './components/CategoryRail';
import { FlashcardsView } from './components/FlashcardsView';
import { OverviewView } from './components/OverviewView';
import { QuizzesView } from './components/QuizzesView';
import { SrsTrackerView } from './components/SrsTrackerView';
import { TopNav } from './components/TopNav';
import { useStudyStore } from './hooks/useStudyStore';
import { HubTab } from './types/study';
import { isCardDue } from './utils/sm2';

export default function App() {
  const {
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
  } = useStudyStore();

  const [activeTab, setActiveTab] = useState<HubTab>('overview');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  const nowMs = Date.now();
  const scopedDueCount = state.flashcards.filter((c) => {
    if (selectedCategoryId !== 'all' && c.categoryId !== selectedCategoryId) return false;
    return isCardDue(c, nowMs);
  }).length;

  const handleStartQuickReview = () => {
    setActiveTab('flashcards');
  };

  const handleStartStudyCategory = (categoryId: string, mode: 'flashcards' | 'quizzes') => {
    setSelectedCategoryId(categoryId);
    setActiveTab(mode);
  };

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-stone-900 dark:bg-[#141010] dark:text-stone-100">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        dueCount={scopedDueCount}
        onStartQuickReview={handleStartQuickReview}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
          <CategoryRail
            categories={state.categories}
            flashcards={state.flashcards}
            questions={state.questions}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            onAddCategory={addCategory}
            theme={state.settings.theme}
            onToggleTheme={toggleTheme}
          />

          <div className="min-w-0 flex-1">
            {activeTab === 'overview' && (
              <OverviewView
                categories={state.categories}
                flashcards={state.flashcards}
                questions={state.questions}
                quizAttempts={state.quizAttempts}
                dailyActivity={state.dailyActivity}
                settings={state.settings}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
                onNavigateTab={setActiveTab}
                onStartStudyCategory={handleStartStudyCategory}
              />
            )}

            {activeTab === 'flashcards' && (
              <FlashcardsView
                categories={state.categories}
                flashcards={state.flashcards}
                selectedCategoryId={selectedCategoryId}
                settings={state.settings}
                onReviewCard={reviewFlashcard}
                onAddCard={addFlashcard}
                onUpdateCard={updateFlashcard}
                onDeleteCard={deleteFlashcard}
              />
            )}

            {activeTab === 'quizzes' && (
              <QuizzesView
                categories={state.categories}
                questions={state.questions}
                quizAttempts={state.quizAttempts}
                selectedCategoryId={selectedCategoryId}
                onAddQuestion={addQuizQuestion}
                onRecordAttempt={recordQuizAttempt}
                onConvertMissedToFlashcards={convertQuestionsToFlashcards}
              />
            )}

            {activeTab === 'srs' && (
              <SrsTrackerView
                state={state}
                categories={state.categories}
                flashcards={state.flashcards}
                dailyActivity={state.dailyActivity}
                settings={state.settings}
                selectedCategoryId={selectedCategoryId}
                onResetCard={resetCardProgress}
                onUpdateSettings={updateSettings}
                onImportJson={importStateJson}
                onResetDemoData={resetToSeed}
                onStudyCardNow={(catId) => {
                  setSelectedCategoryId(catId);
                  setActiveTab('flashcards');
                }}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
