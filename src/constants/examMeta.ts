import type { ExamType, Question, SubjectId } from '../types/exam';

export interface SubjectMeta {
  id: SubjectId;
  label: string;
  shortLabel: string;
  isHazardous: boolean;
  description: string;
  officialExamCountType1: number;
  officialExamCountType2: number;
}

export const SUBJECT_ORDER: SubjectId[] = [
  'law_hazardous',
  'law_general',
  'hygiene_hazardous',
  'hygiene_general',
  'physiology',
];

export const SUBJECT_META: Record<SubjectId, SubjectMeta> = {
  law_hazardous: {
    id: 'law_hazardous',
    label: '関係法令（有害業務に係るもの）',
    shortLabel: '関係法令［有害］',
    isHazardous: true,
    description: '作業主任者、特殊健康診断、局所排気装置、保護具、有機溶剤則・特化則など',
    officialExamCountType1: 10,
    officialExamCountType2: 0,
  },
  law_general: {
    id: 'law_general',
    label: '関係法令（有害業務以外のもの）',
    shortLabel: '関係法令［有害以外］',
    isHazardous: false,
    description: '衛生管理者選任、衛生委員会、一般健康診断、労働基準法、安全衛生管理体制など',
    officialExamCountType1: 7,
    officialExamCountType2: 10,
  },
  hygiene_hazardous: {
    id: 'hygiene_hazardous',
    label: '労働衛生（有害業務に係るもの）',
    shortLabel: '労働衛生［有害］',
    isHazardous: true,
    description: '有害物質の健康障害、作業環境測定、換気装置、化学物質管理、職業性疾病など',
    officialExamCountType1: 10,
    officialExamCountType2: 0,
  },
  hygiene_general: {
    id: 'hygiene_general',
    label: '労働衛生（有害業務以外のもの）',
    shortLabel: '労働衛生［有害以外］',
    isHazardous: false,
    description: '温熱条件・採光・換気、作業環境管理、健康管理、食中毒、救急処置など',
    officialExamCountType1: 7,
    officialExamCountType2: 10,
  },
  physiology: {
    id: 'physiology',
    label: '労働生理',
    shortLabel: '労働生理',
    isHazardous: false,
    description: '循環器・呼吸器・消化器・神経系・感覚器・血液・代謝・睡眠と疲労など',
    officialExamCountType1: 10,
    officialExamCountType2: 10,
  },
};

export const EXAM_TYPE_META: Record<
  ExamType,
  {
    id: ExamType;
    label: string;
    shortLabel: string;
    description: string;
    subjectCount: number;
    officialDurationMinutes: number;
  }
> = {
  type1: {
    id: 'type1',
    label: '第一種衛生管理者',
    shortLabel: '第一種',
    description: '全業種対応（有害業務を含む全5科目）',
    subjectCount: 5,
    officialDurationMinutes: 180,
  },
  type2: {
    id: 'type2',
    label: '第二種衛生管理者',
    shortLabel: '第二種',
    description: '有害業務以外の業種（有害業務を除外した3科目）',
    subjectCount: 3,
    officialDurationMinutes: 180,
  },
};

export const PASS_CRITERIA = {
  subjectMinRate: 40,
  overallMinRate: 60,
} as const;

export type MockExamPresetId = 'official' | 'half' | 'speed';

export interface MockExamPresetMeta {
  id: MockExamPresetId;
  label: string;
  badge: string;
  description: string;
  durationMinutes: number;
}

export const MOCK_EXAM_PRESETS: Record<MockExamPresetId, MockExamPresetMeta> = {
  official: {
    id: 'official',
    label: '本番形式',
    badge: '180分・規定問数',
    description: '安全衛生技術試験協会の本試験と同じ出題数・制限時間で実施します。',
    durationMinutes: 180,
  },
  half: {
    id: 'half',
    label: 'ハーフ模試',
    badge: '60分・半数出題',
    description: '本試験の約半分の問題数（各科目4〜5問）で実力を測る時短模試です。',
    durationMinutes: 60,
  },
  speed: {
    id: 'speed',
    label: 'スピード模試',
    badge: '30分・各科目3問',
    description: 'スキマ時間で全科目の合格ラインを確認できる短時間テストです。',
    durationMinutes: 30,
  },
};

export function getOfficialSubjectCount(
  examType: ExamType,
  subject: SubjectId,
): number {
  return examType === 'type1'
    ? SUBJECT_META[subject].officialExamCountType1
    : SUBJECT_META[subject].officialExamCountType2;
}

export function getMockSubjectTargetCount(
  examType: ExamType,
  subject: SubjectId,
  preset: MockExamPresetId,
): number {
  const official = getOfficialSubjectCount(examType, subject);
  if (official === 0) return 0;
  if (preset === 'official') return official;
  if (preset === 'half') return Math.round(official * 0.5);
  return Math.min(official, 3);
}

export function isHazardousSubject(subject: SubjectId): boolean {
  return SUBJECT_META[subject].isHazardous;
}

export function getSubjectsForExamType(examType: ExamType): SubjectId[] {
  if (examType === 'type2') {
    return SUBJECT_ORDER.filter((id) => !SUBJECT_META[id].isHazardous);
  }
  return [...SUBJECT_ORDER];
}

export function filterQuestionsForExamType(
  questions: Question[],
  examType: ExamType,
): Question[] {
  if (examType === 'type2') {
    return questions.filter(
      (q) => !q.isHazardous && !SUBJECT_META[q.subject].isHazardous,
    );
  }
  return questions;
}
