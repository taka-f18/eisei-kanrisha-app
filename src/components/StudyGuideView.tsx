import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ArrowRight, BookOpen, Eye, EyeOff } from 'lucide-react';
import { SUBJECT_META } from '../constants/examMeta';
import { STUDY_GUIDES, STUDY_GUIDE_SUBJECTS } from '../data/studyGuides';
import type { StudyGuideSubject } from '../data/studyGuides';
import type { SubjectId } from '../types/exam';

interface StudyGuideViewProps {
  completedIds: readonly string[];
  availableQuizSubjects: ReadonlySet<SubjectId>;
  onSetCompleted: (id: string, completed: boolean) => void;
  onStartQuiz: (subject: SubjectId) => void;
}

function RecallTerm({ children, masked }: { children: string; masked: boolean }) {
  const [revealed, setRevealed] = useState(false);

  if (!masked) {
    return <mark className="rounded-sm bg-rose-50 px-0.5 font-semibold text-rose-800">{children}</mark>;
  }

  return (
    <button
      type="button"
      aria-label={revealed ? `${children}を隠す` : '隠した要点を表示'}
      aria-expanded={revealed}
      onClick={() => setRevealed((current) => !current)}
      className={`inline rounded-sm px-1 py-0.5 font-semibold break-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${revealed ? 'bg-rose-50 text-rose-800' : 'bg-rose-800 text-rose-800'}`}
    >
      <span aria-hidden={!revealed} className={revealed ? undefined : 'invisible'}>{children}</span>
    </button>
  );
}

function StudyText({ text, masked }: { text: string; masked: boolean }) {
  const content: ReactNode[] = text.split(/【([^】]+)】/g).map((part, index) =>
    index % 2 === 0 ? part : <RecallTerm key={`${index}-${masked}`} masked={masked}>{part}</RecallTerm>,
  );
  return <>{content}</>;
}

