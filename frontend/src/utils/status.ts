export interface StatusOption {
  value: string;
  label: string;
}

/** Known candidate pipeline statuses (must match backend `cur_status` values). */
export const STATUS_OPTIONS: StatusOption[] = [
  { value: 'notice_period', label: 'Notice Period' },
  { value: 'interview_scheduled', label: 'Interview Scheduled' },
  { value: 'offer_extended', label: 'Offer Extended' },
  { value: 'joined', label: 'Joined' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'on_hold', label: 'On Hold' },
];

export function statusLabel(status?: string | null): string {
  if (!status) return '';
  const known = STATUS_OPTIONS.find((option) => option.value === status.toLowerCase());
  if (known) return known.label;
  return status
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Formats an Indian rupee amount without the currency symbol. */
export function formatSalaryValue(value?: number): string {
  if (!value || value === 0) return '';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
}

export function formatSalary(value?: number): string {
  const formatted = formatSalaryValue(value);
  return formatted ? `₹${formatted}` : '';
}

export function formatShortDate(dateString?: string): string {
  if (!dateString) return '';
  try {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}
