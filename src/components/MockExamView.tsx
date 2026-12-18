import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flag,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  EXAM_TYPE_META,
  getMockSubjectTargetCount,
  getSubjectsForExamType,
  MOCK_EXAM_PRESETS,
  PASS_CRITERIA,
  SUBJECT_META,
  type MockExamPresetId,
} from '../constants/examMeta';
import type {
  ExamType,
  MockExamResult,
  Question,
  QuestionRecord,
} from '../types/exam';
import {
  evaluateMockExam,
  formatDuration,
  selectMockExamQuestions,
} from '../utils/stats';

interface MockExamViewProps {
  examType: ExamType;
  questions: Question[];
  history: Record<string, QuestionRecord>;
  defaultMinutes: number;
  onChangeDefaultMinutes: (minutes: number) => void;
  onCompleteMockExam: (
    result: MockExamResult,
    answers: Array<{ questionId: string; isCorrect: boolean }>,
  ) => void;
  onToggleBookmark: (questionId: string) => void;
  onExamActiveChange: (active: boolean) => void;
  onReturnDashboard: () => void;
}

type ExamPhase = 'setup' | 'running' | 'result';

export function MockExamView({
  examType,
  questions,
  history,
  defaultMinutes,
  onChangeDefaultMinutes,
  onCompleteMockExam,
  onToggleBookmark,
  onExamActiveChange,
  onReturnDashboard,
}: MockExamViewProps) {
  const activeSubjects = useMemo(() => getSubjectsForExamType(examType), [examType]);

  const initialPreset: MockExamPresetId =
    defaultMinutes === 30 ? 'speed' : defaultMinutes === 60 ? 'half' : 'official';
  const [presetId, setPresetId] = useState<MockExamPresetId>(initialPreset);

  const previewSelection = useMemo(
    () => selectMockExamQuestions(questions, examType, presetId),
    [questions, examType, presetId],
  );

  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number | undefined>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    MOCK_EXAM_PRESETS[initialPreset].durationMinutes * 60,
  );
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [latestResult, setLatestResult] = useState<MockExamResult | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');

  const totalConfiguredSecondsRef = useRef<number>(
    MOCK_EXAM_PRESETS[initialPreset].durationMinutes * 60,
  );
  const submittedRef = useRef<boolean>(false);

  const orderedMockQuestions = sessionQuestions;

  useEffect(() => {
    return () => onExamActiveChange(false);
  }, [onExamActiveChange]);

  const finalizeExam = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    const elapsed = Math.max(
      1,
      totalConfiguredSecondsRef.current - remainingSeconds,
    );
    const result = evaluateMockExam(
      orderedMockQuestions,
      answers,
      examType,
      elapsed,
    );
    const answerLogs = orderedMockQuestions.map((q) => ({
      questionId: q.id,
      isCorrect: answers[q.id] === q.correctIndex,
    }));

    setLatestResult(result);
    setPhase('result');
    setShowSubmitConfirm(false);
    setIsPaused(false);
    onExamActiveChange(false);
    onCompleteMockExam(result, answerLogs);
  }, [
    answers,
    examType,
    onCompleteMockExam,
    onExamActiveChange,
    orderedMockQuestions,
    remainingSeconds,
  ]);

  // カウントダウンタイマー
  useEffect(() => {
    if (phase !== 'running' || isPaused) return;

    const timerId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [phase, isPaused]);

  // タイムアップ時の自動採点
  useEffect(() => {
    if (phase === 'running' && remainingSeconds === 0 && !submittedRef.current) {
      finalizeExam();
    }
  }, [phase, remainingSeconds, finalizeExam]);

  const startMockExam = () => {
    const selection = selectMockExamQuestions(questions, examType, presetId);
    if (selection.questions.length === 0) return;
    const presetMinutes = MOCK_EXAM_PRESETS[presetId].durationMinutes;
    const totalSec = presetMinutes * 60;
    totalConfiguredSecondsRef.current = totalSec;
    submittedRef.current = false;
    setSessionQuestions(selection.questions);
    setAnswers({});
    setFlaggedIds({});
    setCurrentIndex(0);
    setRemainingSeconds(totalSec);
    setIsPaused(false);
    setShowSubmitConfirm(false);
    setLatestResult(null);
    setReviewFilter('all');
    setPhase('running');
    onExamActiveChange(true);
  };

  const abortExam = () => {
    setPhase('setup');
    setIsPaused(false);
    setShowSubmitConfirm(false);
    onExamActiveChange(false);
  };

  const currentQuestion =
    phase === 'running' ? orderedMockQuestions[currentIndex] : undefined;

  // キーボードショートカット (1〜5で選択, Enterで次の問題へ)
  useEffect(() => {
    if (phase !== 'running' || !currentQuestion || isPaused || showSubmitConfirm) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key >= '1' && e.key <= '5') {
        e.preventDefault();
        const choiceIdx = Number(e.key) - 1;
        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: choiceIdx }));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (currentIndex + 1 < orderedMockQuestions.length) {
          setCurrentIndex((prev) => prev + 1);
        } else {
          setShowSubmitConfirm(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    phase,
    currentQuestion,
    isPaused,
    showSubmitConfirm,
    currentIndex,
    orderedMockQuestions.length,
  ]);

  // --- セットアップ画面 ---
  if (phase === 'setup') {
    const selectedPreset = MOCK_EXAM_PRESETS[presetId];
    const plannedTotal = previewSelection.questions.length;

    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">模擬試験モード</h1>
              <p className="mt-1 text-sm text-slate-600">
                各科目からランダムに規定問数を抽出し、解答中は正誤を表示せず一括採点・合否判定を行います。
              </p>
            </div>
          </div>

          {/* 試験形式（本番 / ハーフ / スピード） */}
          <div className="mt-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              模試形式の選択
            </h2>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              {(['official', 'half', 'speed'] as const).map((id) => {
                const preset = MOCK_EXAM_PRESETS[id];
                const totalForPreset = activeSubjects.reduce(
                  (sum, sub) => sum + getMockSubjectTargetCount(examType, sub, id),
                  0,
                );
                const selected = presetId === id;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPresetId(id);
                      onChangeDefaultMinutes(preset.durationMinutes);
                    }}
                    className={`flex min-h-[86px] flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-1 ring-indigo-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{preset.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          selected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {totalForPreset}問 / {preset.durationMinutes}分
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                今回の出題構成
              </h2>
              <div className="mt-2 text-base font-bold text-slate-900">
                {EXAM_TYPE_META[examType].label}・{selectedPreset.label}（{plannedTotal}問）
              </div>
              <p className="mt-1 text-xs text-slate-600">
                制限時間：{selectedPreset.durationMinutes}分（各科目ランダム抽出）
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                公式合格基準（厳密判定）
              </h2>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>各科目すべて {PASS_CRITERIA.subjectMinRate}% 以上</strong>
                    （1科目でも下回ると足切り不合格）
                  </span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>全体の合計正答率 {PASS_CRITERIA.overallMinRate}% 以上</strong>
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* 問題数不足の注意表示 */}
          {previewSelection.shortages.length > 0 && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <div className="font-bold">
                  一部科目の問題数が規定問数に満たないため、収録されている最大数で出題します
                </div>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-amber-900">
                  {previewSelection.shortages.map((s) => (
                    <li key={s.subject}>
                      {SUBJECT_META[s.subject].label}：規定 {s.required}問 に対し、現在{' '}
                      <strong>{s.available}問</strong> 収録
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              科目別 出題数（規定問数 / 収録プール数）
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activeSubjects.map((sub) => {
                const info = previewSelection.countsBySubject[sub];
                const isShort = info.available < info.required;
                return (
                  <div
                    key={sub}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                      isShort
                        ? 'border-amber-300 bg-amber-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span className="font-semibold text-slate-700">
                      {SUBJECT_META[sub].shortLabel}
                    </span>
                    <div className="text-right">
                      <span
                        className={`font-bold ${
                          isShort ? 'text-amber-800' : 'text-slate-900'
                        }`}
                      >
                        {info.actual}問
                      </span>
                      <span className="ml-1 text-[11px] text-slate-500">
                        / 収録{info.available}問
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              disabled={plannedTotal === 0}
              onClick={startMockExam}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
            >
              <Clock className="h-4 w-4" />
              模擬試験を開始する（{plannedTotal}問・制限時間 {selectedPreset.durationMinutes}分）
            </button>
          </div>
        </section>
      </div>
    );
  }

  // --- 採点・合否結果画面 ---
  if (phase === 'result' && latestResult) {
    const failedSubjects = latestResult.subjectResults.filter((s) => !s.passed);
    const overallPassed = latestResult.overallRate >= PASS_CRITERIA.overallMinRate;

    const reviewQuestions =
      reviewFilter === 'wrong'
        ? orderedMockQuestions.filter((q) => answers[q.id] !== q.correctIndex)
        : orderedMockQuestions;

    return (
      <div className="space-y-6">
        {/* 合否判定カード */}
        <section
          className={`rounded-2xl border p-6 shadow-xs ${
            latestResult.passed
              ? 'border-emerald-300 bg-emerald-50/60'
              : 'border-rose-300 bg-rose-50/60'
          }`}
        >
          <div className="flex flex-col items-center text-center">
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-2xl ${
                latestResult.passed
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {latestResult.passed ? (
                <Award className="h-9 w-9" />
              ) : (
                <AlertTriangle className="h-9 w-9" />
              )}
            </div>

            <span
              className={`mt-3 rounded-full px-4 py-1 text-sm font-bold ${
                latestResult.passed
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {EXAM_TYPE_META[latestResult.examType].label} 模擬試験結果
            </span>

            <h1
              className={`mt-2 text-3xl font-extrabold sm:text-4xl ${
                latestResult.passed ? 'text-emerald-900' : 'text-rose-900'
              }`}
            >
              {latestResult.passed ? '合格基準 達成！' : '不合格（基準未達）'}
            </h1>

            <p className="mt-2 max-w-lg text-sm text-slate-700">
              {latestResult.passed
                ? '各科目40%以上かつ全体60%以上の合格基準をすべてクリアしました。'
                : overallPassed && failedSubjects.length > 0
                  ? `全体正答率は60%以上（${latestResult.overallRate}%）でしたが、40%未満の科目（${failedSubjects
                      .map((f) => SUBJECT_META[f.subject].shortLabel)
                      .join('、')}）があるため不合格となります。`
                  : failedSubjects.length > 0
                    ? `全体正答率60%以上、および各科目40%以上の基準を満たしていないため不合格です。`
                    : `全体正答率が合格基準の60%に達していません（${latestResult.overallRate}%）。`}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-4 rounded-2xl bg-white/90 px-6 py-4 shadow-xs ring-1 ring-slate-200/70">
              <div className="px-3">
                <div className="text-xs text-slate-500">合計得点</div>
                <div className="text-2xl font-bold text-slate-900">
                  {latestResult.correctCount}
                  <span className="text-sm font-normal text-slate-500">
                    {' '}
                    / {latestResult.totalQuestions}問
                  </span>
                </div>
              </div>
              <div className="w-px bg-slate-200" />
              <div className="px-3">
                <div className="text-xs text-slate-500">全体正答率（基準60%）</div>
                <div
                  className={`text-2xl font-bold ${
                    overallPassed ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {latestResult.overallRate}%
                </div>
              </div>
              <div className="w-px bg-slate-200" />
              <div className="px-3">
                <div className="text-xs text-slate-500">所要時間</div>
                <div className="text-2xl font-bold text-slate-900">
                  {formatDuration(latestResult.durationSeconds)}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startMockExam}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                <RotateCcw className="h-4 w-4" />
                もう一度受験する
              </button>
              <button
                type="button"
                onClick={onReturnDashboard}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                ダッシュボードへ戻る
              </button>
            </div>
          </div>
        </section>

        {/* 科目別スコア内訳 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              科目別スコア（合格基準：各40%以上）
            </h2>
            {failedSubjects.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                足切り科目あり（{failedSubjects.length}科目）
              </span>
            )}
          </div>

          {failedSubjects.length > 0 && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
              <div className="font-bold">足切り（40%未満）となった科目：</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {failedSubjects.map((fs) => {
                  const minPassCorrect = Math.ceil(
                    (fs.total * PASS_CRITERIA.subjectMinRate) / 100,
                  );
                  return (
                    <span
                      key={fs.subject}
                      className="rounded-md bg-white px-2 py-1 font-semibold text-rose-800 ring-1 ring-rose-200"
                    >
                      {SUBJECT_META[fs.subject].shortLabel}（{fs.correct}/{fs.total}問・あと
                      {minPassCorrect - fs.correct}問で40%到達）
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-4">
            {latestResult.subjectResults.map((sr) => {
              const minPassCorrect = Math.ceil(
                (sr.total * PASS_CRITERIA.subjectMinRate) / 100,
              );
              return (
                <div
                  key={sr.subject}
                  className={`space-y-1.5 rounded-xl p-3 ${
                    sr.passed
                      ? 'bg-slate-50/60'
                      : 'border border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {SUBJECT_META[sr.subject].label}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                          sr.passed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {sr.passed ? '基準達成' : '40%未満（足切り）'}
                      </span>
                    </div>
                    <span className="font-bold text-slate-800">
                      {sr.correct} / {sr.total}問（{sr.rate}%）
                      <span className="ml-1.5 text-xs font-normal text-slate-500">
                        [合格ライン: {minPassCorrect}問以上]
                      </span>
                    </span>
                  </div>
                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-200/70">
                    {/* 40% 合格基準マーカー */}
                    <div
                      className="absolute inset-y-0 left-[40%] z-10 w-0.5 bg-slate-600"
                      title="科目合格ライン 40%"
                    />
                    <div
                      className={`h-full rounded-full transition-all ${
                        sr.passed ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${sr.rate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 全問解説レビュー */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-bold text-slate-900">解答と解説の確認</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  reviewFilter === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                全問 ({orderedMockQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  reviewFilter === 'wrong'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                不正解・未回答のみ (
                {
                  orderedMockQuestions.filter(
                    (q) => answers[q.id] !== q.correctIndex,
                  ).length
                }
                )
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {reviewQuestions.map((q) => {
              const userChoice = answers[q.id];
              const isCorrect = userChoice === q.correctIndex;
              const bookmarked = Boolean(history[q.id]?.bookmarked);
              const qNumber = orderedMockQuestions.findIndex((item) => item.id === q.id) + 1;

              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-4 ${
                    isCorrect
                      ? 'border-slate-200 bg-slate-50/40'
                      : 'border-rose-200 bg-rose-50/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <XCircle className="h-5 w-5 text-rose-600" />
                      )}
                      <span className="text-xs font-bold text-slate-700">
                        問{qNumber} ・ {SUBJECT_META[q.subject].shortLabel}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          isCorrect
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {isCorrect
                          ? '正解'
                          : userChoice === undefined
                            ? `未回答（正解: ${q.correctIndex + 1}）`
                            : `あなたの回答: ${userChoice + 1} ／ 正解: ${q.correctIndex + 1}`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleBookmark(q.id)}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        bookmarked
                          ? 'border-amber-300 bg-amber-50 text-amber-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${
                          bookmarked ? 'fill-amber-500 text-amber-500' : ''
                        }`}
                      />
                      復習
                    </button>
                  </div>

                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {q.question}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    <span className="font-bold text-slate-800">【解説】</span>
                    {q.explanation}
                  </p>
                  <p className="mt-1 text-xs font-medium text-sky-800">
                    【関連条文・ポイント】{q.reference}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // --- 試験実施中の画面 ---
  if (!currentQuestion) return null;

  const answeredCount = orderedMockQuestions.filter(
    (q) => answers[q.id] !== undefined,
  ).length;
  const selectedAnswer = answers[currentQuestion.id];
  const isFlagged = Boolean(flaggedIds[currentQuestion.id]);
  const isLowTime = remainingSeconds <= 300;
  const isWarningTime = remainingSeconds <= 600 && remainingSeconds > 300;

  return (
    <div className="space-y-4">
      {/* タイマー＆ステータスバー */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={abortExam}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              中止
            </button>
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-bold ${
                isLowTime
                  ? 'bg-rose-100 text-rose-800'
                  : isWarningTime
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-indigo-50 text-indigo-800'
              }`}
            >
              <Clock className="h-4 w-4" />
              残り {formatDuration(remainingSeconds)}
            </div>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" /> 再開
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" /> 一時停止
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">
              解答済み: {answeredCount} / {orderedMockQuestions.length}
            </span>
            <button
              type="button"
              onClick={() => setShowSubmitConfirm(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              採点・終了する
            </button>
          </div>
        </div>

        {/* 問題番号ジャンプグリッド */}
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {orderedMockQuestions.map((q, idx) => {
            const isCurrent = idx === currentIndex;
            const hasAnswer = answers[q.id] !== undefined;
            const flagged = Boolean(flaggedIds[q.id]);

            let chipClass = 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50';
            if (isCurrent) {
              chipClass = 'border-indigo-600 bg-indigo-600 text-white';
            } else if (flagged) {
              chipClass = 'border-amber-400 bg-amber-50 text-amber-800';
            } else if (hasAnswer) {
              chipClass = 'border-sky-300 bg-sky-50 text-sky-800';
            }

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`relative flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition ${chipClass}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* 一時停止オーバーレイ */}
      {isPaused ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <Pause className="mx-auto h-10 w-10 text-indigo-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">模擬試験を一時停止中です</h2>
          <p className="mt-1 text-sm text-slate-500">
            タイマーは停止しています。準備ができたら再開してください。
          </p>
          <button
            type="button"
            onClick={() => setIsPaused(false)}
            className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
          >
            <Play className="h-4 w-4" />
            試験を再開する
          </button>
        </div>
      ) : (
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                問 {currentIndex + 1} / {orderedMockQuestions.length}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {SUBJECT_META[currentQuestion.subject].shortLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                setFlaggedIds((prev) => ({
                  ...prev,
                  [currentQuestion.id]: !prev[currentQuestion.id],
                }))
              }
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                isFlagged
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Flag className={`h-3.5 w-3.5 ${isFlagged ? 'fill-amber-500' : ''}`} />
              {isFlagged ? '見直しフラグ中' : '見直しフラグ'}
            </button>
          </div>

          <h2 className="mt-4 text-base font-bold leading-relaxed text-slate-900 sm:text-lg">
            {currentQuestion.question}
          </h2>

          <div className="mt-5 space-y-2.5">
            {currentQuestion.choices.map((choice, idx) => {
              const selected = selectedAnswer === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                  }
                  className={`flex min-h-[56px] w-full items-start gap-3 rounded-xl border p-3.5 text-left transition sm:items-center sm:p-4 ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-1 ring-indigo-600'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold sm:mt-0 ${
                      selected
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed sm:text-[15px]">
                    {choice}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              前の問題
            </button>

            <span className="hidden items-center gap-1.5 text-xs text-slate-400 sm:inline-flex">
              <Keyboard className="h-3.5 w-3.5" />
              [1]〜[5] 選択 / [Enter] 次へ
            </span>

            {currentIndex + 1 < orderedMockQuestions.length ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => prev + 1)}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
              >
                次の問題
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                採点する
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </article>
      )}

      {/* 提出確認モーダル */}
      {showSubmitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              模擬試験を採点して終了しますか？
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              解答済み：{answeredCount} / {orderedMockQuestions.length}問
              {answeredCount < orderedMockQuestions.length && (
                <span className="mt-1 block font-semibold text-amber-700">
                  ※ 未回答の問題が {orderedMockQuestions.length - answeredCount} 問あります（未回答は不正解として採点されます）。
                </span>
              )}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                試験に戻る
              </button>
              <button
                type="button"
                onClick={finalizeExam}
                className="min-h-[44px] rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700"
              >
                一括採点する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
