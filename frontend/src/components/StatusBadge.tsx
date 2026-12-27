interface StatusBadgeProps {
  status?: string;
}

interface Tone {
  label: string;
  dot: string;
  text: string;
  bg: string;
  border: string;
}

const STATUS_TONES: Record<string, Tone> = {
  notice_period: {
    label: 'Notice Period',
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-50 dark:bg-amber-500/10',
    border: 'border-amber-200 dark:border-amber-500/30',
  },
  interview_scheduled: {
    label: 'Interview Scheduled',
    dot: 'bg-sky-500 dark:bg-slate-300',
    text: 'text-sky-700 dark:text-slate-300',
    bg: 'bg-sky-50 dark:bg-slate-800',
    border: 'border-sky-200 dark:border-slate-700',
  },
  offer_extended: {
    label: 'Offer Extended',
    dot: 'bg-violet-500',
    text: 'text-violet-700 dark:text-violet-300',
    bg: 'bg-violet-50 dark:bg-violet-500/10',
    border: 'border-violet-200 dark:border-violet-500/30',
  },
  joined: {
    label: 'Joined',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-500/10',
    border: 'border-emerald-200 dark:border-emerald-500/30',
  },
  rejected: {
    label: 'Rejected',
    dot: 'bg-red-500',
    text: 'text-red-700 dark:text-red-300',
    bg: 'bg-red-50 dark:bg-red-500/10',
    border: 'border-red-200 dark:border-red-500/30',
  },
  on_hold: {
    label: 'On Hold',
    dot: 'bg-slate-400',
    text: 'text-slate-600 dark:text-slate-400',
    bg: 'bg-slate-50 dark:bg-slate-800',
    border: 'border-slate-200 dark:border-slate-700',
  },
};

const FALLBACK_TONE: Tone = {
  label: '',
  dot: 'bg-slate-400',
  text: 'text-slate-600 dark:text-slate-400',
  bg: 'bg-slate-50 dark:bg-slate-800',
  border: 'border-slate-200 dark:border-slate-700',
};

const formatStatus = (status: string) =>
  status
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export function StatusBadge({ status }: StatusBadgeProps) {
  // Backend CHAR columns come back space-padded and may be in any case.
  const normalized = status?.trim().toLowerCase() ?? '';
  if (!normalized) return null;

  const tone = STATUS_TONES[normalized] ?? {
    ...FALLBACK_TONE,
    label: formatStatus(normalized),
  };

  return (
    <span
      title={tone.label}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${tone.bg} ${tone.border} ${tone.text}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      {tone.label}
    </span>
  );
}
