export type HubTab = 'overview' | 'flashcards' | 'quizzes' | 'srs';

export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export type ReviewRating = 1 | 2 | 3 | 4; // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy

export interface StudyCategory {
  id: string;
  name: string;
  code: string;
  description: string;
  createdAt: number;
}

export interface Flashcard {
  id: string;
  categoryId: string;
  deckName: string;
  front: string;
  back: string;
  hint?: string;
  formulaOrCode?: string;
  state: CardState;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt?: number;
  createdAt: number;
}

export type QuestionFormat = 'mcq' | 'recall';

export type QuestionDifficulty = 'Foundational' | 'Intermediate' | 'Advanced';

export interface QuizQuestion {
  id: string;
  categoryId: string;
  format: QuestionFormat;
  difficulty: QuestionDifficulty;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  acceptedAnswers?: string[];
  explanation: string;
  createdAt: number;
}

export interface QuizAnswerRecord {
  questionId: string;
  isCorrect: boolean;
  selectedIndex?: number;
  textResponse?: string;
}

export interface QuizAttempt {
  id: string;
  completedAt: number;
  categoryIds: string[];
  mode: 'study' | 'exam';
  totalQuestions: number;
  correctCount: number;
  durationSec: number;
  missedQuestionIds: string[];
  answers: QuizAnswerRecord[];
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviews: number;
  quizzes: number;
  correctReviews: number;
}

export interface StudySettings {
  dailyReviewGoal: number;
  newCardsPerDay: number;
  startingEase: number;
  theme: 'light' | 'dark';
}

export interface StudyStoreState {
  categories: StudyCategory[];
  flashcards: Flashcard[];
  questions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  dailyActivity: DailyActivity[];
  settings: StudySettings;
}
