import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CaretLeft,
  CaretRight,
  CircleNotch,
  FileX,
  FunnelSimple,
  MagnifyingGlass,
  UsersThree,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Field, Input } from './Input';
import { Select } from './Select';
import { Skeleton } from './Skeleton';
import { StatusBadge } from './StatusBadge';
import {
  SEARCH_PAGE_SIZE,
  type CandidateFilterField,
  type CandidateRecord,
  type CandidateSearchController,
} from '../hooks/useCandidateSearch';
import { STATUS_OPTIONS, formatSalary } from '../utils/status';

export interface SearchViewProps {
  search: CandidateSearchController;
  onEdit: (record: CandidateRecord) => void;
  onOpenPane: () => void;
  paneOpen: boolean;
  onClosePane: () => void;
}

const FILTER_CHIPS: { field: CandidateFilterField; label: string }[] = [
  { field: 'phone1', label: 'Phone 1' },
  { field: 'phone2', label: 'Phone 2' },
  { field: 'post', label: 'Post' },
  { field: 'department', label: 'Department' },
  { field: 'location', label: 'Location' },
  { field: 'assignTo', label: 'Assigned To' },
];

const COMPACT_FIELD_CLASS =
  '[&_label]:text-xs [&_label]:font-medium [&_label]:text-slate-500 dark:[&_label]:text-slate-400';

const PAGER_BUTTON_CLASS =
  'inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:pointer-events-none disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-100 dark:focus-visible:ring-slate-400/60';

const LIST_HEADER_LABEL_CLASS =
  'text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-500 dark:text-slate-400';

