import { useState, type ReactNode } from 'react';
import {
  ArrowSquareOut,
  ArrowsInSimple,
  ArrowsOutSimple,
  CaretLeft,
  CaretRight,
  FileText,
} from '@phosphor-icons/react';
import { StatusBadge } from './StatusBadge';
import { buildDocumentSrc } from '../utils/document';

export interface DocumentMeta {
  label: string;
  value: string;
  mono?: boolean;
  /** Container-query threshold at which this metadata item appears. Defaults to 'xl'. */
  showFrom?: 'lg' | 'xl' | '2xl' | '3xl';
}

export interface DocumentPaneNav {
  onPrev: () => void;
  onNext: () => void;
  canPrev: boolean;
  canNext: boolean;
  position?: { index: number; total: number };
}

export interface DocumentPaneProps {
  /** Candidate name (live form value or selected record). Falls back to `fallbackTitle` when empty. */
  title?: string;
  fallbackTitle?: string;
  status?: string | null;
  meta?: DocumentMeta[];
  /** Full document URL (including the auth token) — remote document or local blob URL. */
  docUrl?: string | null;
  /** Set false for non-PDF documents the browser cannot preview inline. Defaults to true. */
  previewable?: boolean;
  /** External loading flag (e.g. while the selected record is being fetched). */
  loading?: boolean;
  onEdit?: () => void;
  nav?: DocumentPaneNav;
  /** Mobile overlay only (< lg): shows a slim top bar with a Back/Close button. */
  onBack?: () => void;
  backLabel?: string;
  focusMode?: boolean;
  onToggleFocus?: () => void;
  emptyIcon?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  className?: string;
}

const META_VISIBILITY: Record<NonNullable<DocumentMeta['showFrom']>, string> = {
  lg: 'hidden @xl:inline-flex',
  xl: 'hidden @2xl:inline-flex',
  '2xl': 'hidden @3xl:inline-flex',
  '3xl': 'hidden @[1024px]:inline-flex',
};

const pillButtonClass =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:focus-visible:ring-slate-400/60';

