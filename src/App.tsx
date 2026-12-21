import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { DataManagementView } from './components/DataManagementView';
import { Header } from './components/Header';
import { MockExamView } from './components/MockExamView';
import { QuizSessionView } from './components/QuizSessionView';
import type { SubjectQuizShortcut } from './components/QuizSessionView';
import { StudyGuideView } from './components/StudyGuideView';
import { filterQuestionsForExamType } from './constants/examMeta';
import { BUILTIN_QUESTIONS } from './data/builtinQuestions';
import type {
  CustomQuestionsMode,
  ExamType,
  LearningHistoryData,
  MockExamResult,
  PersistedAppState,
  Question,
  QuestionRecord,
  StudyMode,
  SubjectId,
} from './types/exam';
import { getLocalDateString, getWeakQuestions } from './utils/stats';
import {
  loadAppState,
  mergeQuestionSets,
  saveAppState,
} from './utils/storage';

function applyAnswerRecords(
  prevHistory: Record<string, QuestionRecord>,
  logs: Array<{ questionId: string; isCorrect: boolean }>,
): Record<string, QuestionRecord> {
  const next = { ...prevHistory };
  const now = new Date().toISOString();
  for (const { questionId, isCorrect } of logs) {
    const existing = next[questionId];
    next[questionId] = {
      attempts: (existing?.attempts ?? 0) + 1,
      correctCount: (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0),
      lastAttemptCorrect: isCorrect,
      lastAttemptAt: now,
      bookmarked: existing?.bookmarked ?? false,
    };
  }
  return next;
}

function appendTodayStudyDate(prevDates: string[]): string[] {
  const today = getLocalDateString();
  if (prevDates.includes(today)) return prevDates;
  return [...prevDates, today].sort();
}

