import { SUBJECT_META, SUBJECT_ORDER } from '../constants/examMeta';
import { STUDY_GUIDE_UNIT_IDS } from '../data/studyGuides';
import type {
  CustomQuestionsMode,
  ExamType,
  LearningBackupPayload,
  LearningHistoryData,
  MockExamResult,
  PersistedAppState,
  Question,
  QuestionRecord,
  SubjectId,
  SubjectMockResult,
  UserSettings,
} from '../types/exam';

export const STORAGE_KEY = 'eisei_kanrisha_app_state_v1';
export const CURRENT_SCHEMA_VERSION = 1 as const;

export const DEFAULT_SETTINGS: UserSettings = {
  examType: 'type1',
  shuffleQuestions: false,
  mockExamMinutes: 180,
};

export function createDefaultState(): PersistedAppState {
  return {
    version: CURRENT_SCHEMA_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    history: {},
    studyDates: [],
    mockResults: [],
    completedStudyGuideIds: [],
    customQuestions: [],
    customQuestionsMode: 'append',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidSubjectId(value: unknown): value is SubjectId {
  return typeof value === 'string' && (SUBJECT_ORDER as string[]).includes(value);
}

function isValidExamType(value: unknown): value is ExamType {
  return value === 'type1' || value === 'type2';
}

function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function sanitizeSettings(raw: unknown): { settings: UserSettings; repaired: boolean } {
  if (!isRecord(raw)) {
    return { settings: { ...DEFAULT_SETTINGS }, repaired: raw !== undefined };
  }
  let repaired = false;
  const examType = isValidExamType(raw.examType) ? raw.examType : 'type1';
  if (!isValidExamType(raw.examType)) repaired = true;

  const shuffleQuestions =
    typeof raw.shuffleQuestions === 'boolean' ? raw.shuffleQuestions : false;
  if (typeof raw.shuffleQuestions !== 'boolean') repaired = true;

  const mockExamMinutes =
    typeof raw.mockExamMinutes === 'number' &&
    Number.isFinite(raw.mockExamMinutes) &&
    raw.mockExamMinutes >= 5 &&
    raw.mockExamMinutes <= 300
      ? Math.round(raw.mockExamMinutes)
      : 180;
  if (mockExamMinutes !== raw.mockExamMinutes) repaired = true;

  return {
    settings: { examType, shuffleQuestions, mockExamMinutes },
    repaired,
  };
}

function sanitizeHistory(raw: unknown): {
  history: Record<string, QuestionRecord>;
  repaired: boolean;
} {
  if (!isRecord(raw)) {
    return { history: {}, repaired: raw !== undefined };
  }
  const history: Record<string, QuestionRecord> = {};
  let repaired = false;

  for (const [id, entry] of Object.entries(raw)) {
    if (!id || !isRecord(entry)) {
      repaired = true;
      continue;
    }
    const attempts =
      typeof entry.attempts === 'number' &&
      Number.isInteger(entry.attempts) &&
      entry.attempts >= 0
        ? entry.attempts
        : null;
    const correctCount =
      typeof entry.correctCount === 'number' &&
      Number.isInteger(entry.correctCount) &&
      entry.correctCount >= 0
        ? entry.correctCount
        : null;
    const lastAttemptCorrect =
      typeof entry.lastAttemptCorrect === 'boolean' ? entry.lastAttemptCorrect : false;
    const lastAttemptAt =
      typeof entry.lastAttemptAt === 'string' && !Number.isNaN(Date.parse(entry.lastAttemptAt))
        ? entry.lastAttemptAt
        : new Date().toISOString();
    const bookmarked = typeof entry.bookmarked === 'boolean' ? entry.bookmarked : false;

    if (attempts === null || correctCount === null || correctCount > attempts) {
      repaired = true;
      continue;
    }

    history[id] = {
      attempts,
      correctCount,
      lastAttemptCorrect,
      lastAttemptAt,
      bookmarked,
    };
  }

  return { history, repaired };
}

function sanitizeStudyDates(raw: unknown): { studyDates: string[]; repaired: boolean } {
  if (!Array.isArray(raw)) {
    return { studyDates: [], repaired: raw !== undefined };
  }
  let repaired = false;
  const unique = new Set<string>();
  for (const item of raw) {
    if (isValidDateString(item)) {
      unique.add(item);
    } else {
      repaired = true;
    }
  }
  return { studyDates: Array.from(unique).sort(), repaired };
}

function sanitizeCompletedStudyGuideIds(raw: unknown): {
  completedStudyGuideIds: string[];
  repaired: boolean;
} {
  if (!Array.isArray(raw)) {
    return { completedStudyGuideIds: [], repaired: raw !== undefined };
  }
  const validIds = new Set<string>();
  for (const id of raw) {
    if (typeof id === 'string' && STUDY_GUIDE_UNIT_IDS.has(id)) {
      validIds.add(id);
    }
  }
  return { completedStudyGuideIds: [...validIds], repaired: validIds.size !== raw.length };
}

function sanitizeSubjectMockResult(raw: unknown): SubjectMockResult | null {
  if (!isRecord(raw)) return null;
  if (!isValidSubjectId(raw.subject)) return null;
  if (
    typeof raw.total !== 'number' ||
    !Number.isInteger(raw.total) ||
    raw.total < 0 ||
    typeof raw.correct !== 'number' ||
    !Number.isInteger(raw.correct) ||
    raw.correct < 0 ||
    raw.correct > raw.total ||
    typeof raw.rate !== 'number' ||
    !Number.isFinite(raw.rate) ||
    typeof raw.passed !== 'boolean'
  ) {
    return null;
  }
  return {
    subject: raw.subject,
    total: raw.total,
    correct: raw.correct,
    rate: raw.rate,
    passed: raw.passed,
  };
}

function sanitizeMockResults(raw: unknown): {
  mockResults: MockExamResult[];
  repaired: boolean;
} {
  if (!Array.isArray(raw)) {
    return { mockResults: [], repaired: raw !== undefined };
  }
  const results: MockExamResult[] = [];
  let repaired = false;

  for (const item of raw) {
    if (!isRecord(item)) {
      repaired = true;
      continue;
    }
    if (
      typeof item.id !== 'string' ||
      !item.id ||
      !isValidExamType(item.examType) ||
      typeof item.date !== 'string' ||
      Number.isNaN(Date.parse(item.date)) ||
      typeof item.durationSeconds !== 'number' ||
      !Number.isFinite(item.durationSeconds) ||
      item.durationSeconds < 0 ||
      typeof item.totalQuestions !== 'number' ||
      !Number.isInteger(item.totalQuestions) ||
      item.totalQuestions <= 0 ||
      typeof item.correctCount !== 'number' ||
      !Number.isInteger(item.correctCount) ||
      item.correctCount < 0 ||
      item.correctCount > item.totalQuestions ||
      typeof item.overallRate !== 'number' ||
      !Number.isFinite(item.overallRate) ||
      typeof item.passed !== 'boolean' ||
      !Array.isArray(item.subjectResults)
    ) {
      repaired = true;
      continue;
    }

    const subjectResults: SubjectMockResult[] = [];
    let subjectBroken = false;
    for (const sr of item.subjectResults) {
      const validSr = sanitizeSubjectMockResult(sr);
      if (validSr) {
        subjectResults.push(validSr);
      } else {
        subjectBroken = true;
      }
    }
    if (subjectBroken) repaired = true;

    results.push({
      id: item.id,
      examType: item.examType,
      date: item.date,
      durationSeconds: item.durationSeconds,
      totalQuestions: item.totalQuestions,
      correctCount: item.correctCount,
      overallRate: item.overallRate,
      passed: item.passed,
      subjectResults,
    });
  }

  return { mockResults: results.slice(0, 50), repaired };
}

export function validateQuestionEntry(
  raw: unknown,
  source: 'builtin' | 'custom' = 'custom',
): { question: Question | null; error?: string } {
  if (!isRecord(raw)) {
    return { question: null, error: '問題オブジェクトが不正です。' };
  }
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id) {
    return { question: null, error: '問題ID (id) が空または文字列ではありません。' };
  }
  if (!isValidSubjectId(raw.subject)) {
    return {
      question: null,
      error: `問題 "${id}" の科目 (subject) が不正です。`,
    };
  }
  const questionText = typeof raw.question === 'string' ? raw.question.trim() : '';
  if (!questionText) {
    return { question: null, error: `問題 "${id}" の問題文 (question) が空です。` };
  }
  if (!Array.isArray(raw.choices) || raw.choices.length !== 5) {
    return {
      question: null,
      error: `問題 "${id}" の選択肢 (choices) は5つの配列である必要があります。`,
    };
  }
  const trimmedChoices: string[] = [];
  for (let i = 0; i < 5; i++) {
    const c = raw.choices[i];
    if (typeof c !== 'string' || !c.trim()) {
      return {
        question: null,
        error: `問題 "${id}" の選択肢${i + 1}が空または不正です。`,
      };
    }
    trimmedChoices.push(c.trim());
  }
  const ci = raw.correctIndex;
  if (typeof ci !== 'number' || !Number.isInteger(ci) || ci < 0 || ci > 4) {
    return {
      question: null,
      error: `問題 "${id}" の正解番号 (correctIndex) は 0〜4 の整数である必要があります。`,
    };
  }
  const explanation =
    typeof raw.explanation === 'string' && raw.explanation.trim()
      ? raw.explanation.trim()
      : '解説が登録されていません。';
  const reference =
    typeof raw.reference === 'string' && raw.reference.trim()
      ? raw.reference.trim()
      : '関連条文・ポイント未設定';

  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : undefined;

  return {
    question: {
      id,
      subject: raw.subject,
      isHazardous: SUBJECT_META[raw.subject].isHazardous,
      question: questionText,
      choices: trimmedChoices as [string, string, string, string, string],
      correctIndex: ci as 0 | 1 | 2 | 3 | 4,
      explanation,
      reference,
      tags,
      source,
    },
  };
}

function sanitizeCustomQuestions(raw: unknown): {
  customQuestions: Question[];
  repaired: boolean;
} {
  if (!Array.isArray(raw)) {
    return { customQuestions: [], repaired: raw !== undefined };
  }
  const list: Question[] = [];
  const seenIds = new Set<string>();
  let repaired = false;

  for (const item of raw) {
    const { question } = validateQuestionEntry(item, 'custom');
    if (question && !seenIds.has(question.id)) {
      seenIds.add(question.id);
      list.push(question);
    } else {
      repaired = true;
    }
  }
  return { customQuestions: list, repaired };
}

export function loadAppState(): {
  state: PersistedAppState;
  warning: string | null;
} {
  let rawText: string | null = null;
  try {
    rawText = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createDefaultState(),
      warning:
        'ブラウザのストレージにアクセスできないため、初期状態で起動しました（学習データは保存されない場合があります）。',
    };
  }

  if (!rawText) {
    return { state: createDefaultState(), warning: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      state: createDefaultState(),
      warning:
        '保存されていた学習データが破損していたため、安全のため初期状態にリセットして起動しました。',
    };
  }

  if (!isRecord(parsed)) {
    return {
      state: createDefaultState(),
      warning:
        '保存データの形式が不正だったため、初期状態にリセットして起動しました。',
    };
  }

  const progressRes = sanitizeCompletedStudyGuideIds(parsed.completedStudyGuideIds);
  if (parsed.version !== CURRENT_SCHEMA_VERSION) {
    // 互換マイグレーションまたは安全なフォールバック
    const { settings } = sanitizeSettings(parsed.settings);
    const { history } = sanitizeHistory(parsed.history);
    const { studyDates } = sanitizeStudyDates(parsed.studyDates);
    const { mockResults } = sanitizeMockResults(parsed.mockResults);
    const { customQuestions } = sanitizeCustomQuestions(parsed.customQuestions);
    const mode: CustomQuestionsMode =
      parsed.customQuestionsMode === 'replace' ? 'replace' : 'append';

    return {
      state: {
        version: CURRENT_SCHEMA_VERSION,
        settings,
        history,
        studyDates,
        mockResults,
        completedStudyGuideIds: progressRes.completedStudyGuideIds,
        customQuestions,
        customQuestionsMode: mode,
      },
      warning:
        'データバージョンの差異を検出し、互換性のあるデータのみ安全に引き継ぎました。',
    };
  }

  const settingsRes = sanitizeSettings(parsed.settings);
  const historyRes = sanitizeHistory(parsed.history);
  const datesRes = sanitizeStudyDates(parsed.studyDates);
  const mockRes = sanitizeMockResults(parsed.mockResults);
  const customRes = sanitizeCustomQuestions(parsed.customQuestions);
  const customQuestionsMode: CustomQuestionsMode =
    parsed.customQuestionsMode === 'replace' ? 'replace' : 'append';
  const modeRepaired =
    parsed.customQuestionsMode !== 'append' &&
    parsed.customQuestionsMode !== 'replace';

  const anyRepaired =
    settingsRes.repaired ||
    historyRes.repaired ||
    datesRes.repaired ||
    mockRes.repaired ||
    progressRes.repaired ||
    customRes.repaired ||
    modeRepaired;

  return {
    state: {
      version: CURRENT_SCHEMA_VERSION,
      settings: settingsRes.settings,
      history: historyRes.history,
      studyDates: datesRes.studyDates,
      mockResults: mockRes.mockResults,
      completedStudyGuideIds: progressRes.completedStudyGuideIds,
      customQuestions: customRes.customQuestions,
      customQuestionsMode,
    },
    warning: anyRepaired
      ? '一部の保存データに不整合が見つかったため、破損箇所を修復して読み込みました。'
      : null,
  };
}

