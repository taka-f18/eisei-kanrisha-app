import {
  getMockSubjectTargetCount,
  getSubjectsForExamType,
  PASS_CRITERIA,
  type MockExamPresetId,
} from '../constants/examMeta';
import type {
  ExamType,
  MockExamResult,
  Question,
  QuestionRecord,
  SubjectId,
  SubjectMockResult,
} from '../types/exam';

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeStreakDays(studyDates: string[]): number {
  if (studyDates.length === 0) return 0;
  const dateSet = new Set(studyDates);
  const today = new Date();
  const todayStr = getLocalDateString(today);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = getLocalDateString(yesterday);

  // 今日または昨日学習していれば連続記録が継続中
  let cursor: Date;
  if (dateSet.has(todayStr)) {
    cursor = new Date(today);
  } else if (dateSet.has(yesterdayStr)) {
    cursor = new Date(yesterday);
  } else {
    return 0;
  }

  let streak = 0;
  while (dateSet.has(getLocalDateString(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface SubjectStats {
  subject: SubjectId;
  totalQuestions: number;
  attemptedQuestions: number;
  progressRate: number;
  totalAttempts: number;
  totalCorrect: number;
  accuracyRate: number | null;
  weakCount: number;
  bookmarkedCount: number;
}

export function computeDashboardStats(
  questions: Question[],
  history: Record<string, QuestionRecord>,
  examType: ExamType,
  studyDates: string[],
): {
  subjectStats: SubjectStats[];
  totalQuestions: number;
  totalAttemptedQuestions: number;
  totalAttempts: number;
  totalCorrect: number;
  overallAccuracyRate: number | null;
  overallProgressRate: number;
  weakestSubject: SubjectStats | null;
  weakQuestionCount: number;
  bookmarkedCount: number;
  streakDays: number;
  studiedToday: boolean;
} {
  const activeSubjects = getSubjectsForExamType(examType);

  const subjectStats: SubjectStats[] = activeSubjects.map((subject) => {
    const subjectQuestions = questions.filter((q) => q.subject === subject);
    let attemptedQuestions = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;
    let weakCount = 0;
    let bookmarkedCount = 0;

    for (const q of subjectQuestions) {
      const rec = history[q.id];
      if (!rec) continue;
      if (rec.attempts > 0) {
        attemptedQuestions++;
        totalAttempts += rec.attempts;
        totalCorrect += rec.correctCount;
        if (!rec.lastAttemptCorrect) {
          weakCount++;
        }
      }
      if (rec.bookmarked) {
        bookmarkedCount++;
      }
    }

    const totalQuestions = subjectQuestions.length;
    const progressRate =
      totalQuestions > 0
        ? Math.round((attemptedQuestions / totalQuestions) * 100)
        : 0;
    const accuracyRate =
      totalAttempts > 0
        ? Math.round((totalCorrect / totalAttempts) * 100)
        : null;

    return {
      subject,
      totalQuestions,
      attemptedQuestions,
      progressRate,
      totalAttempts,
      totalCorrect,
      accuracyRate,
      weakCount,
      bookmarkedCount,
    };
  });

  const totalQuestions = subjectStats.reduce((sum, s) => sum + s.totalQuestions, 0);
  const totalAttemptedQuestions = subjectStats.reduce(
    (sum, s) => sum + s.attemptedQuestions,
    0,
  );
  const totalAttempts = subjectStats.reduce((sum, s) => sum + s.totalAttempts, 0);
  const totalCorrect = subjectStats.reduce((sum, s) => sum + s.totalCorrect, 0);

  const overallProgressRate =
    totalQuestions > 0
      ? Math.round((totalAttemptedQuestions / totalQuestions) * 100)
      : 0;
  const overallAccuracyRate =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

  // 弱点科目：1問以上回答した科目のうち、正答率が最も低い科目（60%未満または相対的に最低）
  const attemptedSubjects = subjectStats.filter((s) => s.accuracyRate !== null);
  let weakestSubject: SubjectStats | null = null;
  if (attemptedSubjects.length > 0) {
    weakestSubject = [...attemptedSubjects].sort((a, b) => {
      const rateDiff = (a.accuracyRate ?? 100) - (b.accuracyRate ?? 100);
      if (rateDiff !== 0) return rateDiff;
      return b.weakCount - a.weakCount;
    })[0];
  }

  let weakQuestionCount = 0;
  let bookmarkedCount = 0;
  for (const q of questions) {
    const rec = history[q.id];
    if (!rec) continue;
    const isWrong = rec.attempts > 0 && !rec.lastAttemptCorrect;
    if (rec.bookmarked) bookmarkedCount++;
    if (isWrong || rec.bookmarked) weakQuestionCount++;
  }

  const todayStr = getLocalDateString();
  return {
    subjectStats,
    totalQuestions,
    totalAttemptedQuestions,
    totalAttempts,
    totalCorrect,
    overallAccuracyRate,
    overallProgressRate,
    weakestSubject,
    weakQuestionCount,
    bookmarkedCount,
    streakDays: computeStreakDays(studyDates),
    studiedToday: studyDates.includes(todayStr),
  };
}

export function getWeakQuestions(
  questions: Question[],
  history: Record<string, QuestionRecord>,
  filter: 'all' | 'wrong' | 'bookmarked' = 'all',
): Question[] {
  return questions.filter((q) => {
    const rec = history[q.id];
    if (!rec) return false;
    const isWrong = rec.attempts > 0 && !rec.lastAttemptCorrect;
    const isBookmarked = rec.bookmarked;
    if (filter === 'wrong') return isWrong;
    if (filter === 'bookmarked') return isBookmarked;
    return isWrong || isBookmarked;
  });
}

export interface SubjectShortage {
  subject: SubjectId;
  required: number;
  available: number;
}

export interface MockExamSelection {
  questions: Question[];
  countsBySubject: Record<SubjectId, { required: number; actual: number; available: number }>;
  shortages: SubjectShortage[];
  totalRequired: number;
}

function shuffleItems<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectMockExamQuestions(
  questions: Question[],
  examType: ExamType,
  preset: MockExamPresetId = 'official',
): MockExamSelection {
  const activeSubjects = getSubjectsForExamType(examType);
  const selected: Question[] = [];
  const shortages: SubjectShortage[] = [];
  const countsBySubject = {} as Record<
    SubjectId,
    { required: number; actual: number; available: number }
  >;

  let totalRequired = 0;

  for (const subject of activeSubjects) {
    const required = getMockSubjectTargetCount(examType, subject, preset);
    const pool = questions.filter((q) => q.subject === subject);
    const picked = shuffleItems(pool).slice(0, required);

    selected.push(...picked);
    countsBySubject[subject] = {
      required,
      actual: picked.length,
      available: pool.length,
    };
    totalRequired += required;

    if (pool.length < required) {
      shortages.push({
        subject,
        required,
        available: pool.length,
      });
    }
  }

  return {
    questions: selected,
    countsBySubject,
    shortages,
    totalRequired,
  };
}

export function evaluateMockExam(
  questions: Question[],
  answers: Record<string, number | undefined>,
  examType: ExamType,
  durationSeconds: number,
): MockExamResult {
  const activeSubjects = getSubjectsForExamType(examType);
  const subjectResults: SubjectMockResult[] = [];

  let totalQuestions = 0;
  let totalCorrect = 0;

  for (const subject of activeSubjects) {
    const subjectQuestions = questions.filter((q) => q.subject === subject);
    if (subjectQuestions.length === 0) continue;

    let correct = 0;
    for (const q of subjectQuestions) {
      if (answers[q.id] === q.correctIndex) {
        correct++;
      }
    }

    const total = subjectQuestions.length;
    const rate = Math.round((correct / total) * 1000) / 10;
    const passed = correct * 100 >= total * PASS_CRITERIA.subjectMinRate;

    subjectResults.push({
      subject,
      total,
      correct,
      rate,
      passed,
    });

    totalQuestions += total;
    totalCorrect += correct;
  }

  const overallRate =
    totalQuestions > 0
      ? Math.round((totalCorrect / totalQuestions) * 1000) / 10
      : 0;

  const overallPassed =
    totalQuestions > 0 &&
    totalCorrect * 100 >= totalQuestions * PASS_CRITERIA.overallMinRate;
  const allSubjectsPassed =
    subjectResults.length > 0 && subjectResults.every((s) => s.passed);
  const passed = overallPassed && allSubjectsPassed;

  return {
    id: `mock_${Date.now()}`,
    examType,
    date: new Date().toISOString(),
    durationSeconds,
    totalQuestions,
    correctCount: totalCorrect,
    overallRate,
    passed,
    subjectResults,
  };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
