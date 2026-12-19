import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { EXAM_TYPE_META, SUBJECT_META } from '../constants/examMeta';
import type {
  ExamType,
  MockExamResult,
  Question,
  QuestionRecord,
  StudyMode,
  SubjectId,
} from '../types/exam';
import { computeDashboardStats, formatDuration } from '../utils/stats';

interface DashboardViewProps {
  examType: ExamType;
  onChangeExamType: (type: ExamType) => void;
  questions: Question[];
  history: Record<string, QuestionRecord>;
  studyDates: string[];
  mockResults: MockExamResult[];
  onNavigate: (mode: StudyMode) => void;
  onStartSubjectQuiz: (subject: SubjectId) => void;
}

export function DashboardView({
  examType,
  onChangeExamType,
  questions,
  history,
  studyDates,
  mockResults,
  onNavigate,
  onStartSubjectQuiz,
}: DashboardViewProps) {
  const stats = computeDashboardStats(questions, history, examType, studyDates);
  const filteredMockResults = mockResults.filter((m) => m.examType === examType);

  return (
    <div className="space-y-6">
      {/* 試験区分選択バナー */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
              <Sparkles className="h-3.5 w-3.5" />
              現在の受験区分
            </span>
            <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
              {EXAM_TYPE_META[examType].label}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {EXAM_TYPE_META[examType].description}（収録問題: {stats.totalQuestions}問）
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:w-auto">
            {(['type1', 'type2'] as const).map((type) => {
              const selected = examType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onChangeExamType(type)}
                  className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition ${
                    selected
                      ? 'border-sky-600 bg-sky-50/70 text-sky-900 ring-1 ring-sky-600'
                      : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70'
                  }`}
                >
                  <span className="text-sm font-bold">
                    {EXAM_TYPE_META[type].shortLabel}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {type === 'type1' ? '全5科目（有害含む）' : '3科目（有害除外）'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* サマリーメトリクス */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">連続学習日数</span>
            <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {stats.streakDays}
            </span>
            <span className="text-sm text-slate-500">日</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {stats.studiedToday ? '今日も学習済みです' : '1問解いて連続記録を更新'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">総解答数</span>
            <div className="rounded-lg bg-sky-50 p-1.5 text-sky-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {stats.totalAttempts}
            </span>
            <span className="text-sm text-slate-500">回</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            進捗: {stats.totalAttemptedQuestions} / {stats.totalQuestions}問 ({stats.overallProgressRate}%)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">総合正答率</span>
            <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {stats.overallAccuracyRate !== null ? stats.overallAccuracyRate : '--'}
            </span>
            <span className="text-sm text-slate-500">%</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            目標ライン: 全体60%以上
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('weakness')}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-300 hover:bg-teal-50/30"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">要復習・ブックマーク</span>
            <div className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
              <Bookmark className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {stats.weakQuestionCount}
            </span>
            <span className="text-sm text-slate-500">問</span>
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs font-medium text-teal-700">
            弱点克服モードへ <ArrowRight className="h-3.5 w-3.5" />
          </p>
        </button>
      </section>

      {/* 弱点科目のハイライト表示 */}
      {stats.weakestSubject && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-xl bg-amber-100 p-2 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-amber-950 sm:text-base">
                    現在の重点強化科目：{SUBJECT_META[stats.weakestSubject.subject].label}
                  </h2>
                  <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-xs font-semibold text-amber-900">
                    正答率 {stats.weakestSubject.accuracyRate}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-amber-900/80 sm:text-sm">
                  本試験では各科目40%以上かつ全体60%以上の得点が必要です。まずはこの科目の復習をおすすめします。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStartSubjectQuiz(stats.weakestSubject!.subject)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
            >
              この科目を演習する
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* クイックアクション */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('study-guide')}
          className="group flex min-h-[76px] items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-sky-300 hover:bg-sky-50/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <BookOpenText className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900">基礎テキスト</div>
              <div className="text-xs text-slate-500">第二種の3科目を要点から学ぶ</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('subject')}
          className="group flex min-h-[76px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-sky-300 hover:bg-sky-50/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900">科目別・一問一答</div>
              <div className="text-xs text-slate-500">解答直後に詳しい解説と条文を確認</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('weakness')}
          className="group flex min-h-[76px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-300 hover:bg-teal-50/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900">弱点克服モード</div>
              <div className="text-xs text-slate-500">不正解・ブックマーク問題を集中復習</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-600" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mock')}
          className="group flex min-h-[76px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900">模擬試験モード</div>
              <div className="text-xs text-slate-500">タイマー付き一括採点・合否判定</div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </button>
      </section>

      {/* 科目別の学習進捗と正答率 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">科目別 学習進捗・正答率</h2>
            <p className="text-xs text-slate-500">
              合格基準：各科目40%以上 かつ 全体60%以上
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {stats.subjectStats.map((item) => {
            const meta = SUBJECT_META[item.subject];
            const isWeakHighlight =
              stats.weakestSubject?.subject === item.subject &&
              (item.accuracyRate ?? 100) < 70;
            const accuracyColor =
              item.accuracyRate === null
                ? 'bg-slate-300'
                : item.accuracyRate >= 60
                  ? 'bg-emerald-500'
                  : item.accuracyRate >= 40
                    ? 'bg-amber-500'
                    : 'bg-rose-500';

            return (
              <div
                key={item.subject}
                className={`py-4 first:pt-2 last:pb-1 ${
                  isWeakHighlight ? 'rounded-xl bg-amber-50/40 px-3 -mx-3' : ''
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 sm:text-base">
                      {meta.label}
                    </span>
                    {meta.isHazardous && (
                      <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                        第一種限定
                      </span>
                    )}
                    {isWeakHighlight && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        要対策
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartSubjectQuiz(item.subject)}
                    className="inline-flex min-h-[38px] self-start items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 transition hover:border-sky-300 hover:bg-sky-50 sm:self-auto"
                  >
                    演習する ({item.totalQuestions}問)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {/* 進捗率バー */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-500">学習進捗率</span>
                      <span className="font-semibold text-slate-700">
                        {item.attemptedQuestions} / {item.totalQuestions}問 ({item.progressRate}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-sky-500 transition-all duration-300"
                        style={{ width: `${item.progressRate}%` }}
                      />
                    </div>
                  </div>

                  {/* 正答率バー */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-500">累計正答率</span>
                      <span className="font-semibold text-slate-700">
                        {item.accuracyRate !== null
                          ? `${item.accuracyRate}% (${item.totalCorrect}/${item.totalAttempts})`
                          : '未解答'}
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${accuracyColor}`}
                        style={{ width: `${item.accuracyRate ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 最近の模擬試験結果 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">最近の模擬試験履歴</h2>
          <button
            type="button"
            onClick={() => onNavigate('mock')}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            模擬試験を受ける
          </button>
        </div>

        {filteredMockResults.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
            <Award className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              {EXAM_TYPE_META[examType].shortLabel}の模擬試験履歴はまだありません
            </p>
            <p className="mt-1 text-xs text-slate-500">
              制限時間タイマー付きの本番形式で実力をチェックしてみましょう。
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {filteredMockResults.slice(0, 3).map((res) => (
              <div
                key={res.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      res.passed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {res.passed ? '合格' : '不合格'}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      正答率 {res.overallRate}%（{res.correctCount} / {res.totalQuestions}問）
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(res.date).toLocaleString('ja-JP')} ・ 所要時間{' '}
                      {formatDuration(res.durationSeconds)}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {res.subjectResults.map((sr) => (
                    <span
                      key={sr.subject}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        sr.passed
                          ? 'bg-white text-slate-700 ring-1 ring-slate-200'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      }`}
                    >
                      {SUBJECT_META[sr.subject].shortLabel}: {sr.rate}%
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