export function saveAppState(state: PersistedAppState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function createLearningBackup(state: PersistedAppState): LearningBackupPayload {
  return {
    app: 'eisei-kanrisha-prep',
    dataType: 'learning-history',
    version: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    history: state.history,
    studyDates: state.studyDates,
    mockResults: state.mockResults,
    completedStudyGuideIds: state.completedStudyGuideIds,
  };
}

export function parseLearningBackup(rawJson: string): {
  data: LearningHistoryData | null;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { data: null, error: 'JSONの構文が正しくありません。' };
  }

  if (!isRecord(parsed)) {
    return { data: null, error: 'バックアップファイルの構造が不正です。' };
  }

  if (parsed.app !== undefined && parsed.app !== 'eisei-kanrisha-prep') {
    return {
      data: null,
      error: 'このファイルは本アプリ用の学習履歴バックアップではありません。',
    };
  }

  if (parsed.dataType === 'questions') {
    return {
      data: null,
      error:
        '問題データ用のJSONファイルが選択されました。「問題データのインポート」から読み込んでください。',
    };
  }

  if (!isRecord(parsed.history) && !Array.isArray(parsed.mockResults)) {
    return {
      data: null,
      error: '学習履歴 (history) または模試結果 (mockResults) が見つかりません。',
    };
  }

  const { settings } = sanitizeSettings(parsed.settings);
  const { history } = sanitizeHistory(parsed.history);
  const { studyDates } = sanitizeStudyDates(parsed.studyDates);
  const { mockResults } = sanitizeMockResults(parsed.mockResults);

  const { completedStudyGuideIds } = sanitizeCompletedStudyGuideIds(parsed.completedStudyGuideIds);

  return {
    data: {
      settings,
      history,
      studyDates,
      mockResults,
      ...(parsed.completedStudyGuideIds === undefined ? {} : { completedStudyGuideIds }),
    },
  };
}

