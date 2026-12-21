import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Filter,
  Keyboard,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import {
  EXAM_TYPE_META,
  getSubjectsForExamType,
  SUBJECT_META,
} from '../constants/examMeta';
import type {
  ExamType,
  Question,
  QuestionRecord,
  SubjectId,
} from '../types/exam';
import { getWeakQuestions } from '../utils/stats';

export interface SubjectQuizShortcut {
  subject: SubjectId;
  topic?: { title: string; questionIds: readonly string[] };
}

interface QuizSessionViewProps {
  mode: 'subject' | 'weakness';
  examType: ExamType;
  questions: Question[];
  history: Record<string, QuestionRecord>;
  shuffleEnabled: boolean;
  onToggleShuffle: (value: boolean) => void;
  initialShortcut: SubjectQuizShortcut | null;
  onClearInitialShortcut: () => void;
  onRecordAnswer: (questionId: string, isCorrect: boolean) => void;
  onToggleBookmark: (questionId: string) => void;
  onReturnDashboard: () => void;
}

type WeaknessFilter = 'all' | 'wrong' | 'bookmarked';

interface SessionAnswerLog {
  question: Question;
  selectedIndex: number;
  isCorrect: boolean;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function QuizSessionView({
  mode,
  examType,
  questions,
  history,
  shuffleEnabled,
  onToggleShuffle,
  initialShortcut,
  onClearInitialShortcut,
  onRecordAnswer,
  onToggleBookmark,
  onReturnDashboard,
}: QuizSessionViewProps) {
  const activeSubjects = useMemo(() => getSubjectsForExamType(examType), [examType]);
  const [weaknessFilter, setWeaknessFilter] = useState<WeaknessFilter>('all');

  const [sessionQuestions, setSessionQuestions] = useState<Question[] | null>(() => {
    if (mode !== 'subject' || !initialShortcut) return null;
    const { subject, topic } = initialShortcut;
    const subjectQuestions = questions.filter((question) => question.subject === subject);
    const related = topic && subjectQuestions.filter((question) => topic.questionIds.includes(question.id));
    const target = related?.length ? related : subjectQuestions;
    return target.length ? (shuffleEnabled ? shuffleArray(target) : target) : null;
  });
  const [sessionTitle, setSessionTitle] = useState<string>(() => {
    if (mode !== 'subject' || !initialShortcut) return '';
    const { subject, topic } = initialShortcut;
    if (topic && sessionQuestions?.some((question) => topic.questionIds.includes(question.id))) {
      return topic.title;
    }
    return SUBJECT_META[subject].label;
  });
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [answerLogs, setAnswerLogs] = useState<SessionAnswerLog[]>([]);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  const startSession = useCallback(
    (targetQuestions: Question[], title: string) => {
      if (targetQuestions.length === 0) return;
      const ordered = shuffleEnabled
        ? shuffleArray(targetQuestions)
        : targetQuestions;
      setSessionQuestions(ordered);
      setSessionTitle(title);
      setCurrentIndex(0);
      setSelectedChoice(null);
      setAnswerLogs([]);
      setIsCompleted(false);
    },
    [shuffleEnabled],
  );

  useEffect(() => {
    if (initialShortcut) onClearInitialShortcut();
  }, [initialShortcut, onClearInitialShortcut]);

  const currentQuestion =
    sessionQuestions && !isCompleted ? sessionQuestions[currentIndex] : null;

  const handleSelectChoice = useCallback(
    (choiceIndex: number) => {
      if (!currentQuestion || selectedChoice !== null) return;
      setSelectedChoice(choiceIndex);
      const isCorrect = choiceIndex === currentQuestion.correctIndex;
      onRecordAnswer(currentQuestion.id, isCorrect);
      setAnswerLogs((prev) => [
        ...prev,
        { question: currentQuestion, selectedIndex: choiceIndex, isCorrect },
      ]);
    },
    [currentQuestion, selectedChoice, onRecordAnswer],
  );

  const handleNext = useCallback(() => {
    if (!sessionQuestions || selectedChoice === null) return;
    if (currentIndex + 1 < sessionQuestions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedChoice(null);
    } else {
      setIsCompleted(true);
    }
  }, [sessionQuestions, selectedChoice, currentIndex]);

  // キーボードショートカット (1〜5で選択, Enterで次へ, Bでブックマーク)
  useEffect(() => {
    if (!currentQuestion) return;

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

      if (e.key >= '1' && e.key <= '5' && selectedChoice === null) {
        e.preventDefault();
        handleSelectChoice(Number(e.key) - 1);
      } else if (e.key === 'Enter' && selectedChoice !== null) {
        e.preventDefault();
        handleNext();
      } else if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onToggleBookmark(currentQuestion.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentQuestion,
    selectedChoice,
    handleSelectChoice,
    handleNext,
    onToggleBookmark,
  ]);

  // --- セッション完了画面 ---
  if (sessionQuestions && isCompleted) {
    const correctCount = answerLogs.filter((l) => l.isCorrect).length;
    const total = answerLogs.length;
    const rate = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
              rate >= 60
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">
            演習お疲れさまでした！
          </h1>
          <p className="mt-1 text-sm text-slate-600">{sessionTitle}</p>

          <div className="mx-auto mt-5 flex max-w-sm items-center justify-center gap-6 rounded-xl bg-slate-50 px-6 py-4">
            <div>
              <div className="text-xs text-slate-500">正答数</div>
              <div className="text-2xl font-bold text-slate-900">
                {correctCount} <span className="text-sm font-normal text-slate-500">/ {total}問</span>
              </div>
            </div>
            <div className="h-10 w-px bg-slate-200" />
            <div>
              <div className="text-xs text-slate-500">正答率</div>
              <div
                className={`text-2xl font-bold ${
                  rate >= 60 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {rate}%
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => startSession(sessionQuestions, sessionTitle)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
            >
              <RotateCcw className="h-4 w-4" />
              同じセットをもう一度解く
            </button>
            <button
              type="button"
              onClick={() => setSessionQuestions(null)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              科目・条件選択へ戻る
            </button>
            <button
              type="button"
              onClick={onReturnDashboard}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              ダッシュボードへ
            </button>
          </div>
        </div>

        {/* 解答結果一覧 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-slate-900">解答した問題の振り返り</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {answerLogs.map((log, idx) => {
              const bookmarked = Boolean(history[log.question.id]?.bookmarked);
              return (
                <div
                  key={`${log.question.id}-${idx}`}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="flex items-start gap-2.5">
                    {log.isCorrect ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    )}
                    <div>
                      <div className="text-xs font-medium text-slate-500">
                        {SUBJECT_META[log.question.subject].shortLabel}
                      </div>
                      <p className="mt-0.5 text-sm text-slate-800 line-clamp-2">
                        {log.question.question}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(log.question.id)}
                    aria-label="ブックマーク切り替え"
                    className={`flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border transition ${
                      bookmarked
                        ? 'border-amber-300 bg-amber-50 text-amber-600'
                        : 'border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- 出題中の画面 ---
  if (sessionQuestions && currentQuestion) {
    const isAnswered = selectedChoice !== null;
    const isCorrect = selectedChoice === currentQuestion.correctIndex;
    const isBookmarked = Boolean(history[currentQuestion.id]?.bookmarked);
    const progressPct = Math.round(
      ((currentIndex + (isAnswered ? 1 : 0)) / sessionQuestions.length) * 100,
    );

    return (
      <div className="space-y-4">
        {/* セッションヘッダー */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSessionQuestions(null)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              中断して戻る
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
                {SUBJECT_META[currentQuestion.subject].shortLabel}
              </span>
              <span className="text-sm font-bold text-slate-700">
                {currentIndex + 1} / {sessionQuestions.length}
              </span>
              <button
                type="button"
                onClick={() => onToggleBookmark(currentQuestion.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  isBookmarked
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${isBookmarked ? 'fill-amber-500 text-amber-500' : ''}`}
                />
                <span>{isBookmarked ? '復習リスト中' : '後で復習'}</span>
              </button>
            </div>
          </div>

          {mode === 'subject' && sessionTitle !== SUBJECT_META[currentQuestion.subject].label && (
            <p className="mt-2 text-sm font-semibold text-sky-900">関連演習　{sessionTitle}</p>
          )}
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* 問題文 */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              問 {currentIndex + 1}
            </span>
            {currentQuestion.source === 'custom' && (
              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">
                カスタム問題
              </span>
            )}
            {currentQuestion.tags?.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200"
              >
                #{tag}
              </span>
            ))}
          </div>

          <h2 className="text-base font-bold leading-relaxed text-slate-900 sm:text-lg">
            {currentQuestion.question}
          </h2>

          {/* 5肢択一ボタン */}
          <div className="mt-5 space-y-2.5">
            {currentQuestion.choices.map((choice, idx) => {
              const isSelected = selectedChoice === idx;
              const isAnswer = idx === currentQuestion.correctIndex;

              let buttonStyle =
                'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/60';
              let badgeStyle = 'bg-slate-100 text-slate-700';

              if (isAnswered) {
                if (isAnswer) {
                  buttonStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500';
                  badgeStyle = 'bg-emerald-600 text-white';
                } else if (isSelected && !isAnswer) {
                  buttonStyle =
                    'border-rose-400 bg-rose-50 text-rose-950 ring-1 ring-rose-400';
                  badgeStyle = 'bg-rose-600 text-white';
                } else {
                  buttonStyle = 'border-slate-200 bg-slate-50/60 text-slate-500';
                  badgeStyle = 'bg-slate-200/70 text-slate-500';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectChoice(idx)}
                  className={`flex min-h-[56px] w-full items-start gap-3 rounded-xl border p-3.5 text-left transition sm:items-center sm:p-4 ${buttonStyle}`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold sm:mt-0 ${badgeStyle}`}
                  >
                    {idx + 1}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed sm:text-[15px]">
                    {choice}
                  </span>
                  {isAnswered && isAnswer && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 sm:mt-0" />
                  )}
                  {isAnswered && isSelected && !isAnswer && (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 sm:mt-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 回答直後の正誤・解説・条文パネル */}
          {isAnswered && (
            <div className="mt-6 space-y-4 border-t border-slate-200 pt-5">
              <div
                className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                  isCorrect
                    ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
                    : 'bg-rose-50 text-rose-900 ring-1 ring-rose-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                  )}
                  <span className="text-sm font-bold sm:text-base">
                    {isCorrect
                      ? '正解です！'
                      : `不正解です（正解：選択肢 ${currentQuestion.correctIndex + 1}）`}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  詳しい解説
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                  {currentQuestion.explanation}
                </p>
              </div>

              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800">
                  関連条文・ポイント
                </h3>
                <p className="mt-1 text-sm font-medium text-sky-950">
                  {currentQuestion.reference}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="hidden items-center gap-1.5 text-xs text-slate-400 sm:inline-flex">
                  <Keyboard className="h-3.5 w-3.5" />
                  Enterキーで次の問題へ
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 sm:w-auto"
                >
                  {currentIndex + 1 < sessionQuestions.length
                    ? '次の問題へ'
                    : '結果を見る'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {!isAnswered && (
            <p className="mt-4 hidden items-center gap-1.5 text-xs text-slate-400 sm:flex">
              <Keyboard className="h-3.5 w-3.5" />
              キーボード操作: [1]〜[5] キーで選択肢を選択 / [B] でブックマーク
            </p>
          )}
        </article>
      </div>
    );
  }

  // --- モード別のスタート選択画面 ---
  if (mode === 'weakness') {
    const allWeak = getWeakQuestions(questions, history, 'all');
    const wrongOnly = getWeakQuestions(questions, history, 'wrong');
    const bookmarkedOnly = getWeakQuestions(questions, history, 'bookmarked');
    const selectedPool =
      weaknessFilter === 'wrong'
        ? wrongOnly
        : weaknessFilter === 'bookmarked'
          ? bookmarkedOnly
          : allWeak;

    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">弱点克服モード</h1>
              <p className="mt-1 text-sm text-slate-600">
                過去に間違えた問題、または「後で復習（ブックマーク）」を付けた問題を自動抽出します（{EXAM_TYPE_META[examType].shortLabel}対象）。
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <Filter className="h-3.5 w-3.5" /> 抽出条件:
            </span>
            {(
              [
                { id: 'all', label: `すべて (${allWeak.length}問)` },
                { id: 'wrong', label: `前回不正解 (${wrongOnly.length}問)` },
                { id: 'bookmarked', label: `ブックマーク (${bookmarkedOnly.length}問)` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setWeaknessFilter(tab.id)}
                className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  weaknessFilter === tab.id
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={shuffleEnabled}
                onChange={(e) => onToggleShuffle(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
              <Shuffle className="h-4 w-4 text-slate-500" />
              出題順をシャッフルする
            </label>
          </div>

          {selectedPool.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <h2 className="mt-3 text-base font-bold text-slate-900">
                該当する弱点・復習問題はありません
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                科目別演習や模擬試験で間違えた問題や、ブックマークした問題がここに集まります。
              </p>
            </div>
          ) : (
            <div className="mt-6">
              <button
                type="button"
                onClick={() =>
                  startSession(
                    selectedPool,
                    `弱点克服（${selectedPool.length}問）`,
                  )
                }
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-700 sm:w-auto"
              >
                弱点克服をスタート（{selectedPool.length}問）
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- 科目別・一問一答 選択画面 ---
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">科目別・一問一答モード</h1>
              <p className="mt-1 text-sm text-slate-600">
                {EXAM_TYPE_META[examType].label}の対象科目から選んで学習できます。
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 sm:text-sm">
            <input
              type="checkbox"
              checked={shuffleEnabled}
              onChange={(e) => onToggleShuffle(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-600"
            />
            <Shuffle className="h-4 w-4 text-slate-500" />
            シャッフル出題
          </label>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {activeSubjects.map((subjectId) => {
          const meta = SUBJECT_META[subjectId];
          const subjectQuestions = questions.filter((q) => q.subject === subjectId);
          const attempted = subjectQuestions.filter(
            (q) => (history[q.id]?.attempts ?? 0) > 0,
          ).length;

          return (
            <button
              key={subjectId}
              type="button"
              disabled={subjectQuestions.length === 0}
              onClick={() => startSession(subjectQuestions, meta.label)}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-sky-400 hover:bg-sky-50/30 disabled:opacity-50"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {subjectQuestions.length}問収録
                  </span>
                  {meta.isHazardous && (
                    <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                      有害業務（第一種）
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-sky-800">
                  {meta.label}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {meta.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
                <span className="text-slate-500">
                  学習済み: {attempted} / {subjectQuestions.length}問
                </span>
                <span className="inline-flex items-center gap-1 text-sky-700">
                  演習を始める <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          );
        })}

        {/* 全科目ミックス */}
        <button
          type="button"
          disabled={questions.length === 0}
          onClick={() =>
            startSession(
              questions,
              `${EXAM_TYPE_META[examType].shortLabel} 全科目ミックス（${questions.length}問）`,
            )
          }
          className="group flex flex-col justify-between rounded-2xl border border-dashed border-sky-300 bg-sky-50/40 p-5 text-left transition hover:border-sky-500 hover:bg-sky-50 disabled:opacity-50"
        >
          <div>
            <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              全{questions.length}問
            </span>
            <h2 className="mt-3 text-base font-bold text-sky-950">
              全科目ミックス演習
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-sky-800/80">
              {EXAM_TYPE_META[examType].shortLabel}の出題対象となる全科目をまとめて演習します。
            </p>
          </div>
          <div className="mt-4 flex items-center justify-end border-t border-sky-200/70 pt-3 text-xs font-bold text-sky-700">
            まとめて始める <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </div>
        </button>
      </div>
    </div>
  );
}
