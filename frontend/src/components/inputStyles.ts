export const inputBaseClass =
  'h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 ' +
  'placeholder:text-slate-500 outline-none transition-colors duration-150 ' +
  'hover:border-slate-400 ' +
  'focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 ' +
  'disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-600 disabled:placeholder:text-slate-400 disabled:hover:border-slate-200 ' +
  'dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-slate-600 ' +
  'dark:disabled:border-slate-800 dark:disabled:bg-slate-900 dark:disabled:text-slate-400 dark:disabled:placeholder:text-slate-500 dark:disabled:hover:border-slate-800';

export function inputErrorClass(error: boolean | undefined) {
  // `!` keeps the invalid border red across hover/dark-mode (the neutral hover and
  // dark border utilities are emitted later in Tailwind's stylesheet and would
  // otherwise win at equal specificity). Focus rules win via extra specificity.
  return error
    ? 'border-red-400! hover:border-red-400! focus:border-red-500! focus:ring-red-500/20 dark:focus:border-red-400! dark:focus:ring-red-400/25'
    : '';
}
