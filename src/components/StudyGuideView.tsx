import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ArrowRight, BookOpen, ChevronRight, Eye, EyeOff, Lightbulb, TriangleAlert } from 'lucide-react';
import { SUBJECT_META } from '../constants/examMeta';
import { CALCULATION_EXAMPLES, REVIEW_SHEETS } from '../data/studyGuideReview';
import { STUDY_GUIDES, STUDY_GUIDE_SUBJECTS } from '../data/studyGuides';
import type { StudyGuideExercise, StudyGuideSource, StudyGuideSubject, StudyGuideTable } from '../data/studyGuides';
import type { Question, SubjectId } from '../types/exam';
import type { SubjectQuizShortcut } from './QuizSessionView';

interface StudyGuideViewProps {
  completedIds: readonly string[];
  questions: readonly Question[];
  onSetCompleted: (id: string, completed: boolean) => void;
  onStartQuiz: (subject: SubjectId, topic?: SubjectQuizShortcut['topic']) => void;
}

const GUIDE_TABS = [...STUDY_GUIDE_SUBJECTS, 'review'] as const;
type GuideTab = (typeof GUIDE_TABS)[number];

const tabLabels: Record<GuideTab, string> = {
  law_general: '関係法令',
  hygiene_general: '労働衛生',
  physiology: '労働生理',
  review: '実践・総整理',
};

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