export function SearchView({
  search,
  onEdit,
  onOpenPane,
  paneOpen,
  onClosePane,
}: SearchViewProps) {
  const [showFilters, setShowFilters] = useState(false);
  const [pageInput, setPageInput] = useState(() => String(search.page));
  const quickInputRef = useRef<HTMLInputElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);

  const {
    q,
    filters,
    status,
    page,
    records,
    totalRecords,
    totalPages,
    selected,
    loading,
    error,
    departments,
    canPrev,
    canNext,
    activeFilterCount,
    hasAnyFilter,
  } = search;

  const selectedSlNo = selected?.slNo;

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  // Reset scroll to the top whenever the result set changes (query/filter/page).
  useEffect(() => {
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [page, q, status, filters]);

  // Keep the selected row visible after click or keyboard stepping.
  useEffect(() => {
    if (selectedSlNo === undefined) return;
    const row = listScrollRef.current?.querySelector<HTMLElement>(
      `[data-slno="${selectedSlNo}"]`,
    );
    row?.scrollIntoView({ block: 'nearest' });
  }, [selectedSlNo]);

  const commitPageInput = useCallback(() => {
    const total = Math.max(1, totalPages);
    const parsed = parseInt(pageInput, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.min(total, Math.max(1, parsed))
      : page;
    setPageInput(String(clamped));
    if (clamped !== page) search.setPage(clamped);
  }, [pageInput, page, totalPages, search]);

  const handleClearAll = () => {
    search.reset();
  };

  const handleFilterEscape = useCallback(
    (value: string, clear: () => void, target: EventTarget | null) => {
      if (value) {
        clear();
      } else if (target instanceof HTMLElement) {
        target.blur();
      }
    },
    [],
  );

  const handleQuickSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      search.submitNow();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      handleFilterEscape(q, () => search.setQ(''), e.target);
    }
  };

  const handleFilterKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    value: string,
    clear: () => void,
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      search.submitNow();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      handleFilterEscape(value, clear, e.currentTarget);
    }
  };

  // Global keyboard shortcuts (ignored while typing in form controls).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable)
      ) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        quickInputRef.current?.focus();
        quickInputRef.current?.select();
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (showFilters) {
          setShowFilters(false);
        } else {
          setShowFilters(true);
          window.setTimeout(() => {
            document.getElementById('filter-phone1')?.focus();
          }, 0);
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === ']') {
        e.preventDefault();
        if (canNext) {
          search.step(1);
          onOpenPane();
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === '[') {
        e.preventDefault();
        if (canPrev) {
          search.step(-1);
          onOpenPane();
        }
        return;
      }

      if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        if (selected) {
          e.preventDefault();
          onEdit(selected);
        }
        return;
      }

      if (e.key === 'Escape') {
        if (paneOpen && window.innerWidth < 1024) {
          onClosePane();
          return;
        }
        if (showFilters) setShowFilters(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showFilters, paneOpen, canPrev, canNext, selected, search, onEdit, onOpenPane, onClosePane]);

  const activeChips = FILTER_CHIPS.filter(
    ({ field }) => filters[field].trim() !== '',
  ).map(({ field, label }) => ({
    field,
    label: `${label}: ${filters[field].trim()}`,
  }));

  const rangeStart = (page - 1) * SEARCH_PAGE_SIZE + 1;
  const rangeEnd = (page - 1) * SEARCH_PAGE_SIZE + records.length;
  const rangeLabel =
    totalRecords === 0
      ? loading === 'initial'
        ? 'Loading…'
        : '0 results'
      : records.length > 0
        ? `${rangeStart.toLocaleString('en-IN')}–${rangeEnd.toLocaleString('en-IN')} of ${totalRecords.toLocaleString('en-IN')}`
        : `${totalRecords.toLocaleString('en-IN')} results`;

  const liveText =
    loading === 'initial'
      ? 'Searching candidates…'
      : loading === 'refresh'
        ? 'Updating candidate results…'
        : error
          ? "Couldn't load candidates"
          : `${totalRecords.toLocaleString('en-IN')} candidate${totalRecords === 1 ? '' : 's'} found`;

  const isEmpty = records.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">Candidate Search</h1>
      {/* HEADER: quick search + status/filters toggle + collapsible advanced filters */}
      <div className="shrink-0 px-3 pb-2 pt-2.5">
        <div className="relative">
          <MagnifyingGlass
            size={15}
            weight="bold"
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            ref={quickInputRef}
            id="quick-search-input"
            type="text"
            value={q}
            onChange={(e) => search.setQ(e.target.value)}
            onKeyDown={handleQuickSearchKeyDown}
            placeholder="Search by name or phone…"
            autoComplete="off"
            spellCheck={false}
            aria-label="Search candidates by name or phone"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-14 text-sm text-slate-900 outline-none transition-colors duration-150 placeholder:text-slate-500 hover:border-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-slate-600"
          />
          <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
            {loading === 'refresh' && (
              <CircleNotch
                size={13}
                className="animate-spin text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
            )}
            {q ? (
              <button
                type="button"
                aria-label="Clear search"
                title="Clear search"
                onClick={() => {
                  search.setQ('');
                  quickInputRef.current?.focus();
                }}
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:ring-slate-400/60"
              >
                <X size={13} weight="bold" />
              </button>
            ) : (
              <kbd className="pointer-events-none hidden h-5 select-none items-center rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-[10px] font-medium text-slate-500 @[340px]:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                /
              </kbd>
            )}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <div className="w-[140px] shrink-0 [&_select]:h-8 [&_select]:text-[13px]">
            <Select
              id="search-status-filter"
              value={status}
              onChange={(e) => search.setStatus(e.target.value)}
              onKeyDown={(e) =>
                handleFilterKeyDown(e, status, () => search.setStatus(''))
              }
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            aria-expanded={showFilters}
            aria-controls="search-advanced-filters"
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:focus-visible:ring-slate-400/60 ${
              showFilters || activeFilterCount > 0
                ? 'border-slate-300 bg-slate-50 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
            }`}
          >
            <FunnelSimple size={14} weight="bold" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-1.5 py-px text-[10px] font-semibold tabular-nums text-blue-700 dark:border-slate-500/40 dark:bg-slate-500/20 dark:text-slate-300">
                {activeFilterCount} active
              </span>
            )}
          </button>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleClearAll}
              title="Clear search and all filters"
              className="ml-auto inline-flex h-8 shrink-0 items-center rounded-lg px-2 text-xs font-medium text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 dark:focus-visible:ring-slate-400/60"
            >
              Clear
            </button>
          )}
        </div>

        {/* COLLAPSIBLE ADVANCED FILTERS */}
        <div
          id="search-advanced-filters"
          inert={!showFilters || undefined}
          className={`grid transition-[grid-template-rows] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            showFilters ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              className={`pt-2.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                showFilters ? 'translate-y-0 opacity-100' : '-translate-y-1 opacity-0'
              }`}
            >
              <div className="grid grid-cols-2 gap-x-2.5 gap-y-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <Field label="Phone 1" htmlFor="filter-phone1" className={COMPACT_FIELD_CLASS}>
                  <Input
                    id="filter-phone1"
                    type="text"
                    inputMode="numeric"
                    placeholder="10-digit number"
                    autoComplete="off"
                    value={filters.phone1}
                    onChange={(e) => search.setFilter('phone1', e.target.value)}
                    onKeyDown={(e) =>
                      handleFilterKeyDown(e, filters.phone1, () => search.setFilter('phone1', ''))
                    }
                    className="font-mono"
                  />
                </Field>
                <Field label="Phone 2" htmlFor="filter-phone2" className={COMPACT_FIELD_CLASS}>
                  <Input
                    id="filter-phone2"
                    type="text"
                    inputMode="numeric"
                    placeholder="10-digit number"
                    autoComplete="off"
                    value={filters.phone2}
                    onChange={(e) => search.setFilter('phone2', e.target.value)}
                    onKeyDown={(e) =>
                      handleFilterKeyDown(e, filters.phone2, () => search.setFilter('phone2', ''))
                    }
                    className="font-mono"
                  />
                </Field>
                <Field label="Post" htmlFor="filter-post" className={COMPACT_FIELD_CLASS}>
                  <Input
                    id="filter-post"
                    type="text"
                    placeholder="e.g. manager"
                    autoComplete="off"
                    value={filters.post}
                    onChange={(e) => search.setFilter('post', e.target.value)}
                    onKeyDown={(e) =>
                      handleFilterKeyDown(e, filters.post, () => search.setFilter('post', ''))
                    }
                  />
                </Field>
                <Field label="Department" htmlFor="filter-department" className={COMPACT_FIELD_CLASS}>
                  <Select
                    id="filter-department"
                    value={filters.department}
                    onChange={(e) => search.setFilter('department', e.target.value)}
                    onKeyDown={(e) =>
                      handleFilterKeyDown(e, filters.department, () =>
                        search.setFilter('department', ''),
                      )
                    }
                  >
                    <option value="">All departments</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Location" htmlFor="filter-location" className={COMPACT_FIELD_CLASS}>
                  <Input
                    id="filter-location"
                    type="text"
                    placeholder="e.g. delhi"
                    autoComplete="off"
                    value={filters.location}
                    onChange={(e) => search.setFilter('location', e.target.value)}
                    onKeyDown={(e) =>
                      handleFilterKeyDown(e, filters.location, () =>
                        search.setFilter('location', ''),
                      )
                    }
                  />
                </Field>
                <Field label="Assigned To" htmlFor="filter-assignTo" className={COMPACT_FIELD_CLASS}>
                  <Input
                    id="filter-assignTo"
                    type="text"
                    placeholder="e.g. hr_team"
                    autoComplete="off"
                    value={filters.assignTo}
                    onChange={(e) => search.setFilter('assignTo', e.target.value)}
                    onKeyDown={(e) =>
                      handleFilterKeyDown(e, filters.assignTo, () =>
                        search.setFilter('assignTo', ''),
                      )
                    }
                  />
                </Field>
              </div>
            </div>
          </div>
        </div>

        {/* ACTIVE FILTER CHIPS (when the advanced panel is collapsed) */}
        {!showFilters && activeChips.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {activeChips.map(({ field, label }) => (
              <button
                key={field}
                type="button"
                onClick={() => search.setFilter(field, '')}
                title={`Remove ${label} filter`}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-slate-200 bg-slate-50 py-0.5 pl-2 pr-1 text-[11px] font-medium text-slate-600 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100 dark:focus-visible:ring-slate-400/60"
              >
                <span className="truncate">{label}</span>
                <X size={11} weight="bold" className="shrink-0 text-slate-400 dark:text-slate-500" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* LIST HEADER */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 px-3 pb-1.5 pt-2 dark:border-slate-800">
        <span className={LIST_HEADER_LABEL_CLASS}>Candidates</span>
        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          {rangeLabel}
        </span>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {liveText}
      </span>

      {/* SCROLLABLE LIST */}
      <div
        ref={listScrollRef}
        role="region"
        aria-label="Candidate results"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-gutter:stable] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/40 dark:focus-visible:ring-slate-400/40"
      >
        {error ? (
          <EmptyState
            icon={<WarningCircle size={22} />}
            title="Couldn't load candidates"
            description={error}
            action={
              <Button variant="secondary" size="sm" onClick={() => search.refresh()}>
                Retry
              </Button>
            }
          />
        ) : loading === 'initial' && isEmpty ? (
          <div className="space-y-1 px-0.5" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rounded-lg border border-transparent px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="mt-1.5 h-3 w-4/5" />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : isEmpty && hasAnyFilter ? (
          <EmptyState
            icon={<MagnifyingGlass size={22} />}
            title="No candidates match these filters"
            description="Try a different name, phone number, or clear the active filters."
            action={
              <Button variant="secondary" size="sm" onClick={handleClearAll}>
                Clear filters
              </Button>
            }
          />
        ) : isEmpty ? (
          <EmptyState
            icon={<UsersThree size={22} />}
            title="No candidates yet"
            description="Add the first candidate from the Entry tab."
          />
        ) : (
          <ul
            role="listbox"
            aria-label="Candidates"
            className={`space-y-1 px-0.5 ${
              loading === 'refresh' ? 'pointer-events-none opacity-60' : ''
            }`}
          >
            {records.map((record, index) => {
              const isSelected = selected?.slNo === record.slNo;
              const cur = formatSalary(record.currentSalary);
              const exp = formatSalary(record.expectedSalary);
              const subtitle =
                [record.post, record.department, record.location]
                  .filter(Boolean)
                  .join(' · ') || 'No role details';
              return (
                <li
                  key={record.slNo}
                  id={`candidate-${record.slNo}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-posinset={(page - 1) * SEARCH_PAGE_SIZE + index + 1}
                  aria-setsize={totalRecords}
                  data-slno={record.slNo}
                  onClick={() => {
                    search.select(record);
                    onOpenPane();
                  }}
                  onDoubleClick={() => {
                    search.select(record);
                    onEdit(record);
                  }}
                  title="Click to preview · double-click to edit"
                  className={`relative cursor-pointer rounded-lg border px-3 py-2 transition-colors duration-150 ${
                    isSelected
                      ? 'border-blue-500/60 bg-blue-50/70 dark:border-slate-600 dark:bg-slate-800/80'
                      : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700/80 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-blue-600 dark:bg-slate-300"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                      {record.name || 'Unnamed candidate'}
                    </span>
                    {record.status ? <StatusBadge status={record.status} /> : null}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {subtitle}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                      <span className="truncate">{record.phone1 || '—'}</span>
                      {record.phone2 && (
                        <span className="truncate text-slate-500 dark:text-slate-400">
                          {record.phone2}
                        </span>
                      )}
                      {!record.docPath && (
                        <span
                          title="No CV on file"
                          aria-label="No CV on file"
                          className="inline-flex shrink-0 items-center text-amber-600 dark:text-amber-400"
                        >
                          <FileX size={12} weight="bold" />
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {cur && exp ? (
                        <>
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {cur}
                          </span>
                          <span aria-hidden="true" className="mx-1 text-slate-400 dark:text-slate-500">
                            →
                          </span>
                          {exp}
                        </>
                      ) : (
                        <span>{cur || exp || '—'}</span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* PAGINATION FOOTER */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-t border-slate-200 px-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => search.setPage(page - 1)}
          disabled={page <= 1 || loading !== null}
          aria-label="Previous page"
          title="Previous page"
          className={PAGER_BUTTON_CLASS}
        >
          <CaretLeft size={13} weight="bold" />
          <span className="hidden @sm:inline">Prev</span>
        </button>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <input
            type="text"
            inputMode="numeric"
            aria-label="Page number"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitPageInput();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setPageInput(String(page));
                e.currentTarget.blur();
              }
            }}
            onBlur={commitPageInput}
            className="h-7 w-11 rounded-md border border-slate-200 bg-white text-center font-mono text-xs tabular-nums text-slate-700 outline-none transition-colors duration-150 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-slate-600"
          />
          <span className="whitespace-nowrap tabular-nums">of {totalPages}</span>
        </div>
        <button
          type="button"
          onClick={() => search.setPage(page + 1)}
          disabled={page >= totalPages || loading !== null}
          aria-label="Next page"
          title="Next page"
          className={PAGER_BUTTON_CLASS}
        >
          <span className="hidden @sm:inline">Next</span>
          <CaretRight size={13} weight="bold" />
        </button>
      </div>
    </div>
  );
}