export function App() {
  const [initialLoad] = useState(() => loadAppState());
  const [state, setState] = useState<PersistedAppState>(initialLoad.state);
  const [storageWarning, setStorageWarning] = useState<string | null>(
    initialLoad.warning,
  );
  const [activeMode, setActiveMode] = useState<StudyMode>('dashboard');
  const [quizShortcut, setQuizShortcut] = useState<SubjectQuizShortcut | null>(null);
  const [isExamLocked, setIsExamLocked] = useState<boolean>(false);

  const commitState = useCallback(
    (updater: (prev: PersistedAppState) => PersistedAppState) => {
      setState((prev) => {
        const next = updater(prev);
        const ok = saveAppState(next);
        if (!ok) {
          setStorageWarning(
            'ブラウザの保存領域への書き込みに失敗しました。容量不足またはプライベートブラウズ制限の可能性があります。',
          );
        }
        return next;
      });
    },
    [],
  );

  const allMergedQuestions = useMemo(
    () =>
      mergeQuestionSets(
        BUILTIN_QUESTIONS,
        state.customQuestions,
        state.customQuestionsMode,
      ),
    [state.customQuestions, state.customQuestionsMode],
  );

  const activeQuestions = useMemo(
    () => filterQuestionsForExamType(allMergedQuestions, state.settings.examType),
    [allMergedQuestions, state.settings.examType],
  );

  const weakCount = useMemo(
    () => getWeakQuestions(activeQuestions, state.history, 'all').length,
    [activeQuestions, state.history],
  );

  const handleChangeExamType = useCallback(
    (examType: ExamType) => {
      commitState((prev) => ({
        ...prev,
        settings: { ...prev.settings, examType },
      }));
    },
    [commitState],
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<PersistedAppState['settings']>) => {
      commitState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commitState],
  );

  const handleRecordAnswer = useCallback(
    (questionId: string, isCorrect: boolean) => {
      commitState((prev) => ({
        ...prev,
        history: applyAnswerRecords(prev.history, [{ questionId, isCorrect }]),
        studyDates: appendTodayStudyDate(prev.studyDates),
      }));
    },
    [commitState],
  );

  const handleToggleBookmark = useCallback(
    (questionId: string) => {
      commitState((prev) => {
        const existing = prev.history[questionId];
        const nextBookmarked = !(existing?.bookmarked ?? false);
        return {
          ...prev,
          history: {
            ...prev.history,
            [questionId]: {
              attempts: existing?.attempts ?? 0,
              correctCount: existing?.correctCount ?? 0,
              lastAttemptCorrect: existing?.lastAttemptCorrect ?? false,
              lastAttemptAt: existing?.lastAttemptAt ?? new Date().toISOString(),
              bookmarked: nextBookmarked,
            },
          },
        };
      });
    },
    [commitState],
  );

  const handleCompleteMockExam = useCallback(
    (
      result: MockExamResult,
      answers: Array<{ questionId: string; isCorrect: boolean }>,
    ) => {
      commitState((prev) => ({
        ...prev,
        history: applyAnswerRecords(prev.history, answers),
        studyDates: appendTodayStudyDate(prev.studyDates),
        mockResults: [result, ...prev.mockResults].slice(0, 50),
      }));
    },
    [commitState],
  );

  const handleImportHistory = useCallback(
    (data: LearningHistoryData) => {
      commitState((prev) => ({
        ...prev,
        settings: data.settings,
        history: data.history,
        studyDates: data.studyDates,
        mockResults: data.mockResults,
        completedStudyGuideIds: data.completedStudyGuideIds ?? prev.completedStudyGuideIds,
      }));
    },
    [commitState],
  );

  const handleResetHistory = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      history: {},
      studyDates: [],
      mockResults: [],
      completedStudyGuideIds: [],
    }));
  }, [commitState]);

  const handleImportCustomQuestions = useCallback(
    (questions: Question[], mode: CustomQuestionsMode) => {
      commitState((prev) => ({
        ...prev,
        customQuestions: questions,
        customQuestionsMode: mode,
      }));
    },
    [commitState],
  );

  const handleChangeCustomQuestionsMode = useCallback(
    (mode: CustomQuestionsMode) => {
      commitState((prev) => ({
        ...prev,
        customQuestionsMode: mode,
      }));
    },
    [commitState],
  );

  const handleClearCustomQuestions = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      customQuestions: [],
      customQuestionsMode: 'append',
    }));
  }, [commitState]);

  const handleSetStudyGuideCompleted = useCallback(
    (id: string, completed: boolean) => {
      commitState((prev) => ({
        ...prev,
        completedStudyGuideIds: completed
          ? Array.from(new Set([...prev.completedStudyGuideIds, id]))
          : prev.completedStudyGuideIds.filter((unitId) => unitId !== id),
      }));
    },
    [commitState],
  );

  const handleNavigate = (mode: StudyMode) => {
    if (isExamLocked || mode === activeMode) return;
    window.scrollTo(0, 0);
    setActiveMode(mode);
  };

  const handleStartSubjectQuiz = useCallback((subject: SubjectId, topic?: SubjectQuizShortcut['topic']) => {
    setQuizShortcut({ subject, topic });
    window.scrollTo(0, 0);
    setActiveMode('subject');
  }, []);

  const handleClearShortcut = useCallback(() => {
    setQuizShortcut(null);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-12">
      <Header
        activeMode={activeMode}
        onChangeMode={handleNavigate}
        examType={state.settings.examType}
        onChangeExamType={handleChangeExamType}
        weakCount={weakCount}
        isExamLocked={isExamLocked}
      />

      <main className="mx-auto max-w-5xl px-4 py-6">
        {storageWarning && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p className="flex-1 font-medium">{storageWarning}</p>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              aria-label="警告を閉じる"
              className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeMode === 'dashboard' && (
          <DashboardView
            examType={state.settings.examType}
            onChangeExamType={handleChangeExamType}
            questions={activeQuestions}
            history={state.history}
            studyDates={state.studyDates}
            mockResults={state.mockResults}
            onNavigate={handleNavigate}
            onStartSubjectQuiz={handleStartSubjectQuiz}
          />
        )}

        {activeMode === 'study-guide' && (
          <StudyGuideView
            completedIds={state.completedStudyGuideIds}
            questions={activeQuestions}
            onSetCompleted={handleSetStudyGuideCompleted}
            onStartQuiz={handleStartSubjectQuiz}
          />
        )}

        {(activeMode === 'subject' || activeMode === 'weakness') && (
          <QuizSessionView
            key={`${state.settings.examType}-${activeMode}`}
            mode={activeMode}
            examType={state.settings.examType}
            questions={activeQuestions}
            history={state.history}
            shuffleEnabled={state.settings.shuffleQuestions}
            onToggleShuffle={(shuffleQuestions) =>
              handleUpdateSettings({ shuffleQuestions })
            }
            initialShortcut={quizShortcut}
            onClearInitialShortcut={handleClearShortcut}
            onRecordAnswer={handleRecordAnswer}
            onToggleBookmark={handleToggleBookmark}
            onReturnDashboard={() => setActiveMode('dashboard')}
          />
        )}

        {activeMode === 'mock' && (
          <MockExamView
            key={state.settings.examType}
            examType={state.settings.examType}
            questions={activeQuestions}
            history={state.history}
            defaultMinutes={state.settings.mockExamMinutes}
            onChangeDefaultMinutes={(mockExamMinutes) =>
              handleUpdateSettings({ mockExamMinutes })
            }
            onCompleteMockExam={handleCompleteMockExam}
            onToggleBookmark={handleToggleBookmark}
            onExamActiveChange={setIsExamLocked}
            onReturnDashboard={() => setActiveMode('dashboard')}
          />
        )}

        {activeMode === 'data' && (
          <DataManagementView
            state={state}
            builtinCount={BUILTIN_QUESTIONS.length}
            activeTotalCount={allMergedQuestions.length}
            onUpdateSettings={handleUpdateSettings}
            onImportHistory={handleImportHistory}
            onResetHistory={handleResetHistory}
            onImportCustomQuestions={handleImportCustomQuestions}
            onChangeCustomQuestionsMode={handleChangeCustomQuestionsMode}
            onClearCustomQuestions={handleClearCustomQuestions}
          />
        )}
      </main>
    </div>
  );
}

export default App;