function ComparisonTable({ table, masked }: { table: StudyGuideTable; masked: boolean }) {
  const wide = table.columns.length > 2;
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200">
      <p className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900">
        {table.title}
        {wide && <span className="mt-0.5 block text-xs font-normal text-slate-600 lg:hidden">表は左右にスクロールできます。</span>}
      </p>
      <div className="max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-700" tabIndex={0} role="region" aria-label={table.title}>
        <table aria-label={table.title} className={'w-full text-left text-sm leading-6 text-slate-700 ' + (table.columns.length > 4 ? 'min-w-[40rem]' : wide ? 'min-w-[31rem]' : 'table-fixed')}>
          {!wide && <colgroup><col className="w-[34%]" /><col /></colgroup>}
          <thead className="border-b border-slate-200 bg-sky-50/80 text-sky-900">
            <tr>{table.columns.map((column) => <th key={column} scope="col" className="px-3 py-2 align-top">{column}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.rows.map(([label, ...cells]) => (
              <tr key={label} className="even:bg-slate-50/80">
                <th scope="row" className="px-3 py-2.5 align-top font-semibold text-slate-800 wrap-anywhere">
                  <StudyText text={label} masked={masked} />
                </th>
                {cells.map((cell, index) => (
                  <td key={table.columns[index + 1]} className={'px-3 py-2.5 align-top wrap-anywhere ' + (wide ? 'min-w-16' : '')}>
                    <StudyText text={cell} masked={masked} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SourceLinks({ sources }: { sources: StudyGuideSource[] }) {
  return (
    <details className="text-sm text-slate-600">
      <summary className="w-fit cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-sky-700">参照資料</summary>
      <ul className="mt-2 space-y-2 pl-4">
        {sources.map(([label, href]) => (
          <li key={href} className="list-disc"><a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-sky-800">{label}</a></li>
        ))}
      </ul>
    </details>
  );
}

function ExamTrap({ text, masked }: { text: string; masked: boolean }) {
  return (
    <aside className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950 sm:p-4">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
      <div className="min-w-0">
        <h3 className="text-sm font-bold">試験のひっかけ注意</h3>
        <p className="mt-1 text-sm leading-6"><StudyText text={text} masked={masked} /></p>
      </div>
    </aside>
  );
}

function ExerciseLink({ subject, title, exercise, questions, onStart }: {
  subject: SubjectId;
  title: string;
  exercise: StudyGuideExercise;
  questions: readonly Question[];
  onStart: StudyGuideViewProps['onStartQuiz'];
}) {
  const subjectQuestions = questions.filter((question) => question.subject === subject);
  const keywords = exercise.keywords.map((word) => word.normalize('NFKC').toLowerCase());
  const relatedIds = subjectQuestions.filter((question) => {
    if (question.source === 'builtin') return exercise.ids.includes(question.id);
    const searchable = [question.question, ...(question.tags ?? [])].join(' ').normalize('NFKC').toLowerCase();
    return keywords.some((keyword) => searchable.includes(keyword));
  }).map((question) => question.id);
  const hasRelated = relatedIds.length > 0;
  const hasQuestions = subjectQuestions.length > 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
      <p className="text-sm text-slate-600">
        {!hasQuestions ? '現在の問題セットにこの科目の問題はありません。' : hasRelated ? '関連問題 ' + relatedIds.length + '問' : '科目別の一問一答 ' + subjectQuestions.length + '問'}
      </p>
      <button
        type="button"
        disabled={!hasQuestions}
        onClick={() => onStart(subject, hasRelated ? { title, questionIds: relatedIds } : undefined)}
        className="inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-sky-700 px-3.5 py-2 text-left text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:w-auto"
      >
        この単元の関連問題を解く
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </div>
  );
}

const cardClass = 'min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:space-y-6 sm:p-6';

function TopicPicker({ label, titles, selected, onSelect }: {
  label: string;
  titles: string[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  return (
    <nav aria-label={label}>
      <ul className="grid min-w-0 grid-cols-2 gap-1.5 lg:grid-cols-1">
        {titles.map((title, index) => (
          <li key={title} className="min-w-0">
            <button
              type="button"
              aria-pressed={selected === index}
              onClick={() => onSelect(index)}
              className={'flex min-h-11 w-full items-center justify-between gap-1 rounded-lg border px-2 py-2 text-left text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700 sm:px-3 sm:text-sm ' +
                (selected === index ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')}
            >
              {title}
              <ChevronRight className="hidden h-4 w-4 shrink-0 lg:block" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ReviewPanel({ masked, questions, onStartQuiz }: {
  masked: boolean;
  questions: readonly Question[];
  onStartQuiz: StudyGuideViewProps['onStartQuiz'];
}) {
  const [showCalculations, setShowCalculations] = useState(true);
  const [index, setIndex] = useState(0);
  const example = CALCULATION_EXAMPLES[index];
  const sheet = REVIEW_SHEETS[index];
  const topics = showCalculations ? CALCULATION_EXAMPLES : REVIEW_SHEETS;

  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:self-start">
        <TopicPicker label="実践・総整理の種類" titles={['計算問題の解き方', '試験直前チートシート']} selected={showCalculations ? 0 : 1} onSelect={(choice) => {
          setShowCalculations(choice === 0);
          setIndex(0);
        }} />
        <TopicPicker label="実践・総整理の項目" titles={topics.map((item) => item.title)} selected={index} onSelect={setIndex} />
      </div>
      {showCalculations ? (
        <article key={example.title} className={cardClass} aria-labelledby="guide-review-heading">
          <div>
            <p className="text-sm font-semibold text-sky-800">計算問題の解き方</p>
            <h2 id="guide-review-heading" className="mt-1 text-xl font-bold text-slate-950 sm:text-2xl">{example.title}</h2>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-sm font-semibold leading-7 text-sky-950 sm:text-base">
            <StudyText text={example.formula} masked={masked} />
          </div>
          <section aria-labelledby="guide-example-heading">
            <h3 id="guide-example-heading" className="font-bold text-slate-900">例題</h3>
            <p className="mt-2 text-sm leading-7 text-slate-700 sm:text-base">{example.example}</p>
            <details className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 p-3.5">
              <summary className="cursor-pointer rounded text-sm font-bold text-teal-950 focus-visible:outline-2 focus-visible:outline-teal-700">解き方と答えを見る</summary>
              <ol className="mt-3 list-decimal space-y-2 border-t border-teal-200 py-3 pl-5 text-sm leading-7 text-slate-800">
                {example.steps.map((step) => <li key={step}><StudyText text={step} masked={masked} /></li>)}
              </ol>
              <p className="text-sm font-semibold leading-6 text-teal-950">答え　<StudyText text={example.answer} masked={masked} /></p>
            </details>
          </section>
          <ExamTrap text={example.warning} masked={masked} />
          <ExerciseLink {...example} questions={questions} onStart={onStartQuiz} />
        </article>
      ) : (
        <article key={sheet.title} className={cardClass} aria-labelledby="guide-review-heading">
          <div>
            <p className="text-sm font-semibold text-sky-800">試験直前チートシート</p>
            <h2 id="guide-review-heading" className="mt-1 text-xl font-bold text-slate-950 sm:text-2xl">{sheet.title}</h2>
          </div>
          <p className="text-sm leading-7 text-slate-700 sm:text-base"><StudyText text={sheet.summary} masked={masked} /></p>
          <ComparisonTable table={sheet.table} masked={masked} />
          <SourceLinks sources={sheet.sources} />
          <ExerciseLink {...sheet} questions={questions} onStart={onStartQuiz} />
        </article>
      )}
    </div>
  );
}

function SubjectGuide({ subject, masked, completedIds, questions, onSetCompleted, onStartQuiz }: StudyGuideViewProps & {
  subject: StudyGuideSubject;
  masked: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const units = STUDY_GUIDES[subject];
  const unit = units[selected];
  const readCount = units.filter((item) => completedIds.includes(item.id)).length;
  const completed = completedIds.includes(unit.id);

  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:self-start">
        <div>
          <label htmlFor="guide-progress" className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
            科目の読了率 <span aria-live="polite" className="whitespace-nowrap">{readCount} / {units.length}単元（{Math.round(100 * readCount / units.length)}%）</span>
          </label>
          <progress id="guide-progress" value={readCount} max={units.length} className="mt-2 block h-2.5 w-full overflow-hidden rounded-full bg-slate-100 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-teal-700 [&::-moz-progress-bar]:bg-teal-700" />
        </div>
        <TopicPicker label="単元を選ぶ" titles={units.map((item) => item.title)} selected={selected} onSelect={setSelected} />
      </div>
      <article key={unit.id} className={cardClass} aria-labelledby={'guide-heading-' + unit.id}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 id={'guide-heading-' + unit.id} className="min-w-0 text-xl font-bold text-slate-950 sm:text-2xl">{unit.title}</h2>
          <label className={'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold sm:text-sm ' +
            (completed ? 'border-teal-200 bg-teal-50 text-teal-900' : 'border-slate-200 text-slate-600')}>
            <input type="checkbox" checked={completed} onChange={(event) => onSetCompleted(unit.id, event.currentTarget.checked)}
              aria-label={unit.title + 'を読了（学習済み）'} className="h-4 w-4 accent-teal-700" />
            読了（学習済み）
          </label>
        </div>

        <section className="rounded-xl border border-sky-200 border-l-4 border-l-sky-600 bg-sky-50 p-3.5 sm:p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-sky-950">
            <Lightbulb className="h-4 w-4 text-sky-700" aria-hidden="true" />30秒でわかる要点
          </h3>
          <div className="mt-2 space-y-1.5 text-sm leading-7 text-slate-800 sm:text-base">
            {unit.summary.map((line) => <p key={line}><StudyText text={line} masked={masked} /></p>)}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-bold text-slate-900">なぜそうなる？</h3>
          {unit.explanations.map(([heading, body]) => (
            <div key={heading}>
              <h4 className="text-sm font-semibold text-slate-900">{heading}</h4>
              <p className="mt-1 text-sm leading-7 text-slate-700 sm:text-base"><StudyText text={body} masked={masked} /></p>
            </div>
          ))}
        </section>

        {unit.diagram && (
          <section className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 sm:p-4">
            <h3 className="font-bold text-teal-950">{unit.diagram.title}</h3>
            <ol className="mt-3 grid gap-2 sm:grid-cols-2">
              {unit.diagram.steps.map(([heading, body], index) => (
                <li key={heading} className="flex min-w-0 gap-2.5 rounded-lg border border-teal-100 bg-white p-2.5">
                  <span aria-hidden="true" className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-100 text-xs font-bold text-teal-900">{index + 1}</span>
                  <div className="min-w-0 text-sm leading-6">
                    <h4 className="font-semibold text-teal-950"><StudyText text={heading} masked={masked} /></h4>
                    <p className="text-slate-700"><StudyText text={body} masked={masked} /></p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {unit.tables.map((table) => <ComparisonTable key={table.title} table={table} masked={masked} />)}
        <ExamTrap text={unit.trap} masked={masked} />
        <SourceLinks sources={unit.sources} />
        <ExerciseLink subject={subject} title={unit.title} exercise={unit.exercise} questions={questions} onStart={onStartQuiz} />
      </article>
    </div>
  );
}

export function StudyGuideView(props: StudyGuideViewProps) {
  const [tab, setTab] = useState<GuideTab>(GUIDE_TABS[0]);
  const [masked, setMasked] = useState(false);

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = GUIDE_TABS.length;
    let targetIndex: number;
    switch (event.key) {
      case 'ArrowLeft': targetIndex = (index + count - 1) % count; break;
      case 'ArrowRight': targetIndex = (index + 1) % count; break;
      case 'Home': targetIndex = 0; break;
      case 'End': targetIndex = count - 1; break;
      default: return;
    }
    event.preventDefault();
    const target = GUIDE_TABS[targetIndex];
    setTab(target);
    document.getElementById('guide-tab-' + target)?.focus();
  }

  return (
    <div className="min-w-0 space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-800 sm:h-12 sm:w-12">
              <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-sky-800 sm:text-sm">第二種 衛生管理者</p>
              <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-3xl">基礎テキスト</h1>
            </div>
          </div>
          <button type="button" role="switch" aria-checked={masked} onClick={() => setMasked((value) => !value)}
            className={'inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 sm:px-3 sm:text-sm ' +
              (masked ? 'border-rose-300 bg-rose-100 text-rose-900' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100')}>
            {masked ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            暗記モード
          </button>
        </div>
        {masked && <p className="mt-2 text-xs leading-5 text-rose-900 sm:text-sm">赤く隠した要点は、タップすると表示・非表示を切り替えられます。</p>}
        <div role="tablist" aria-label="基礎テキストの科目と総整理" className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5 sm:grid-cols-4">
          {GUIDE_TABS.map((id, index) => (
            <button key={id} id={'guide-tab-' + id} type="button" role="tab"
              aria-label={id === 'review' ? tabLabels[id] : SUBJECT_META[id].shortLabel}
              aria-selected={tab === id} aria-controls={'guide-panel-' + id} tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)} onKeyDown={(event) => handleTabKey(event, index)}
              className={'min-h-11 rounded-lg px-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-sky-700 ' +
                (tab === id ? 'bg-white text-sky-900 shadow-xs ring-1 ring-sky-200' : 'text-slate-700 hover:bg-white/70')}>
              {tabLabels[id]}
            </button>
          ))}
        </div>
      </section>

      {GUIDE_TABS.map((id) => (
        <div key={id} id={'guide-panel-' + id} role="tabpanel" aria-labelledby={'guide-tab-' + id} hidden={id !== tab} className="min-w-0">
          {id === tab && (id === 'review' ? <ReviewPanel {...props} masked={masked} /> : <SubjectGuide {...props} subject={id} masked={masked} />)}
        </div>
      ))}
    </div>
  );
}
