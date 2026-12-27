import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL, apiFetch } from '../utils/api';

export const SEARCH_PAGE_SIZE = 10;

export interface CandidateRecord {
  slNo: number;
  entryNo: string;
  datez: string;
  phone1: string;
  phone2: string;
  name: string;
  post: string;
  department: string;
  location: string;
  docPath?: string;
  experience?: number;
  currentSalary?: number;
  expectedSalary?: number;
  remark?: string;
  status?: string;
  assignTo?: string;
}

export interface CandidateFilters {
  phone1: string;
  phone2: string;
  post: string;
  department: string;
  location: string;
  assignTo: string;
}

export type CandidateFilterField = keyof CandidateFilters;

export const EMPTY_CANDIDATE_FILTERS: CandidateFilters = {
  phone1: '',
  phone2: '',
  post: '',
  department: '',
  location: '',
  assignTo: '',
};

export interface CandidateSearchPosition {
  /** Zero-based global index of the selected record across all pages. */
  index: number;
  total: number;
}

export interface CandidateSearchController {
  q: string;
  setQ: (value: string) => void;
  filters: CandidateFilters;
  setFilter: (field: CandidateFilterField, value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  page: number;
  setPage: (page: number) => void;
  records: CandidateRecord[];
  totalRecords: number;
  totalPages: number;
  selected: CandidateRecord | null;
  selectedIndex: number;
  position: CandidateSearchPosition | null;
  loading: 'initial' | 'refresh' | null;
  error: string | null;
  departments: string[];
  canPrev: boolean;
  canNext: boolean;
  activeFilterCount: number;
  hasAnyFilter: boolean;
  select: (record: CandidateRecord) => void;
  refresh: () => void;
  reset: () => void;
  submitNow: () => void;
  step: (delta: -1 | 1) => void;
}

interface QueryState {
  q: string;
  filters: CandidateFilters;
  status: string;
  page: number;
}

type SelectMode = 'first' | 'last' | 'preserve';

interface FetchOptions {
  query: QueryState;
  select: SelectMode;
}

const DEBOUNCE_MS = 300;

function toTrimmedString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function toFiniteNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Normalizes a raw search row (values may be space-padded strings or nulls). */
export function normalizeCandidateRecord(raw: unknown): CandidateRecord {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    slNo: toFiniteNumber(source.slNo),
    entryNo: toTrimmedString(source.entryNo),
    datez: toTrimmedString(source.datez),
    phone1: toTrimmedString(source.phone1),
    phone2: toTrimmedString(source.phone2),
    name: toTrimmedString(source.name),
    post: toTrimmedString(source.post),
    department: toTrimmedString(source.department),
    location: toTrimmedString(source.location),
    docPath: toTrimmedString(source.docPath) || undefined,
    experience: toFiniteNumber(source.experience),
    currentSalary: toFiniteNumber(source.currentSalary),
    expectedSalary: toFiniteNumber(source.expectedSalary),
    remark: toTrimmedString(source.remark),
    status: toTrimmedString(source.status),
    assignTo: toTrimmedString(source.assignTo),
  };
}

function buildSearchParams(query: QueryState): URLSearchParams {
  const params = new URLSearchParams();
  params.set('page', String(query.page));
  params.set('limit', String(SEARCH_PAGE_SIZE));

  const q = query.q.trim();
  if (q) {
    if (/^\d+$/.test(q) && q.length >= 3 && q.length <= 10) {
      params.set('phone1', q);
    } else {
      params.set('name', q);
    }
  }

  const { phone1, phone2, post, department, location, assignTo } = query.filters;
  if (phone1.trim()) params.set('phone1', phone1.trim());
  if (phone2.trim()) params.set('phone2', phone2.trim());
  if (post.trim()) params.set('post', post.trim());
  if (department.trim()) params.set('department', department.trim());
  if (location.trim()) params.set('location', location.trim());
  if (query.status.trim()) params.set('status', query.status.trim());
  if (assignTo.trim()) params.set('assignTo', assignTo.trim());

  // A quick phone query takes precedence over the advanced Phone 1 filter.
  if (q && /^\d+$/.test(q) && q.length >= 3 && q.length <= 10) {
    params.set('phone1', q);
  }

  return params;
}

