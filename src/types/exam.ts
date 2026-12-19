export type ExamType = 'type1' | 'type2';

export type SubjectId =
  | 'law_hazardous'
  | 'law_general'
  | 'hygiene_hazardous'
  | 'hygiene_general'
  | 'physiology';

export type StudyMode = 'dashboard' | 'study-guide' | 'subject' | 'weakness' | 'mock' | 'data';

export type CustomQuestionsMode = 'append' | 'replace';

export interface Question {
  id: string;
  subject: SubjectId;
  isHazardous: boolean;
  question: string;
  choices: [string, string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3 | 4;
  explanation: string;
  reference: string;
  tags?: string[];
  source?: 'builtin' | 'custom';
}

export interface QuestionRecord {
  attempts: number;
  correctCount: number;
  lastAttemptCorrect: boolean;
  lastAttemptAt: string;
  bookmarked: boolean;
}

export interface SubjectMockResult {
  subject: SubjectId;
  total: number;
  correct: number;
  rate: number;
  passed: boolean;
}

export interface MockExamResult {
  id: string;
  examType: ExamType;
  date: string;
  durationSeconds: number;
  totalQuestions: number;
  correctCount: number;
  overallRate: number;
  passed: boolean;
  subjectResults: SubjectMockResult[];
}

export interface UserSettings {
  examType: ExamType;
  shuffleQuestions: boolean;
  mockExamMinutes: number;
}

export interface PersistedAppState {
  version: 1;
  settings: UserSettings;
  history: Record<string, QuestionRecord>;
  studyDates: string[];
  mockResults: MockExamResult[];
  completedStudyGuideIds: string[];
  customQuestions: Question[];
  customQuestionsMode: CustomQuestionsMode;
}

export type LearningHistoryData = Pick<
  PersistedAppState,
  'settings' | 'history' | 'studyDates' | 'mockResults'
> & Partial<Pick<PersistedAppState, 'completedStudyGuideIds'>>;

export interface LearningBackupPayload extends Required<LearningHistoryData> {
  app: 'eisei-kanrisha-prep';
  dataType: 'learning-history';
  version: 1;
  exportedAt: string;
}
