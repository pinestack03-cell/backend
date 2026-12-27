import { Check, Moon, ShieldCheck, Sun, UserCircle, UsersThree } from '@phosphor-icons/react';
import { Button, Panel } from './index';

export type AuthMode = 'admin' | 'candidate';

interface LandingPageProps {
  dark: boolean;
  onToggleDark: () => void;
  onSelect: (mode: AuthMode) => void;
}

const ADMIN_FEATURES = [
  'Search candidate records',
  'Review resumes and documents',
  'Create and update entries',
];

const CANDIDATE_FEATURES = [
  'View and update your profile',
  'Upload or replace your CV',
  'Track your current status',
];

function FeatureList({ items, tone }: { items: string[]; tone: 'blue' | 'slate' }) {
  return (
    <ul className="mt-3.5 flex-1 space-y-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-[13px] leading-snug text-slate-600 dark:text-slate-300">
          <Check
            size={14}
            weight="bold"
            className={`mt-0.5 shrink-0 ${
              tone === 'blue' ? 'text-blue-600 dark:text-slate-300' : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function LandingPage({ dark, onToggleDark, onSelect }: LandingPageProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200/70 px-4 dark:border-slate-800/70 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white dark:bg-slate-950">
            <UsersThree size={16} weight="fill" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">Globe1</span>
          <span className="hidden h-4 w-px bg-slate-200 dark:bg-slate-700 sm:block" />
          <span className="hidden text-[13px] text-slate-500 dark:text-slate-400 sm:block">Resume Management</span>
        </div>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={dark ? 'Light mode' : 'Dark mode'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:ring-slate-400/60 active:scale-[0.98]"
        >
          {dark ? <Sun size={16} weight="bold" /> : <Moon size={16} weight="bold" />}
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-2xl">
          <div className="auth-enter text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm dark:bg-slate-900 dark:ring-1 dark:ring-slate-700">
              <UsersThree size={22} weight="fill" />
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-[28px] sm:leading-tight">
              Resume Management
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Sign in as an administrator to manage candidate records, or as a candidate to view and update your
              profile and CV.
            </p>
          </div>

          <div className="auth-enter-late mt-8 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2">
            <Panel className="flex flex-col p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <ShieldCheck size={18} weight="bold" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Administrator</h2>
              </div>
              <FeatureList items={ADMIN_FEATURES} tone="blue" />
              <Button type="button" className="mt-4 w-full" onClick={() => onSelect('admin')}>
                Admin Login
              </Button>
            </Panel>

            <Panel className="flex flex-col p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <UserCircle size={18} weight="bold" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Candidate</h2>
              </div>
              <FeatureList items={CANDIDATE_FEATURES} tone="slate" />
              <Button type="button" variant="secondary" className="mt-4 w-full" onClick={() => onSelect('candidate')}>
                Candidate Login
              </Button>
            </Panel>
          </div>
        </div>
      </main>

      <footer className="pb-4 text-center text-xs text-slate-400 dark:text-slate-600">
        Internal tool · Globe1
      </footer>
    </div>
  );
}
