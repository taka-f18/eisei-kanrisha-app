import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  RefreshCw,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { EXAM_TYPE_META } from '../constants/examMeta';
import type {
  CustomQuestionsMode,
  ExamType,
  PersistedAppState,
  Question,
} from '../types/exam';
import {
  createLearningBackup,
  parseLearningBackup,
  parseQuestionsJson,
} from '../utils/storage';

interface DataManagementViewProps {
  state: PersistedAppState;
  builtinCount: number;
  activeTotalCount: number;
  onUpdateSettings: (patch: Partial<PersistedAppState['settings']>) => void;
  onImportHistory: (
    data: Pick<
      PersistedAppState,
      'settings' | 'history' | 'studyDates' | 'mockResults'
    >,
  ) => void;
  onResetHistory: () => void;
  onImportCustomQuestions: (
    questions: Question[],
    mode: CustomQuestionsMode,
  ) => void;
  onChangeCustomQuestionsMode: (mode: CustomQuestionsMode) => void;
  onClearCustomQuestions: () => void;
}

const SAMPLE_QUESTION_TEMPLATE = {
  version: 1,
  description: 'カスタム問題インポート用テンプレート',
  questions: [
    {
      id: 'custom-q-001',
      subject: 'law_general',
      isHazardous: false,
      question: '【サンプル】常時使用する労働者が50人以上の事業場において選任が必要な資格者はどれか。',
      choices: [
        '衛生管理者及び産業医',
        '衛生推進者のみ',
        '安全衛生推進者のみ',
        '作業主任者のみ',
        '総括安全衛生管理者のみ（業種問わず）',
      ],
      correctIndex: 0,
      explanation: '常時50人以上の事業場では、業種を問わず衛生管理者及び産業医の選任が必要です。',
      reference: '労働安全衛生法第12条・第13条',
      tags: ['サンプル', '選任'],
    },
  ],
};

function downloadJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function DataManagementView({
  state,
  builtinCount,
  activeTotalCount,
  onUpdateSettings,
  onImportHistory,
  onResetHistory,
  onImportCustomQuestions,
  onChangeCustomQuestionsMode,
  onClearCustomQuestions,
}: DataManagementViewProps) {
  const historyInputRef = useRef<HTMLInputElement | null>(null);
  const questionsInputRef = useRef<HTMLInputElement | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [jsonPasteText, setJsonPasteText] = useState<string>('');
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [importMode, setImportMode] = useState<CustomQuestionsMode>(
    state.customQuestionsMode,
  );

  const handleExportHistory = () => {
    const payload = createLearningBackup(state);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`eisei-kanrisha-backup-${dateStamp}.json`, payload);
    setFeedback({
      type: 'success',
      message: '学習履歴・設定のバックアップJSONをダウンロードしました。',
    });
  };

  const handleHistoryFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseLearningBackup(text);
      if (!parsed.data) {
        setFeedback({
          type: 'error',
          message: parsed.error ?? '学習履歴の読み込みに失敗しました。',
        });
        return;
      }
      onImportHistory(parsed.data);
      const count = Object.keys(parsed.data.history).length;
      setFeedback({
        type: 'success',
        message: `学習履歴を復元しました（問題履歴: ${count}件、模試記録: ${parsed.data.mockResults.length}件）。`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'ファイルの読み込み中にエラーが発生しました。',
      });
    }
  };

  const processQuestionsText = (rawText: string) => {
    const parsed = parseQuestionsJson(rawText);
    if (parsed.questions.length === 0) {
      setFeedback({
        type: 'error',
        message: parsed.error ?? '問題データの解析に失敗しました。',
      });
      return;
    }

    onImportCustomQuestions(parsed.questions, importMode);
    setShowPasteBox(false);
    setJsonPasteText('');
    setFeedback({
      type: 'success',
      message:
        `カスタム問題 ${parsed.questions.length}問 を読み込みました` +
        (parsed.skippedCount > 0
          ? `（形式不正または重複により ${parsed.skippedCount}件 スキップ）`
          : '。'),
    });
  };

  const handleQuestionsFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      processQuestionsText(text);
    } catch {
      setFeedback({
        type: 'error',
        message: '問題ファイルの読み込み中にエラーが発生しました。',
      });
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          )}
          <div className="flex-1 font-medium">{feedback.message}</div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline"
          >
            閉じる
          </button>
        </div>
      )}

      {/* 学習・試験区分設定 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">試験区分・学習設定</h1>
            <p className="text-xs text-slate-500">
              設定内容はブラウザの localStorage に自動保存されます。
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <label className="text-sm font-bold text-slate-800">受験区分</label>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {(['type1', 'type2'] as ExamType[]).map((type) => {
                const selected = state.settings.examType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onUpdateSettings({ examType: type })}
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold text-slate-900">
                      {EXAM_TYPE_META[type].label}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      {EXAM_TYPE_META[type].description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-bold text-slate-800">
                一問一答の問題順をシャッフル
              </div>
              <div className="text-xs text-slate-500">
                オンにすると科目別・弱点克服モードで出題順を毎回ランダムにします。
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={state.settings.shuffleQuestions}
                onChange={(e) =>
                  onUpdateSettings({ shuffleQuestions: e.target.checked })
                }
                className="h-5 w-5 rounded border-slate-300 text-sky-600"
              />
              <span className="text-sm font-semibold text-slate-700">
                {state.settings.shuffleQuestions ? '有効' : '無効'}
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* 学習履歴のバックアップ・復元 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <RefreshCw className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              学習履歴のバックアップ・復元
            </h2>
            <p className="text-xs text-slate-500">
              ブラウザのキャッシュ削除や端末移行に備え、正誤履歴・ブックマーク・模試結果をJSONで保存できます。
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportHistory}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Download className="h-4 w-4" />
            学習履歴をエクスポート (JSON)
          </button>

          <button
            type="button"
            onClick={() => historyInputRef.current?.click()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            学習履歴をインポート (復元)
          </button>
          <input
            ref={historyInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleHistoryFileChange}
            className="hidden"
          />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              学習履歴・模試記録を初期化する
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <span className="text-xs font-bold text-rose-900">
                本当にすべての学習履歴と模試記録を削除しますか？
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetHistory();
                  setConfirmReset(false);
                  setFeedback({
                    type: 'success',
                    message: '学習履歴と模試記録を初期化しました。',
                  });
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                はい、削除する
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                キャンセル
              </button>
            </div>
          )}
        </div>
      </section>

      {/* カスタム問題データのインポート */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            <FileJson className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              問題データのカスタムインポート
            </h2>
            <p className="text-xs text-slate-500">
              自作問題や法改正に対応した問題JSONを読み込んで、問題セットを追加・更新できます。
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <div className="text-slate-500">標準収録問題数</div>
            <div className="mt-0.5 text-base font-bold text-slate-900">
              {builtinCount}問
            </div>
          </div>
          <div>
            <div className="text-slate-500">読み込み済みカスタム問題</div>
            <div className="mt-0.5 text-base font-bold text-indigo-700">
              {state.customQuestions.length}問
            </div>
          </div>
          <div>
            <div className="text-slate-500">現在の合計利用問題数</div>
            <div className="mt-0.5 text-base font-bold text-slate-900">
              {activeTotalCount}問
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div className="text-xs font-bold text-slate-700">読み込み方式</div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                {
                  id: 'append',
                  title: '標準問題に追加・同ID上書き',
                  desc: '標準の問題を残したまま新しい問題を追加します（同じidは更新）。',
                },
                {
                  id: 'replace',
                  title: 'カスタム問題のみに置換',
                  desc: 'インポートした問題セットのみを出題対象にします。',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setImportMode(opt.id);
                  if (state.customQuestions.length > 0) {
                    onChangeCustomQuestionsMode(opt.id);
                  }
                }}
                className={`rounded-xl border p-3 text-left transition ${
                  importMode === opt.id
                    ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-600">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => questionsInputRef.current?.click()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Upload className="h-4 w-4" />
            問題JSONファイルを選択
          </button>
          <input
            ref={questionsInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleQuestionsFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            JSONテキストを直接貼り付け
          </button>

          <button
            type="button"
            onClick={() =>
              downloadJsonFile('questions-template.json', SAMPLE_QUESTION_TEMPLATE)
            }
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-4 w-4" />
            テンプレートJSONを入手
          </button>

          {state.customQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClearCustomQuestions();
                setFeedback({
                  type: 'success',
                  message: 'カスタム問題をクリアし、標準収録問題のみに戻しました。',
                });
              }}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              カスタム問題を削除
            </button>
          )}
        </div>

        {showPasteBox && (
          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="block text-xs font-bold text-slate-700">
              問題JSONを貼り付け（`[...]` または `{'{ "questions": [...] }'}` 形式）
            </label>
            <textarea
              value={jsonPasteText}
              onChange={(e) => setJsonPasteText(e.target.value)}
              rows={6}
              placeholder='{"questions": [{"id": "custom-1", "subject": "law_general", ...}]}'
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => processQuestionsText(jsonPasteText)}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                このJSONを読み込む
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
          <span className="font-bold text-slate-800">subject に指定可能な値：</span>
          <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">
            law_hazardous
          </code>
          <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">
            law_general
          </code>
          <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">
            hygiene_hazardous
          </code>
          <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">
            hygiene_general
          </code>
          <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-[11px] ring-1 ring-slate-200">
            physiology
          </code>
        </div>
      </section>
    </div>
  );
}