export function parseQuestionsJson(rawJson: string): {
  questions: Question[];
  error?: string;
  skippedCount: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      questions: [],
      skippedCount: 0,
      error: 'JSONの構文エラーです。カンマや括弧の閉じ忘れを確認してください。',
    };
  }

  let rawArray: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    rawArray = parsed;
  } else if (isRecord(parsed) && Array.isArray(parsed.questions)) {
    rawArray = parsed.questions;
  }

  if (!rawArray) {
    return {
      questions: [],
      skippedCount: 0,
      error:
        '配列 `[...]` または `{ "questions": [...] }` 形式のJSONファイルを指定してください。',
    };
  }

  if (rawArray.length === 0) {
    return {
      questions: [],
      skippedCount: 0,
      error: '問題データが0件です。',
    };
  }

  const validQuestions: Question[] = [];
  const seenIds = new Set<string>();
  const errors: string[] = [];
  let skippedCount = 0;

  for (const item of rawArray) {
    const res = validateQuestionEntry(item, 'custom');
    if (!res.question) {
      skippedCount++;
      if (res.error && errors.length < 3) {
        errors.push(res.error);
      }
      continue;
    }
    if (seenIds.has(res.question.id)) {
      skippedCount++;
      continue;
    }
    seenIds.add(res.question.id);
    validQuestions.push(res.question);
  }

  if (validQuestions.length === 0) {
    return {
      questions: [],
      skippedCount,
      error:
        errors.length > 0
          ? `有効な問題が見つかりませんでした（例: ${errors[0]}）`
          : '有効な問題が見つかりませんでした。',
    };
  }

  return {
    questions: validQuestions,
    skippedCount,
  };
}

export function mergeQuestionSets(
  builtinQuestions: Question[],
  customQuestions: Question[],
  mode: CustomQuestionsMode,
): Question[] {
  if (mode === 'replace' && customQuestions.length > 0) {
    return customQuestions;
  }
  if (customQuestions.length === 0) {
    return builtinQuestions;
  }
  const map = new Map<string, Question>();
  for (const q of builtinQuestions) {
    map.set(q.id, q);
  }
  // 同じIDがある場合はカスタム問題（法改正修正版など）で上書き
  for (const q of customQuestions) {
    map.set(q.id, q);
  }
  return Array.from(map.values());
}