export function StudyGuideView({
  completedIds,
  availableQuizSubjects,
  onSetCompleted,
  onStartQuiz,
}: StudyGuideViewProps) {
  const [subject, setSubject] = useState<StudyGuideSubject>(STUDY_GUIDE_SUBJECTS[0]);
  const [masked, setMasked] = useState(false);
  const units = STUDY_GUIDES[subject];
  const readCount = units.filter((unit) => completedIds.includes(unit.id)).length;
  const percent = Math.round((readCount / units.length) * 100);
  const canStartQuiz = availableQuizSubjects.has(subject);

  const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = STUDY_GUIDE_SUBJECTS.length;
    let targetIndex: number;
    switch (event.key) {
      case 'ArrowLeft': targetIndex = (index + count - 1) % count; break;
      case 'ArrowRight': targetIndex = (index + 1) % count; break;
      case 'Home': targetIndex = 0; break;
      case 'End': targetIndex = count - 1; break;
      default: return;
    }
    event.preventDefault();
    const target = STUDY_GUIDE_SUBJECTS[targetIndex];
    setSubject(target);
    document.getElementById(`guide-tab-${target}`)?.focus();
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-sky-700">第二種 衛生管理者 要点まとめ</p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              <BookOpen className="h-6 w-6 text-sky-700" aria-hidden="true" />
              基礎テキスト
            </h1>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={masked}
            onClick={() => setMasked((current) => !current)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${masked ? 'border-rose-300 bg-rose-100 text-rose-900' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'}`}
          >
            {masked ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            暗記モード
          </button>
        </div>
        {masked && <p className="mt-2 text-sm text-rose-800">隠した要点をタップすると表示・非表示を切り替えられます。</p>}

        <div role="tablist" aria-label="基礎テキストの科目" className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1.5 sm:gap-2">
          {STUDY_GUIDE_SUBJECTS.map((id, index) => {
            const active = id === subject;
            const [label, scope] = SUBJECT_META[id].shortLabel.replace('］', '').split('［');
            return (
              <button
                key={id}
                id={`guide-tab-${id}`}
                type="button"
                role="tab"
                aria-label={SUBJECT_META[id].shortLabel}
                aria-selected={active}
                aria-controls={`guide-panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setSubject(id)}
                onKeyDown={(event) => handleTabKey(event, index)}
                className={`min-h-11 rounded-lg px-1 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-sky-700 sm:px-3 sm:text-sm ${active ? 'bg-white text-sky-800 shadow-xs ring-1 ring-sky-200' : 'text-slate-700 hover:bg-white/60'}`}
              >
                <span>{label}</span>
                {scope && (
                  <span className="block sm:inline">
                    <span className="hidden sm:inline">［</span>
                    {scope}
                    <span className="hidden sm:inline">］</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <label htmlFor="guide-progress" className="flex justify-between gap-2 text-sm font-semibold text-slate-700">
            科目の読了率
            <span aria-live="polite">{readCount} / {units.length}単元（{percent}%）</span>
          </label>
          <progress id="guide-progress" value={readCount} max={units.length} className="mt-2 block h-2.5 w-full overflow-hidden rounded-full bg-slate-100 accent-teal-700 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-teal-700 [&::-moz-progress-bar]:bg-teal-700" />
        </div>
      </section>

      {STUDY_GUIDE_SUBJECTS.map((id) => (
        <div key={id} id={`guide-panel-${id}`} role="tabpanel" aria-labelledby={`guide-tab-${id}`} hidden={id !== subject} className="space-y-4">
          {id === subject && units.map((unit) => {
            const completed = completedIds.includes(unit.id);
            return (
              <article key={unit.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6" aria-labelledby={`guide-heading-${unit.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <h2 id={`guide-heading-${unit.id}`} className="text-lg font-bold text-slate-900 sm:text-xl">{unit.title}</h2>
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-teal-800">
                    <input
                      type="checkbox"
                      checked={completed}
                      onChange={(event) => onSetCompleted(unit.id, event.currentTarget.checked)}
                      aria-label={`${unit.title}を読了（学習済み）`}
                      className="h-4 w-4 accent-teal-700"
                    />
                    読了（学習済み）
                  </label>
                </div>

                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-700 sm:text-base">
                  {unit.points.map((point) => (
                    <li key={point}><StudyText text={point} masked={masked} /></li>
                  ))}
                </ul>

                {unit.tables?.map((table) => (
                  <div key={table.title} className="mt-4 overflow-x-auto rounded-lg border border-slate-200" tabIndex={0} role="region" aria-label={table.title}>
                    <table className="w-full text-left text-sm leading-6 text-slate-700">
                      <caption className="bg-slate-50 px-3 py-2 text-left font-semibold text-slate-900">{table.title}</caption>
                      <thead className="border-y border-slate-200 bg-slate-50">
                        <tr>
                          {table.columns.map((column) => <th key={column} scope="col" className="px-3 py-2">{column}</th>)}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {table.rows.map(([label, ...cells]) => (
                          <tr key={label}>
                            <th scope="row" className="whitespace-nowrap px-3 py-2 align-top font-medium"><StudyText text={label} masked={masked} /></th>
                            {cells.map((cell, index) => (
                              <td key={table.columns[index + 1]} className="min-w-14 px-3 py-2 align-top"><StudyText text={cell} masked={masked} /></td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}

                {unit.sources && (
                  <ul aria-label="参照資料" className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-600">
                    {unit.sources.map(([label, href]) => (
                      <li key={href}><a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-sky-800">{label}</a></li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={!canStartQuiz}
                    onClick={() => onStartQuiz(subject)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-left text-sm font-semibold text-sky-800 ring-1 ring-sky-200 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    この科目の演習問題を解く
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  {!canStartQuiz && <p className="mt-2 text-sm text-slate-600">現在の問題セットにこの科目の演習問題がありません。</p>}
                </div>
              </article>
            );
          })}
        </div>
      ))}
    </div>
  );
}