export function DocumentPane({
  title,
  fallbackTitle = 'Resume Preview',
  status,
  meta = [],
  docUrl,
  previewable = true,
  loading = false,
  onEdit,
  nav,
  onBack,
  backLabel = 'Back',
  focusMode = false,
  onToggleFocus,
  emptyIcon,
  emptyTitle = 'No document available',
  emptyDescription = 'Upload a PDF or DOC to preview it here.',
  emptyAction,
  className = '',
}: DocumentPaneProps) {
  const displayTitle = title?.trim() || fallbackTitle;
  const hasTitle = Boolean(title?.trim());
  const canInlinePreview = Boolean(docUrl && previewable);
  const src = docUrl ? buildDocumentSrc(docUrl, previewable) : null;

  // Track which src has finished loading in the iframe so switching documents shows a clean wash.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const isLoadingDocument = Boolean(canInlinePreview && src && loadedSrc !== src) || (loading && Boolean(docUrl));

  return (
    <section
      aria-label="Resume preview"
      className={`@container relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 ${className}`}
    >
      {/* Mobile/tablet overlay top bar (< lg) — on desktop the PDF starts at viewport top y=0. */}
      {onBack && (
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-slate-200 bg-white pl-2 pr-2.5 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-[13px] font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <CaretLeft size={15} weight="bold" />
            {backLabel}
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h2
              className={`truncate text-sm font-semibold tracking-tight ${
                hasTitle ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
              }`}
              title={displayTitle}
            >
              {displayTitle}
            </h2>
            {status && <StatusBadge status={status} />}
          </div>
          {docUrl && (
            <a
              href={docUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open CV in new tab"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ArrowSquareOut size={16} weight="bold" />
            </a>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-8 shrink-0 items-center rounded-lg bg-blue-600 px-2.5 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-blue-700 dark:bg-slate-950 dark:hover:bg-slate-900"
            >
              Edit
            </button>
          )}
        </header>
      )}

      {/* Document surface — the iframe fills the entire pane from the very top (desktop). */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {canInlinePreview && src ? (
          <iframe
            key={src}
            src={src}
            title={`${displayTitle} — CV preview`}
            onLoad={() => setLoadedSrc(src)}
            className="preview-fade absolute inset-0 block h-full w-full border-0 bg-white"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center px-8 pb-24 pt-12 text-center lg:pb-20">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
              {emptyIcon ?? <FileText size={22} />}
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{emptyTitle}</p>
            <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              {emptyDescription}
            </p>
            {emptyAction && <div className="mt-4">{emptyAction}</div>}
          </div>
        )}

        {isLoadingDocument && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-slate-100 dark:bg-slate-950"
          >
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600 dark:border-slate-700 dark:border-t-slate-200" />
            <p className="text-[13px] text-slate-500 dark:text-slate-400">Opening CV…</p>
          </div>
        )}

        {/* Desktop floating controls (≥ lg). Never covers the native PDF toolbar at the top. */}
        {(docUrl || nav || onEdit || onToggleFocus) && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 hidden items-end justify-between gap-3 lg:flex">
            <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/95 py-1.5 pl-1.5 pr-3 shadow-lifted backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/95">
              {nav && (
                <>
                  <button
                    type="button"
                    aria-label="Previous candidate"
                    title="Previous candidate (↑)"
                    onClick={nav.onPrev}
                    disabled={!nav.canPrev}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:pointer-events-none disabled:opacity-35 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <CaretLeft size={14} weight="bold" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next candidate"
                    title="Next candidate (↓)"
                    onClick={nav.onNext}
                    disabled={!nav.canNext}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:pointer-events-none disabled:opacity-35 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <CaretRight size={14} weight="bold" />
                  </button>
                  <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
                </>
              )}
              <div className="flex min-w-0 items-baseline gap-2">
                <h2
                  className={`truncate text-[13px] font-semibold tracking-tight ${
                    hasTitle ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                  title={displayTitle}
                >
                  {displayTitle}
                </h2>
                {status && <StatusBadge status={status} />}
                {nav?.position && (
                  <span className="hidden shrink-0 font-mono text-[11px] tabular-nums text-slate-500 @xl:inline dark:text-slate-400">
                    {(nav.position.index + 1).toLocaleString('en-IN')}/{nav.position.total.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              {meta.length > 0 && (
                <dl className="ml-1 hidden min-w-0 items-center gap-x-3 overflow-hidden whitespace-nowrap pl-1 text-[11px] text-slate-500 @2xl:flex dark:text-slate-400">
                  {meta.map((item, index) => (
                    <div
                      key={`${item.label}-${index}`}
                      className={`${META_VISIBILITY[item.showFrom ?? 'xl']} min-w-0 items-center gap-1`}
                    >
                      <dt className="text-slate-500 dark:text-slate-400">{item.label}</dt>
                      <dd
                        className={`max-w-[18ch] truncate font-medium tabular-nums text-slate-700 dark:text-slate-200 ${
                          item.mono ? 'font-mono text-[11px]' : ''
                        }`}
                        title={item.value}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            <div className="pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-full border border-slate-200/80 bg-white/95 p-1 shadow-lifted backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/95">
              {docUrl && (
                <a
                  href={docUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open CV in new tab"
                  className={`${pillButtonClass} text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
                >
                  <ArrowSquareOut size={15} weight="bold" />
                  Open
                </a>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  title="Edit candidate (Enter)"
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full bg-blue-600 px-3 text-[13px] font-medium text-white shadow-sm transition-colors duration-150 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 focus-visible:ring-offset-1 active:scale-[0.98] dark:bg-slate-950 dark:hover:bg-slate-900 dark:focus-visible:ring-slate-400/60 dark:focus-visible:ring-offset-slate-900"
                >
                  Edit
                </button>
              )}
              {onToggleFocus && (
                <button
                  type="button"
                  onClick={onToggleFocus}
                  aria-label={focusMode ? 'Exit focus mode' : 'Focus document'}
                  aria-pressed={focusMode}
                  title={focusMode ? 'Exit focus mode (\\)' : 'Focus document (\\)'}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {focusMode ? (
                    <ArrowsInSimple size={15} weight="bold" />
                  ) : (
                    <ArrowsOutSimple size={15} weight="bold" />
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
