import {
  BarChart3,
  BookOpen,
  BookOpenText,
  ClipboardCheck,
  Database,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { EXAM_TYPE_META } from '../constants/examMeta';
import type { ExamType, StudyMode } from '../types/exam';

interface HeaderProps {
  activeMode: StudyMode;
  onChangeMode: (mode: StudyMode) => void;
  examType: ExamType;
  onChangeExamType: (type: ExamType) => void;
  weakCount: number;
  isExamLocked?: boolean;
}

const NAV_ITEMS: Array<{
  id: StudyMode;
  label: string;
  shortLabel: string;
  icon: typeof BarChart3;
}> = [
  { id: 'dashboard', label: 'ダッシュボード', shortLabel: 'ホーム', icon: BarChart3 },
  { id: 'study-guide', label: '基礎テキスト', shortLabel: 'テキスト', icon: BookOpenText },
  { id: 'subject', label: '科目別演習', shortLabel: '科目別', icon: BookOpen },
  { id: 'weakness', label: '弱点克服', shortLabel: '弱点', icon: Target },
  { id: 'mock', label: '模擬試験', shortLabel: '模試', icon: ClipboardCheck },
  { id: 'data', label: '設定・データ', shortLabel: '設定', icon: Database },
];

export function Header({
  activeMode,
  onChangeMode,
  examType,
  onChangeExamType,
  weakCount,
  isExamLocked = false,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => !isExamLocked && onChangeMode('dashboard')}
            disabled={isExamLocked}
            className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none disabled:cursor-default"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  衛生管理者 試験対策
                </span>
                <span className="hidden rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-200 sm:inline-block">
                  {EXAM_TYPE_META[examType].shortLabel}
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 min-[375px]:block">
                第一種・第二種 ブラウザ完結型学習アプリ
              </p>
            </div>
          </button>

          {/* 試験区分クイック切り替え */}
          <div
            className="flex shrink-0 items-center rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200/80"
            role="group"
            aria-label="試験区分切り替え"
          >
            {(['type1', 'type2'] as const).map((type) => {
              const active = examType === type;
              return (
                <button
                  key={type}
                  type="button"
                  disabled={isExamLocked}
                  onClick={() => onChangeExamType(type)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition sm:px-3 ${
                    active
                      ? 'bg-white text-sky-700 shadow-sm ring-1 ring-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  } disabled:opacity-60`}
                >
                  {EXAM_TYPE_META[type].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* PC・タブレット用ナビゲーション */}
        <nav
          className="mx-auto hidden max-w-5xl gap-1 px-4 pb-2 sm:flex"
          aria-label="メインメニュー"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isExamLocked && item.id !== activeMode}
                aria-current={active ? 'page' : undefined}
                onClick={() => onChangeMode(item.id)}
                className={`relative flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition lg:px-3.5 ${
                  active
                    ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.id === 'weakness' && weakCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                    {weakCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* スマホ用ボトムナビゲーション */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:hidden"
        aria-label="モバイルメニュー"
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isExamLocked && item.id !== activeMode}
                aria-current={active ? 'page' : undefined}
                onClick={() => onChangeMode(item.id)}
                aria-label={item.label}
                className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition ${
                  active ? 'text-sky-700' : 'text-slate-500'
                } disabled:opacity-40`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.id === 'weakness' && weakCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                      {weakCount > 99 ? '99+' : weakCount}
                    </span>
                  )}
                </div>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