function defaultQuery(): QueryState {
  return {
    q: '',
    filters: { ...EMPTY_CANDIDATE_FILTERS },
    status: '',
    page: 1,
  };
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown; message?: unknown } | null;
    if (body && typeof body.error === 'string' && body.error.trim()) return body.error.trim();
    if (body && typeof body.message === 'string' && body.message.trim()) return body.message.trim();
  } catch {
    // ignore malformed error bodies
  }
  return `Request failed (${response.status})`;
}

export function useCandidateSearch({ enabled }: { enabled: boolean }): CandidateSearchController {
  const [q, setQState] = useState('');
  const [filters, setFiltersState] = useState<CandidateFilters>(() => ({ ...EMPTY_CANDIDATE_FILTERS }));
  const [status, setStatusState] = useState('');
  const [page, setPageState] = useState(1);

  const [records, setRecords] = useState<CandidateRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPagesState] = useState(1);
  const [selected, setSelected] = useState<CandidateRecord | null>(null);
  const [loading, setLoading] = useState<'initial' | 'refresh' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);

  const enabledRef = useRef(enabled);
  const initializedRef = useRef(false);
  const queryRef = useRef<QueryState>(defaultQuery());
  const recordsRef = useRef<CandidateRecord[]>([]);
  const selectedSlNoRef = useRef<number | null>(null);
  const totalPagesRef = useRef(1);
  const loadingRef = useRef<'initial' | 'refresh' | null>(null);
  const errorRef = useRef<string | null>(null);
  const inFlightRef = useRef(false);
  const fetchIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  const pendingTextRef = useRef(false);

  const clearDebounce = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const response = await apiFetch(API_URL.departments);
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (!Array.isArray(data)) return;
      const names = data
        .map((item) => {
          if (typeof item === 'string') return item.trim();
          if (item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string') {
            return (item as { name: string }).name.trim();
          }
          return '';
        })
        .filter(Boolean);
      setDepartments(Array.from(new Set(names)));
    } catch {
      // Departments are a non-critical filter enhancement; ignore failures.
    }
  }, []);

  const runFetch = useCallback(async ({ query, select }: FetchOptions) => {
    if (!enabledRef.current) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++fetchIdRef.current;
    inFlightRef.current = true;

    const hadRecords = recordsRef.current.length > 0;
    const nextLoading: 'initial' | 'refresh' = hadRecords ? 'refresh' : 'initial';
    loadingRef.current = nextLoading;
    setLoading(nextLoading);
    errorRef.current = null;
    setError(null);

    const params = buildSearchParams(query);

    try {
      const response = await apiFetch(`${API_URL.resourcesSearch}?${params.toString()}`, {
        signal: controller.signal,
      });
      if (requestId !== fetchIdRef.current || !enabledRef.current) return;

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const data = (await response.json()) as {
        records?: unknown;
        total?: unknown;
        page?: unknown;
        totalPages?: unknown;
      } | null;
      if (requestId !== fetchIdRef.current || !enabledRef.current) return;

      const nextRecords = Array.isArray(data?.records)
        ? data.records.map((row) => normalizeCandidateRecord(row))
        : [];
      const nextTotalRecords = Math.max(0, toFiniteNumber(data?.total));
      const nextTotalPages = Math.max(1, Math.floor(toFiniteNumber(data?.totalPages)) || 1);
      const requestedPage = Math.max(1, Math.floor(toFiniteNumber(data?.page)) || query.page);

      // If the dataset shrank while we were on a high page, fall back to the last page.
      if (nextRecords.length === 0 && requestedPage > nextTotalPages) {
        const fallback = { ...queryRef.current, page: nextTotalPages };
        queryRef.current = fallback;
        setPageState(nextTotalPages);
        void runFetch({ query: fallback, select: 'first' });
        return;
      }

      const loadedPage = Math.min(requestedPage, nextTotalPages);
      recordsRef.current = nextRecords;
      setRecords(nextRecords);
      setTotalRecords(nextTotalRecords);
      totalPagesRef.current = nextTotalPages;
      setTotalPagesState(nextTotalPages);
      setPageState(loadedPage);
      // Keep the query ref's page in sync without touching newer q/filter edits.
      queryRef.current = { ...queryRef.current, page: loadedPage };

      let nextSelected: CandidateRecord | null = null;
      if (select === 'preserve') {
        const previousSlNo = selectedSlNoRef.current;
        nextSelected =
          (previousSlNo !== null
            ? nextRecords.find((record) => record.slNo === previousSlNo)
            : undefined) ??
          nextRecords[0] ??
          null;
      } else if (select === 'last') {
        nextSelected = nextRecords[nextRecords.length - 1] ?? null;
      } else {
        nextSelected = nextRecords[0] ?? null;
      }
      selectedSlNoRef.current = nextSelected ? nextSelected.slNo : null;
      setSelected(nextSelected);
    } catch (caught) {
      if (requestId !== fetchIdRef.current || !enabledRef.current) return;
      if (caught instanceof DOMException && caught.name === 'AbortError') return;
      const message =
        caught instanceof Error && caught.message && caught.message !== 'Failed to fetch'
          ? caught.message
          : 'Could not reach the server. Check your connection and try again.';
      errorRef.current = message;
      setError(message);
      // Keep the previous records/selection so a retry can restore them.
    } finally {
      if (requestId === fetchIdRef.current) {
        inFlightRef.current = false;
        loadingRef.current = null;
        setLoading(null);
      }
    }
  }, []);

  const scheduleDebounced = useCallback(() => {
    clearDebounce();
    if (!enabledRef.current) return;
    pendingTextRef.current = true;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pendingTextRef.current = false;
      if (!enabledRef.current) return;
      const next: QueryState = { ...queryRef.current, page: 1 };
      queryRef.current = next;
      setPageState(1);
      void runFetch({ query: next, select: 'first' });
    }, DEBOUNCE_MS);
  }, [clearDebounce, runFetch]);

  const setQ = useCallback(
    (value: string) => {
      queryRef.current = { ...queryRef.current, q: value };
      setQState(value);
      scheduleDebounced();
    },
    [scheduleDebounced],
  );

  const setFilter = useCallback(
    (field: CandidateFilterField, value: string) => {
      const nextFilters = { ...queryRef.current.filters, [field]: value };
      queryRef.current = { ...queryRef.current, filters: nextFilters };
      setFiltersState(nextFilters);

      if (field === 'department') {
        clearDebounce();
        pendingTextRef.current = false;
        if (!enabledRef.current) return;
        const next: QueryState = { ...queryRef.current, page: 1 };
        queryRef.current = next;
        setPageState(1);
        void runFetch({ query: next, select: 'first' });
        return;
      }
      scheduleDebounced();
    },
    [clearDebounce, runFetch, scheduleDebounced],
  );

  const setStatus = useCallback(
    (value: string) => {
      clearDebounce();
      pendingTextRef.current = false;
      const next: QueryState = { ...queryRef.current, status: value, page: 1 };
      queryRef.current = next;
      setStatusState(value);
      setPageState(1);
      if (!enabledRef.current) return;
      void runFetch({ query: next, select: 'first' });
    },
    [clearDebounce, runFetch],
  );

  const setPage = useCallback(
    (nextPage: number) => {
      const total = Math.max(1, totalPagesRef.current);
      const target = Number.isFinite(nextPage)
        ? Math.min(total, Math.max(1, Math.round(nextPage)))
        : 1;
      if (target === queryRef.current.page && !pendingTextRef.current) return;
      clearDebounce();
      pendingTextRef.current = false;
      const next: QueryState = { ...queryRef.current, page: target };
      queryRef.current = next;
      setPageState(target);
      if (!enabledRef.current) return;
      void runFetch({ query: next, select: 'first' });
    },
    [clearDebounce, runFetch],
  );

  const submitNow = useCallback(() => {
    clearDebounce();
    pendingTextRef.current = false;
    const next: QueryState = { ...queryRef.current, page: 1 };
    queryRef.current = next;
    setPageState(1);
    if (!enabledRef.current) return;
    void runFetch({ query: next, select: 'first' });
  }, [clearDebounce, runFetch]);

  const refresh = useCallback(() => {
    clearDebounce();
    const base = pendingTextRef.current
      ? { ...queryRef.current, page: 1 }
      : { ...queryRef.current };
    pendingTextRef.current = false;
    queryRef.current = base;
    setPageState(base.page);
    if (!enabledRef.current) return;
    void runFetch({ query: base, select: 'preserve' });
  }, [clearDebounce, runFetch]);

  const reset = useCallback(() => {
    clearDebounce();
    pendingTextRef.current = false;
    const next = defaultQuery();
    queryRef.current = next;
    setQState('');
    setFiltersState(next.filters);
    setStatusState('');
    setPageState(1);
    if (!enabledRef.current) return;
    void runFetch({ query: next, select: 'first' });
  }, [clearDebounce, runFetch]);

  const select = useCallback((record: CandidateRecord) => {
    selectedSlNoRef.current = record.slNo;
    setSelected(record);
  }, []);

  const step = useCallback(
    (delta: -1 | 1) => {
      const rows = recordsRef.current;
      if (rows.length === 0) return;
      const currentPage = queryRef.current.page;
      const lastPage = Math.max(1, totalPagesRef.current);
      const currentIndex = rows.findIndex((row) => row.slNo === selectedSlNoRef.current);
      const nextIndex =
        currentIndex === -1
          ? delta > 0
            ? 0
            : rows.length - 1
          : currentIndex + delta;

      if (nextIndex >= 0 && nextIndex < rows.length) {
        const next = rows[nextIndex];
        selectedSlNoRef.current = next.slNo;
        setSelected(next);
        return;
      }

      clearDebounce();
      pendingTextRef.current = false;

      if (delta > 0 && currentPage < lastPage) {
        const next: QueryState = { ...queryRef.current, page: currentPage + 1 };
        queryRef.current = next;
        setPageState(currentPage + 1);
        if (!enabledRef.current) return;
        void runFetch({ query: next, select: 'first' });
        return;
      }

      if (delta < 0 && currentPage > 1) {
        const next: QueryState = { ...queryRef.current, page: currentPage - 1 };
        queryRef.current = next;
        setPageState(currentPage - 1);
        if (!enabledRef.current) return;
        void runFetch({ query: next, select: 'last' });
      }
    },
    [clearDebounce, runFetch],
  );

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) {
      clearDebounce();
      pendingTextRef.current = false;
      if (inFlightRef.current) {
        abortRef.current?.abort();
        fetchIdRef.current += 1;
        inFlightRef.current = false;
        loadingRef.current = null;
        setLoading(null);
      }
      return;
    }

    if (!initializedRef.current) {
      initializedRef.current = true;
      void loadDepartments();
    }

    if (!inFlightRef.current && recordsRef.current.length === 0 && errorRef.current === null) {
      void runFetch({ query: { ...queryRef.current }, select: 'first' });
    }
  }, [enabled, clearDebounce, loadDepartments, runFetch]);

  useEffect(
    () => () => {
      clearDebounce();
    },
    [clearDebounce],
  );

  const selectedIndex = selected
    ? records.findIndex((record) => record.slNo === selected.slNo)
    : -1;
  const canPrev = records.length > 0 && (selectedIndex > 0 || page > 1);
  const canNext =
    records.length > 0 && (selectedIndex < records.length - 1 || page < totalPages);
  const position: CandidateSearchPosition | null =
    selected && selectedIndex >= 0
      ? { index: (page - 1) * SEARCH_PAGE_SIZE + selectedIndex, total: totalRecords }
      : null;
  const activeFilterCount =
    Object.values(filters).filter((value) => value.trim() !== '').length +
    (status.trim() !== '' ? 1 : 0);
  const hasAnyFilter = activeFilterCount > 0 || q.trim() !== '';

  return {
    q,
    setQ,
    filters,
    setFilter,
    status,
    setStatus,
    page,
    setPage,
    records,
    totalRecords,
    totalPages,
    selected,
    selectedIndex,
    position,
    loading,
    error,
    departments,
    canPrev,
    canNext,
    activeFilterCount,
    hasAnyFilter,
    select,
    refresh,
    reset,
    submitNow,
    step,
  };
}
