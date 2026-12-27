import { Moon, SignOut, Sun, UsersThree } from '@phosphor-icons/react';

interface TopNavProps {
  tabs: { id: string; label: string }[];
  activeTab: string;
  onTabChange: (id: string) => void;
  dark?: boolean;
  onToggleDark?: () => void;
  role?: 'admin' | 'candidate';
  onLogout?: () => void;
}

export function TopNav({ tabs, activeTab, onTabChange, dark, onToggleDark, role, onLogout }: TopNavProps) {
  // The header is its own @container; thresholds account for the px-2.5 padding
  // (content-box width = column width - 20px), so "Globe1" appears at ≥ ~350px
  // columns and the role pill at ≥ ~400px columns.
  return (
    <header className="@container flex h-12 shrink-0 items-center gap-1.5 border-b border-slate-200 bg-white px-2.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white dark:bg-slate-950">
          <UsersThree size={15} weight="fill" />
        </div>
        <span className="hidden text-sm font-semibold tracking-tight text-slate-900 @[330px]:inline dark:text-slate-100">
          Globe1
        </span>
      </div>

      {tabs.length > 0 && (
        <nav
          aria-label="Main navigation"
          className="ml-1 flex shrink-0 items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`h-7 rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:focus-visible:ring-slate-400/60 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {onToggleDark && (
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:ring-slate-400/60"
          >
            {dark ? <Sun size={16} weight="bold" /> : <Moon size={16} weight="bold" />}
          </button>
        )}
        <span className="hidden h-6 items-center rounded-full border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-600 @[380px]:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {role === 'candidate' ? 'Candidate' : 'Admin'}
        </span>
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:ring-slate-400/60"
          >
            <SignOut size={16} weight="bold" />
          </button>
        )}
      </div>
    </header>
  );
}
