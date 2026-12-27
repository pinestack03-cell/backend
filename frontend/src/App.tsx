import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  Check,
  CheckCircle,
  CircleNotch,
  FileText,
  Plus,
} from '@phosphor-icons/react';
import {
  Button,
  CandidatePortal,
  ConfirmDialog,
  CvDropzone,
  DocumentPane,
  Field,
  Input,
  LandingPage,
  LoginView,
  Select,
  StatusBadge,
  Textarea,
  Toaster,
  TopNav,
  WorkspaceShell,
} from './components';
import type { AuthMode, CvPhase, DocumentMeta } from './components';
import { SearchView } from './components/SearchView';
import {
  useCandidateSearch,
  type CandidateRecord,
} from './hooks/useCandidateSearch';
import { API_URL, apiFetch, setUnauthorizedListener } from './utils/api';
import {
  clearSession,
  getSession,
  getToken,
  setSessionToken,
  type Session,
} from './utils/auth';
import { isPdfPath } from './utils/document';
import { STATUS_OPTIONS, formatSalary, formatShortDate, statusLabel } from './utils/status';
import { toast } from './utils/toast';
import { trimRecordStrings } from './utils/text';

type TabType = 'entry' | 'search';
type PhoneField = 'phone1' | 'phone2';

interface EntryForm {
  entryNo: string;
  entryDate: string;
  name: string;
  post: string;
  department: string;
  location: string;
  email: string;
  status: string;
  assignTo: string;
  phone1: string;
  phone2: string;
  experience: number | string;
  currentSalary: number | string;
  expectedSalary: number | string;
  remark: string;
}

interface EntryRecord {
  slNo?: number;
  entryNo?: string;
  datez?: string;
  phone1?: string;
  phone2?: string;
  name?: string;
  post?: string;
  department?: string;
  location?: string;
  email?: string;
  docPath?: string | null;
  experience?: number | string;
  currentSalary?: number | string;
  expectedSalary?: number | string;
  remark?: string;
  status?: string | null;
  assignTo?: string | null;
  empty?: boolean;
}

interface BaselineSnapshot {
  form: EntryForm;
  docPath: string | null;
}

interface PhoneFieldState {
  error: string;
  isValid: boolean;
  isChecking: boolean;
  touched: boolean;
}

interface PhoneErrors {
  phone1: PhoneFieldState;
  phone2: PhoneFieldState;
}

interface LocalPreview {
  url: string;
  isPdf: boolean;
}

interface ParsedCvData {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  post?: unknown;
  department?: unknown;
  location?: unknown;
  experience_years?: unknown;
  skills?: unknown;
  remarks?: unknown;
  error?: unknown;
}

const TABS = [
  { id: 'entry', label: 'Entry' },
  { id: 'search', label: 'Search' },
];

const ASSIGN_OPTIONS = [
  { value: 'hr_team', label: 'HR Team' },
  { value: 'admin', label: 'Admin' },
  { value: 'recruiter', label: 'Recruiter' },
  { value: 'hiring_manager', label: 'Hiring Manager' },
];

const MAX_LENGTHS: Record<string, number> = {
  name: 30,
  post: 50,
  department: 30,
  location: 30,
  email: 100,
  remark: 30,
};

const PHONE_LENGTH_ERROR = 'Phone number must be exactly 10 digits';
const PHONE_MATCH_ERROR = 'Alternate phone must be different from Phone 1';
const ACCEPTED_CV_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_CV_BYTES = 5 * 1024 * 1024;
const AI_FILLED_MS = 1800;
const SAVED_FLASH_MS = 2200;

function str(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function blankForm(): EntryForm {
  return {
    entryNo: '',
    entryDate: todayIso(),
    name: '',
    post: '',
    department: '',
    location: '',
    email: '',
    status: 'notice_period',
    assignTo: 'hr_team',
    phone1: '',
    phone2: '',
    experience: 0,
    currentSalary: 0,
    expectedSalary: 0,
    remark: '',
  };
}

function recordToForm(record: EntryRecord): EntryForm {
  return {
    entryNo: str(record.entryNo),
    entryDate: str(record.datez).slice(0, 10) || todayIso(),
    name: str(record.name),
    post: str(record.post),
    department: str(record.department),
    location: str(record.location),
    email: str(record.email),
    status: str(record.status),
    assignTo: str(record.assignTo),
    phone1: str(record.phone1),
    phone2: str(record.phone2),
    experience: Number(record.experience) || 0,
    currentSalary: Number(record.currentSalary) || 0,
    expectedSalary: Number(record.expectedSalary) || 0,
    remark: str(record.remark),
  };
}

/** Serialized shallow snapshot used to compare the live form with its saved baseline. */
function formSnapshot(form: EntryForm, docPath: string | null): string {
  return JSON.stringify([
    form.entryNo,
    form.entryDate,
    form.name,
    form.post,
    form.department,
    form.location,
    form.email,
    form.status,
    form.assignTo,
    form.phone1,
    form.phone2,
    Number(form.experience) || 0,
    Number(form.currentSalary) || 0,
    Number(form.expectedSalary) || 0,
    form.remark,
    docPath ?? null,
  ]);
}

function createEmptyPhoneErrors(): PhoneErrors {
  return {
    phone1: { error: '', isValid: false, isChecking: false, touched: false },
    phone2: { error: '', isValid: false, isChecking: false, touched: false },
  };
}

function validatePhoneError(which: PhoneField, value: string, otherValue: string): string {
  if (which === 'phone1') {
    return value.length > 0 && value.length !== 10 ? PHONE_LENGTH_ERROR : '';
  }
  if (value.length === 0) return '';
  if (value.length !== 10) return PHONE_LENGTH_ERROR;
  if (otherValue && value === otherValue) return PHONE_MATCH_ERROR;
  return '';
}

function validateCvFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (!ACCEPTED_CV_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'Unsupported file type. Upload a PDF, DOC or DOCX file.';
  }
  if (file.size > MAX_CV_BYTES) {
    return 'File is too large. The maximum size is 5 MB.';
  }
  return null;
}

function fileNameFromPath(path: string): string {
  return path.split('/').pop() || path;
}

function buildSalaryLabel(current?: number, expected?: number): string {
  const cur = formatSalary(current);
  const exp = formatSalary(expected);
  if (cur && exp) return `${cur} → ${exp}`;
  return cur || exp;
}

function FormSection({
  title,
  hint,
  children,
  gridClass = 'grid grid-cols-2 gap-x-3 gap-y-3.5',
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  gridClass?: string;
}) {
  return (
    <section className="mt-4 border-t border-slate-100 pt-3.5 first:mt-0 first:border-t-0 first:pt-0 dark:border-slate-800">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-500 dark:text-slate-400">
          {title}
        </h2>
        {hint && (
          <span className="truncate text-right text-[11px] text-slate-500 dark:text-slate-400">
            {hint}
          </span>
        )}
      </div>
      <div className={gridClass}>{children}</div>
    </section>
  );
}

function App() {
  const [dark, setDark] = useState(() => {
    const stored = window.localStorage.getItem('globe1-theme');
    if (stored === 'dark') return true;
    if (stored === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    window.localStorage.setItem('globe1-theme', dark ? 'dark' : 'light');
  }, [dark]);

  const [session, setSession] = useState<Session | null>(() => getSession());
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedListener(() => setSession(null));
    return () => setUnauthorizedListener(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const isOauthError = params.get('auth') === 'error';
    const message = params.get('message');
    if (token) {
      setSessionToken(token);
      setSession(getSession());
    }
    if (token || isOauthError) {
      window.history.replaceState({}, '', window.location.pathname);
      if (isOauthError) {
        setAuthMode('candidate');
        setOauthError(message || 'Google sign-in failed. Please try again.');
      }
    }
  }, []);

  const handleLogout = () => {
    clearSession();
    setSession(null);
    setAuthMode(null);
    setOauthError(null);
  };

  if (!session) {
    return (
      <>
        {authMode ? (
          <LoginView
            mode={authMode}
            dark={dark}
            onToggleDark={() => setDark((prev) => !prev)}
            onBack={() => {
              setAuthMode(null);
              setOauthError(null);
            }}
            onLogin={setSession}
            oauthError={oauthError}
          />
        ) : (
          <LandingPage
            dark={dark}
            onToggleDark={() => setDark((prev) => !prev)}
            onSelect={setAuthMode}
          />
        )}
        <Toaster />
      </>
    );
  }

  if (session.role === 'candidate') {
    return (
      <CandidatePortal
        dark={dark}
        onToggleDark={() => setDark((prev) => !prev)}
        onLogout={handleLogout}
      />
    );
  }

  // Admin workspace only mounts for admin sessions and remounts when the session token changes,
  // so no admin data is ever fetched unauthenticated and all state resets on logout/login.
  const adminKey = `admin:${getToken() ?? ''}`;

  return (
    <AdminWorkspace
      key={adminKey}
      dark={dark}
      onToggleDark={() => setDark((prev) => !prev)}
      onLogout={handleLogout}
    />
  );
}

interface AdminWorkspaceProps {
  dark: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

function AdminWorkspace({ dark, onToggleDark, onLogout }: AdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TabType>('entry');
  const [focusMode, setFocusMode] = useState(false);
  const [paneOpen, setPaneOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState<TabType | null>(null);

  const [formData, setFormData] = useState<EntryForm>(() => blankForm());
  const [baseline, setBaseline] = useState<BaselineSnapshot>(() => ({
    form: blankForm(),
    docPath: null,
  }));
  const [isEdit, setIsEdit] = useState(false);
  const [recordId, setRecordId] = useState<number | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(0);
  const [savedFlash, setSavedFlash] = useState(false);

  const [phoneErrors, setPhoneErrors] = useState<PhoneErrors>(() => createEmptyPhoneErrors());

  const [uploadedFilePath, setUploadedFilePath] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<LocalPreview | null>(null);
  const [cvPhase, setCvPhase] = useState<CvPhase>('idle');
  const [cvError, setCvError] = useState<string | null>(null);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [aiFilled, setAiFilled] = useState<string[]>([]);

  const formRef = useRef<EntryForm>(formData);
  const docPathRef = useRef<string | null>(null);
  const isEditRef = useRef(false);
  const recordIdRef = useRef<number | null>(null);
  const entrySessionRef = useRef(0);
  const cvFlowRef = useRef(0);
  const cvPhaseRef = useRef<CvPhase>('idle');
  const savingRef = useRef(false);
  const localPreviewRef = useRef<LocalPreview | null>(null);
  const lastFailedCvRef = useRef<{ file: File; extract: boolean } | null>(null);
  const aiFilledTimerRef = useRef<number | null>(null);
  const initRef = useRef(false);

  const aiInputRef = useRef<HTMLInputElement>(null);
  const plainInputRef = useRef<HTMLInputElement>(null);
  const phone1Ref = useRef<HTMLInputElement>(null);
  const phone2Ref = useRef<HTMLInputElement>(null);

  const search = useCandidateSearch({ enabled: true });

  const applyForm = (updater: (prev: EntryForm) => EntryForm) => {
    const next = updater(formRef.current);
    formRef.current = next;
    setFormData(next);
  };

  const setEditState = (nextIsEdit: boolean, nextRecordId: number | null) => {
    isEditRef.current = nextIsEdit;
    recordIdRef.current = nextRecordId;
    setIsEdit(nextIsEdit);
    setRecordId(nextRecordId);
  };

  const resetPhoneState = () => {
    setPhoneErrors(createEmptyPhoneErrors());
  };

  const clearAiFilled = () => {
    if (aiFilledTimerRef.current !== null) {
      window.clearTimeout(aiFilledTimerRef.current);
      aiFilledTimerRef.current = null;
    }
    setAiFilled((prev) => (prev.length ? [] : prev));
  };

  const markAiFilled = (fields: string[]) => {
    if (fields.length === 0) return;
    setAiFilled((prev) => Array.from(new Set([...prev, ...fields])));
    if (aiFilledTimerRef.current !== null) {
      window.clearTimeout(aiFilledTimerRef.current);
    }
    aiFilledTimerRef.current = window.setTimeout(() => {
      aiFilledTimerRef.current = null;
      setAiFilled([]);
    }, AI_FILLED_MS);
  };

  const clearLocalPreview = () => {
    const current = localPreviewRef.current;
    if (current) {
      URL.revokeObjectURL(current.url);
      localPreviewRef.current = null;
    }
    setLocalPreview(null);
  };

  const showLocalPreview = (file: File) => {
    const previous = localPreviewRef.current;
    if (previous) URL.revokeObjectURL(previous.url);
    const next: LocalPreview = {
      url: URL.createObjectURL(file),
      isPdf: isPdfPath(file.name),
    };
    localPreviewRef.current = next;
    setLocalPreview(next);
  };

  const resetCvState = () => {
    cvFlowRef.current += 1;
    clearLocalPreview();
    lastFailedCvRef.current = null;
    setCvError(null);
    setActiveFileName(null);
    cvPhaseRef.current = 'idle';
    setCvPhase('idle');
  };

  /** Applies a server record to the entry form and resets the dirty baseline. */
  const hydrateRecord = (record: EntryRecord) => {
    entrySessionRef.current += 1;
    const nextForm = recordToForm(record);
    const nextDocPath = str(record.docPath) || null;

    formRef.current = nextForm;
    setFormData(nextForm);
    docPathRef.current = nextDocPath;
    setUploadedFilePath(nextDocPath);
    resetCvState();
    resetPhoneState();
    clearAiFilled();
    setBaseline({ form: { ...nextForm }, docPath: nextDocPath });
  };

  const restoreBaseline = () => {
    entrySessionRef.current += 1;
    const nextForm = { ...baseline.form };
    formRef.current = nextForm;
    setFormData(nextForm);
    docPathRef.current = baseline.docPath;
    setUploadedFilePath(baseline.docPath);
    resetCvState();
    resetPhoneState();
    clearAiFilled();
  };

  const handleNewRecord = async () => {
    const session = ++entrySessionRef.current;
    const nextForm = blankForm();
    formRef.current = nextForm;
    setFormData(nextForm);
    docPathRef.current = null;
    setUploadedFilePath(null);
    resetCvState();
    resetPhoneState();
    clearAiFilled();
    setEditState(false, null);
    setBaseline({ form: { ...nextForm }, docPath: null });
    setSavedFlash(false);

    try {
      const response = await apiFetch(API_URL.resourcesNextEntry);
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const data = (await response.json()) as { nextEntryNo?: unknown } | null;
      if (session !== entrySessionRef.current) return;
      const nextEntryNo = data?.nextEntryNo != null ? String(data.nextEntryNo).trim() : '';
      if (!nextEntryNo) return;
      const withEntryNo: EntryForm = { ...formRef.current, entryNo: nextEntryNo };
      formRef.current = withEntryNo;
      setFormData(withEntryNo);
      setBaseline((prev) => ({
        form: { ...prev.form, entryNo: nextEntryNo },
        docPath: prev.docPath,
      }));
    } catch (error) {
      console.error('Get next entry error:', error);
    }
  };

  const loadLatestRecord = async () => {
    const session = ++entrySessionRef.current;
    setInitializing(true);
    try {
      const response = await apiFetch(API_URL.resourcesLatest);
      if (session !== entrySessionRef.current) return;
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const raw = (await response.json()) as unknown;
      if (session !== entrySessionRef.current) return;
      const data = trimRecordStrings(raw as Record<string, unknown>) as unknown as EntryRecord;
      if (data.empty) {
        await handleNewRecord();
        return;
      }
      hydrateRecord(data);
      setEditState(true, Number(data.slNo) || null);
      setSavedFlash(false);
    } catch (error) {
      console.error('Load latest error:', error);
      if (session === entrySessionRef.current) {
        toast.error('Could not load the latest record. Starting a new entry.');
        await handleNewRecord();
      }
    } finally {
      setInitializing(false);
    }
  };

  // Initial load: runs once per AdminWorkspace mount (admin session only).
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    void loadLatestRecord();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Revoke any blob URL and clear timers on unmount.
  useEffect(
    () => () => {
      if (localPreviewRef.current) {
        URL.revokeObjectURL(localPreviewRef.current.url);
        localPreviewRef.current = null;
      }
      if (aiFilledTimerRef.current !== null) {
        window.clearTimeout(aiFilledTimerRef.current);
        aiFilledTimerRef.current = null;
      }
    },
    [],
  );

  // "Saved" flash for ~2s after a successful save.
  useEffect(() => {
    if (savedTick === 0) return;
    setSavedFlash(true);
    const id = window.setTimeout(() => setSavedFlash(false), SAVED_FLASH_MS);
    return () => window.clearTimeout(id);
  }, [savedTick]);

  // Warn before leaving with unsaved changes.
  const isDirty =
    formSnapshot(formData, uploadedFilePath) !== formSnapshot(baseline.form, baseline.docPath);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    const maxLen = MAX_LENGTHS[name];
    const nextValue = maxLen ? value.slice(0, maxLen) : value;
    applyForm((prev) => ({ ...prev, [name]: nextValue }));
  };

  const verifyPhone = async (which: PhoneField, phone: string) => {
    const inputRef = which === 'phone1' ? phone1Ref : phone2Ref;
    if (!phone) {
      setPhoneErrors((prev) => ({
        ...prev,
        [which]: { ...prev[which], error: '', isValid: false, isChecking: false },
      }));
      return;
    }
    if (phone.length !== 10) {
      setPhoneErrors((prev) => ({
        ...prev,
        [which]: {
          ...prev[which],
          error: PHONE_LENGTH_ERROR,
          isValid: false,
          isChecking: false,
          touched: true,
        },
      }));
      return;
    }
    if (which === 'phone2' && formRef.current.phone1 && phone === formRef.current.phone1) {
      setPhoneErrors((prev) => ({
        ...prev,
        phone2: {
          ...prev.phone2,
          error: PHONE_MATCH_ERROR,
          isValid: false,
          isChecking: false,
          touched: true,
        },
      }));
      return;
    }

    setPhoneErrors((prev) => ({
      ...prev,
      [which]: { ...prev[which], isChecking: true, touched: true },
    }));

    let errorMessage: string | null = null;
    try {
      const response = await apiFetch(
        API_URL.checkPhone(phone, isEditRef.current ? recordIdRef.current ?? undefined : undefined),
      );
      if (!response.ok) {
        errorMessage = 'Could not verify this phone number. Try again.';
      } else {
        const result = (await response.json()) as {
          exists?: boolean;
          valid?: boolean;
          name?: unknown;
          NAME?: unknown;
          record?: { name?: unknown; NAME?: unknown } | null;
          error?: unknown;
        } | null;
        if (result?.exists) {
          const rawName = result.name ?? result.NAME ?? result.record?.name ?? result.record?.NAME;
          const dupName = typeof rawName === 'string' ? rawName.trim() : '';
          errorMessage = dupName
            ? `Phone already exists (Name: ${dupName})`
            : 'Phone number already exists';
        }
      }
    } catch {
      errorMessage = 'Could not verify this phone number. Try again.';
    }

    // Guard against stale responses: only apply if the field still holds the checked number.
    const inputValue = inputRef.current?.value;
    if (
      (inputValue !== undefined && inputValue !== phone) ||
      formRef.current[which] !== phone
    ) {
      return;
    }
    if (which === 'phone2' && formRef.current.phone1 === phone) {
      setPhoneErrors((prev) => ({
        ...prev,
        phone2: {
          ...prev.phone2,
          error: PHONE_MATCH_ERROR,
          isValid: false,
          isChecking: false,
          touched: true,
        },
      }));
      return;
    }
    if (errorMessage) {
      setPhoneErrors((prev) => ({
        ...prev,
        [which]: {
          ...prev[which],
          error: errorMessage,
          isValid: false,
          isChecking: false,
          touched: true,
        },
      }));
      return;
    }
    setPhoneErrors((prev) => ({
      ...prev,
      [which]: { ...prev[which], error: '', isValid: true, isChecking: false, touched: true },
    }));
  };

  const handlePhoneChange = (which: PhoneField, rawValue: string) => {
    const value = rawValue.replace(/\D/g, '').slice(0, 10);
    const nextForm: EntryForm = { ...formRef.current, [which]: value };
    const nextPhone1Error = validatePhoneError('phone1', nextForm.phone1, nextForm.phone2);
    const nextPhone2Error = validatePhoneError('phone2', nextForm.phone2, nextForm.phone1);
    applyForm(() => nextForm);
    setPhoneErrors((prev) => {
      const otherKey: PhoneField = which === 'phone1' ? 'phone2' : 'phone1';
      const otherNextError = otherKey === 'phone2' ? nextPhone2Error : nextPhone1Error;
      const otherErrorChanged = prev[otherKey].error !== otherNextError;
      return {
        phone1: {
          ...prev.phone1,
          error: nextPhone1Error,
          isValid: nextForm.phone1.length === 10 && nextPhone1Error === '',
          isChecking: which === 'phone1' ? false : prev.phone1.isChecking && !otherErrorChanged,
        },
        phone2: {
          ...prev.phone2,
          error: nextPhone2Error,
          isValid: nextForm.phone2 !== '' && nextForm.phone2.length === 10 && nextPhone2Error === '',
          isChecking: which === 'phone2' ? false : prev.phone2.isChecking && !otherErrorChanged,
        },
      };
    });
  };

  const handlePhone1Blur = () => {
    void verifyPhone('phone1', formRef.current.phone1);
  };

  const handlePhone2Blur = () => {
    void verifyPhone('phone2', formRef.current.phone2);
  };

  // Validity is always derived from the live form + phone errors, never stored separately.
  const phone1Valid =
    formData.phone1.length === 10 &&
    phoneErrors.phone1.error === '' &&
    !phoneErrors.phone1.isChecking;
  const phone2Valid =
    formData.phone2 === '' ||
    (formData.phone2.length === 10 &&
      phoneErrors.phone2.error === '' &&
      !phoneErrors.phone2.isChecking);
  const isFormValid = phone1Valid && phone2Valid;
  const canSave = isFormValid && !saving && !initializing && cvPhase === 'idle';

  /** Extracts the parsed CV payload and fills only fields that are currently empty. */
  const applyParsedCv = (data: ParsedCvData) => {
    const current = formRef.current;
    const next: EntryForm = { ...current };
    const filled: string[] = [];

    const assignText = (
      field: 'name' | 'post' | 'department' | 'location',
      raw: unknown,
      maxLen: number,
    ) => {
      if (current[field].trim() !== '') return;
      if (typeof raw !== 'string') return;
      const value = raw.trim().slice(0, maxLen);
      if (!value) return;
      next[field] = value;
      filled.push(field);
    };

    assignText('name', data.name, 30);
    assignText('post', data.post, 50);
    assignText('department', data.department, 30);
    assignText('location', data.location, 30);

    let phoneFilled = false;
    if (current.phone1.trim() === '') {
      const digits = String(data.phone ?? '').replace(/\D/g, '');
      if (digits) {
        next.phone1 = digits.slice(-10);
        filled.push('phone1');
        phoneFilled = true;
      }
    }

    const currentExperience = Number(current.experience) || 0;
    const extractedExperience = Number(data.experience_years);
    if (
      currentExperience === 0 &&
      Number.isFinite(extractedExperience) &&
      extractedExperience > 0
    ) {
      next.experience = Math.round(extractedExperience * 10) / 10;
      filled.push('experience');
    }

    if (current.remark.trim() === '') {
      const skills = Array.isArray(data.skills)
        ? data.skills.map((skill) => String(skill).trim()).filter(Boolean)
        : [];
      const remarkValue = skills.join(', ').slice(0, 30).trim();
      if (remarkValue) {
        next.remark = remarkValue;
        filled.push('remark');
      }
    }

    if (filled.length === 0) return;

    const nextPhone1Error = phoneFilled
      ? validatePhoneError('phone1', next.phone1, next.phone2)
      : null;
    const nextPhone2Error = phoneFilled
      ? validatePhoneError('phone2', next.phone2, next.phone1)
      : null;

    // flushSync so the phone input DOM reflects the extracted number before verification runs.
    flushSync(() => {
      formRef.current = next;
      setFormData(next);
      if (phoneFilled) {
        setPhoneErrors((prev) => ({
          ...prev,
          phone1: {
            error: nextPhone1Error ?? '',
            isValid: next.phone1.length === 10 && !nextPhone1Error,
            isChecking: false,
            touched: false,
          },
          phone2: {
            ...prev.phone2,
            error: nextPhone2Error ?? '',
            isValid:
              next.phone2 !== '' && next.phone2.length === 10 && !nextPhone2Error,
            isChecking: prev.phone2.isChecking && prev.phone2.error === nextPhone2Error,
          },
        }));
      }
    });
    markAiFilled(filled);

    if (phoneFilled && next.phone1.length === 10 && !nextPhone1Error) {
      void verifyPhone('phone1', next.phone1);
    }
    toast.info('CV extracted — review the fields before saving');
  };

  const uploadCvFile = async (file: File): Promise<{ docPath: string } | { error: string }> => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const response = await apiFetch(API_URL.resourcesUpload, { method: 'POST', body: fd });
      const data = (await response.json().catch(() => null)) as {
        success?: boolean;
        docPath?: unknown;
        error?: unknown;
      } | null;
      if (!response.ok || !data?.success || typeof data.docPath !== 'string' || !data.docPath) {
        const message =
          (typeof data?.error === 'string' && data.error.trim()) || 'Failed to upload CV';
        return { error: message };
      }
      return { docPath: data.docPath };
    } catch {
      return { error: 'Failed to upload CV. Check your connection and try again.' };
    }
  };

  const runExtractFlow = async (file: File) => {
    if (cvPhaseRef.current !== 'idle') return;
    const validationError = validateCvFile(file);
    if (validationError) {
      lastFailedCvRef.current = null;
      setCvError(validationError);
      toast.error(validationError);
      return;
    }

    const flowId = ++cvFlowRef.current;
    lastFailedCvRef.current = { file, extract: true };
    setCvError(null);
    setActiveFileName(file.name);
    showLocalPreview(file);
    cvPhaseRef.current = 'uploading';
    setCvPhase('uploading');

    const upload = await uploadCvFile(file);
    if (flowId !== cvFlowRef.current) return;
    if ('error' in upload) {
      // Upload failed: drop the local preview, keep the previously attached document.
      clearLocalPreview();
      setActiveFileName(null);
      cvPhaseRef.current = 'idle';
      setCvPhase('idle');
      setCvError(upload.error);
      toast.error(upload.error);
      return;
    }

    // Upload succeeded: use the stored document and move on to AI extraction.
    docPathRef.current = upload.docPath;
    setUploadedFilePath(upload.docPath);
    clearLocalPreview();
    cvPhaseRef.current = 'extracting';
    setCvPhase('extracting');

    try {
      const parseFd = new FormData();
      parseFd.append('cv', file);
      const response = await apiFetch(API_URL.parseCV, { method: 'POST', body: parseFd });
      const data = (await response.json().catch(() => null)) as ParsedCvData | null;
      if (flowId !== cvFlowRef.current) return;
      const parseError =
        data && typeof data.error === 'string' && data.error.trim() ? data.error.trim() : '';
      if (!response.ok || !data || parseError) {
        const message =
          parseError || "Couldn't extract details from this CV. You can still fill the form manually.";
        setCvError(message);
        toast.error(message);
        return;
      }
      lastFailedCvRef.current = null;
      applyParsedCv(data);
    } catch (error) {
      if (flowId !== cvFlowRef.current) return;
      console.error('Parse CV error:', error);
      const message = "Couldn't extract details from this CV. Check your connection and try Retry.";
      setCvError(message);
      toast.error(message);
    } finally {
      if (flowId === cvFlowRef.current) {
        cvPhaseRef.current = 'idle';
        setCvPhase('idle');
        setActiveFileName(null);
      }
    }
  };

  const runPlainUpload = async (file: File) => {
    if (cvPhaseRef.current !== 'idle') return;
    const validationError = validateCvFile(file);
    if (validationError) {
      lastFailedCvRef.current = null;
      setCvError(validationError);
      toast.error(validationError);
      return;
    }

    const flowId = ++cvFlowRef.current;
    lastFailedCvRef.current = { file, extract: false };
    setCvError(null);
    setActiveFileName(file.name);
    showLocalPreview(file);
    cvPhaseRef.current = 'uploading';
    setCvPhase('uploading');

    const upload = await uploadCvFile(file);
    if (flowId !== cvFlowRef.current) return;
    if ('error' in upload) {
      clearLocalPreview();
      setActiveFileName(null);
      cvPhaseRef.current = 'idle';
      setCvPhase('idle');
      setCvError(upload.error);
      toast.error(upload.error);
      return;
    }

    lastFailedCvRef.current = null;
    docPathRef.current = upload.docPath;
    setUploadedFilePath(upload.docPath);
    clearLocalPreview();
    setActiveFileName(null);
    cvPhaseRef.current = 'idle';
    setCvPhase('idle');
    toast.success('CV uploaded');
  };

  const handleAiFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void runExtractFlow(file);
  };

  const handlePlainFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void runPlainUpload(file);
  };

  const handleCvRetry = () => {
    const failed = lastFailedCvRef.current;
    if (!failed) return;
    setCvError(null);
    if (failed.extract) void runExtractFlow(failed.file);
    else void runPlainUpload(failed.file);
  };

  const handleRemoveCv = () => {
    resetCvState();
    docPathRef.current = null;
    setUploadedFilePath(null);
  };

  const handleSubmit = async () => {
    if (savingRef.current || initializing) return;
    if (!isFormValid) {
      toast.error('Please fix the phone number errors before saving');
      if (formData.phone1.length !== 10 || phoneErrors.phone1.error) {
        phone1Ref.current?.focus();
      } else {
        phone2Ref.current?.focus();
      }
      return;
    }
    if (cvPhaseRef.current !== 'idle') {
      toast.info('Wait for the CV to finish processing before saving');
      return;
    }

    const form = formRef.current;
    const docPath = docPathRef.current;
    const wasEdit = isEdit;
    const currentId = recordId;
    const session = entrySessionRef.current;

    // PUT must carry every editable field so status/assignTo/email are never wiped.
    const payloadBase = {
      name: form.name,
      phone1: form.phone1,
      phone2: form.phone2,
      post: form.post,
      department: form.department,
      location: form.location,
      email: form.email,
      docPath,
      experience: Number(form.experience) || 0,
      currentSalary: Number(form.currentSalary) || 0,
      expectedSalary: Number(form.expectedSalary) || 0,
      remark: form.remark,
      status: form.status,
      assignTo: form.assignTo,
    };

    savingRef.current = true;
    setSaving(true);
    try {
      let response: Response;
      if (wasEdit && currentId !== null) {
        response = await apiFetch(API_URL.resourcesById(currentId), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBase),
        });
      } else {
        response = await apiFetch(API_URL.resources, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payloadBase, entryDate: form.entryDate }),
        });
      }

      const result = (await response.json().catch(() => null)) as {
        success?: boolean;
        error?: unknown;
        record?: unknown;
      } | null;
      if (!response.ok || !result?.success) {
        const serverError =
          typeof result?.error === 'string' && result.error.trim() ? result.error.trim() : '';
        toast.error(serverError || (wasEdit ? 'Update failed' : 'Save failed'));
        return;
      }
      if (session !== entrySessionRef.current) return;

      const createdRecord =
        !wasEdit && result.record && typeof result.record === 'object'
          ? (trimRecordStrings(result.record as Record<string, unknown>) as unknown as EntryRecord)
          : null;
      const createdId = createdRecord ? Number(createdRecord.slNo) : NaN;
      const targetId = wasEdit
        ? currentId
        : Number.isFinite(createdId) && createdId > 0
          ? createdId
          : null;

      let refreshed: EntryRecord | null = null;
      if (targetId !== null) {
        try {
          const refreshResponse = await apiFetch(API_URL.resourcesById(targetId));
          if (refreshResponse.ok) {
            const raw = (await refreshResponse.json()) as unknown;
            if (raw && typeof raw === 'object') {
              const candidate = trimRecordStrings(
                raw as Record<string, unknown>,
              ) as unknown as EntryRecord;
              // Ignore mismatched rows (e.g. mock servers that fall back to the first record).
              if (wasEdit || Number(candidate.slNo) === targetId) refreshed = candidate;
            }
          }
        } catch {
          refreshed = null;
        }
      }
      if (session !== entrySessionRef.current) return;

      let savedEntryNo = form.entryNo;
      if (refreshed) {
        hydrateRecord(refreshed);
        setEditState(true, Number(refreshed.slNo) || targetId);
        savedEntryNo = refreshed.entryNo || savedEntryNo;
      } else if (createdRecord) {
        hydrateRecord(createdRecord);
        setEditState(true, Number(createdRecord.slNo) || targetId);
        savedEntryNo = createdRecord.entryNo || savedEntryNo;
      } else {
        // Saved, but reloading the row failed — treat the submitted values as the new baseline.
        const persistedForm: EntryForm = { ...form };
        formRef.current = persistedForm;
        setFormData(persistedForm);
        docPathRef.current = docPath;
        setUploadedFilePath(docPath);
        setBaseline({ form: { ...persistedForm }, docPath });
        resetPhoneState();
        setCvError(null);
        if (targetId !== null) setEditState(true, targetId);
      }

      setSavedTick((tick) => tick + 1);
      toast.success(
        wasEdit
          ? 'Record updated'
          : savedEntryNo
            ? `Record saved · Entry #${savedEntryNo}`
            : 'Record saved',
      );
      search.refresh();
    } catch (error) {
      console.error('Submit error:', error);
      toast.error('Server error. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (savingRef.current) return;
    restoreBaseline();
    setSavedFlash(false);
  };

  const handleTabChange = (id: string) => {
    const nextTab: TabType = id === 'search' ? 'search' : 'entry';
    if (nextTab === activeTab) return;
    if (activeTab === 'entry' && nextTab === 'search' && isDirty) {
      setPendingTab(nextTab);
      return;
    }
    setPaneOpen(false);
    setActiveTab(nextTab);
  };

  const confirmDiscard = () => {
    restoreBaseline();
    setSavedFlash(false);
    if (pendingTab) setActiveTab(pendingTab);
    setPendingTab(null);
    setPaneOpen(false);
  };

  const handleRecordSelect = async (record: CandidateRecord) => {
    const session = ++entrySessionRef.current;
    try {
      const response = await apiFetch(API_URL.resourcesById(record.slNo));
      if (session !== entrySessionRef.current) return;
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const raw = (await response.json()) as unknown;
      if (session !== entrySessionRef.current) return;
      if (!raw || typeof raw !== 'object') throw new Error('Invalid record response');
      const data = trimRecordStrings(raw as Record<string, unknown>) as unknown as EntryRecord;
      hydrateRecord(data);
      setEditState(true, Number(data.slNo) || record.slNo);
      setSavedFlash(false);
      setPaneOpen(false);
      setActiveTab('entry');
    } catch (error) {
      if (session !== entrySessionRef.current) return;
      console.error('Error loading record:', error);
      toast.error('Could not load candidate details. Please try again.');
    }
  };

  // Escape (capture) closes the mobile document overlay.
  useEffect(() => {
    if (!paneOpen || pendingTab !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (window.innerWidth >= 1024) return;
      e.preventDefault();
      e.stopPropagation();
      setPaneOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [paneOpen, pendingTab]);

  // Keep the latest save handler reachable from the global shortcut listener.
  const saveHandlerRef = useRef(handleSubmit);
  useEffect(() => {
    saveHandlerRef.current = handleSubmit;
  });

  // Global shortcuts: Ctrl/Cmd+S saves the entry form, "\" toggles desktop focus mode.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's') {
        if (activeTab !== 'entry' || pendingTab !== null) return;
        e.preventDefault();
        if (canSave) void saveHandlerRef.current();
        return;
      }
      if (e.key === '\\' && !mod && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName ?? '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
          return;
        }
        if (window.innerWidth < 1024) return;
        e.preventDefault();
        setFocusMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, pendingTab, canSave]);

  const modKey =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform)
      ? '⌘'
      : 'Ctrl';
  const aiClass = (field: string, extra = '') =>
    [aiFilled.includes(field) ? 'ai-filled' : '', extra].filter(Boolean).join(' ');

  const attachedFileName = uploadedFilePath ? fileNameFromPath(uploadedFilePath) : null;
  const cvDisplayName = activeFileName ?? attachedFileName;

  const selected = search.selected;
  const selectedDocPath = selected?.docPath ?? '';
  const searchDocUrl = selectedDocPath ? API_URL.docUrl(selectedDocPath, getToken()) : null;
  const searchPreviewable = selectedDocPath ? isPdfPath(selectedDocPath) : true;

  const entryMeta: DocumentMeta[] = [];
  if (formData.entryNo.trim()) {
    entryMeta.push({ label: 'Entry', value: formData.entryNo.trim(), mono: true, showFrom: 'lg' });
  }
  const entryDateLabel = formatShortDate(formData.entryDate);
  if (entryDateLabel) {
    entryMeta.push({ label: 'Date', value: entryDateLabel, showFrom: 'xl' });
  }
  const experienceValue = Number(formData.experience) || 0;
  if (experienceValue > 0) {
    entryMeta.push({ label: 'Experience', value: `${experienceValue} yrs`, showFrom: '2xl' });
  }
  if (formData.location.trim()) {
    entryMeta.push({ label: 'Location', value: formData.location.trim(), showFrom: '2xl' });
  }
  const entrySalaryLabel = buildSalaryLabel(
    Number(formData.currentSalary) || 0,
    Number(formData.expectedSalary) || 0,
  );
  if (entrySalaryLabel) {
    entryMeta.push({ label: 'Salary', value: entrySalaryLabel, showFrom: '3xl' });
  }

  const entryDocUrl =
    localPreview?.url ??
    (uploadedFilePath ? API_URL.docUrl(uploadedFilePath, getToken()) : null);
  const entryPreviewable = localPreview
    ? localPreview.isPdf
    : uploadedFilePath
      ? isPdfPath(uploadedFilePath)
      : true;

  let entryEmptyTitle = 'No CV attached yet';
  let entryEmptyDescription =
    'Drop a PDF in the Resume section — it appears here instantly and AI Extract fills the form.';
  let entryEmptyAction: ReactNode = (
    <Button className="lg:hidden" size="sm" onClick={() => plainInputRef.current?.click()}>
      Upload CV
    </Button>
  );
  if (entryDocUrl && !entryPreviewable) {
    entryEmptyTitle = "Preview isn't available for this file type";
    entryEmptyDescription = 'Use Open to view or download the document.';
    entryEmptyAction = undefined;
  }

  const searchMeta: DocumentMeta[] = [];
  if (selected) {
    if (selected.entryNo) {
      searchMeta.push({ label: 'Entry', value: selected.entryNo, mono: true, showFrom: 'lg' });
    }
    const dateLabel = formatShortDate(selected.datez);
    if (dateLabel) searchMeta.push({ label: 'Date', value: dateLabel, showFrom: 'xl' });
    if (selected.experience) {
      searchMeta.push({ label: 'Experience', value: `${selected.experience} yrs`, showFrom: '2xl' });
    }
    if (selected.location) {
      searchMeta.push({ label: 'Location', value: selected.location, showFrom: '2xl' });
    }
    const salaryLabel = buildSalaryLabel(selected.currentSalary, selected.expectedSalary);
    if (salaryLabel) searchMeta.push({ label: 'Salary', value: salaryLabel, showFrom: '3xl' });
  }

  let searchEmptyTitle = 'Select a candidate';
  let searchEmptyDescription = 'Choose someone from the list to preview their CV.';
  let searchEmptyAction: ReactNode = undefined;
  if (selected) {
    if (!searchDocUrl) {
      searchEmptyTitle = 'No CV on file';
      searchEmptyDescription =
        'Attach a resume from the Edit form, or ask the candidate to upload one.';
      searchEmptyAction = (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void handleRecordSelect(selected);
          }}
        >
          Edit candidate
        </Button>
      );
    } else if (!searchPreviewable) {
      searchEmptyTitle = "Preview isn't available for this file type";
      searchEmptyDescription = 'Use Open to view or download the document.';
      searchEmptyAction = undefined;
    }
  }

  const entryPane = (
    <DocumentPane
      key="entry-pane"
      title={formData.name}
      fallbackTitle="Resume Preview"
      status={formData.status || undefined}
      meta={entryMeta}
      docUrl={entryDocUrl}
      previewable={entryPreviewable}
      loading={cvPhase === 'uploading' && !localPreview}
      onBack={() => setPaneOpen(false)}
      backLabel="Close"
      focusMode={focusMode}
      onToggleFocus={() => setFocusMode((prev) => !prev)}
      emptyIcon={<FileText size={22} />}
      emptyTitle={entryEmptyTitle}
      emptyDescription={entryEmptyDescription}
      emptyAction={entryEmptyAction}
    />
  );

  const searchPane = (
    <DocumentPane
      key="search-pane"
      title={selected?.name}
      fallbackTitle="Resume Preview"
      status={selected?.status || undefined}
      meta={searchMeta}
      docUrl={searchDocUrl}
      previewable={searchPreviewable}
      onEdit={
        selected
          ? () => {
              void handleRecordSelect(selected);
            }
          : undefined
      }
      nav={{
        onPrev: () => search.step(-1),
        onNext: () => search.step(1),
        canPrev: search.canPrev,
        canNext: search.canNext,
        position: selected ? search.position ?? undefined : undefined,
      }}
      onBack={() => setPaneOpen(false)}
      backLabel="Back"
      focusMode={focusMode}
      onToggleFocus={() => setFocusMode((prev) => !prev)}
      emptyIcon={<FileText size={22} />}
      emptyTitle={searchEmptyTitle}
      emptyDescription={searchEmptyDescription}
      emptyAction={searchEmptyAction}
    />
  );

  const entryPanel = (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">Candidate Entry</h1>
      {/* Hidden pickers driven by CvDropzone buttons */}
      <input
        ref={aiInputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        className="hidden"
        onChange={handleAiFileChange}
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={plainInputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        className="hidden"
        onChange={handlePlainFileChange}
        tabIndex={-1}
        aria-hidden="true"
      />

      <div
        role="region"
        aria-label="Candidate entry form"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 [scrollbar-gutter:stable] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/40 dark:focus-visible:ring-slate-400/40"
      >
        {/* Context strip */}
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 items-center rounded-md border border-slate-200 bg-slate-50 px-2 font-mono text-[11px] font-medium tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {formData.entryNo ? `#${formData.entryNo}` : 'New entry'}
          </span>
          {formData.status && <StatusBadge status={formData.status} />}
          <button
            type="button"
            onClick={() => {
              void handleNewRecord();
            }}
            disabled={saving || cvPhase !== 'idle'}
            title="Start a new candidate entry"
            className="ml-auto inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:pointer-events-none disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 dark:focus-visible:ring-slate-400/60"
          >
            <Plus size={12} weight="bold" />
            New
          </button>
        </div>

        {/* RESUME */}
        <FormSection title="Resume" hint="PDF, DOC or DOCX · up to 5 MB" gridClass="grid grid-cols-1">
          <CvDropzone
            fileName={cvDisplayName}
            phase={cvPhase}
            error={cvError}
            allowExtract
            onPickFile={(extract) => {
              if (cvPhaseRef.current !== 'idle') return;
              if (extract) aiInputRef.current?.click();
              else plainInputRef.current?.click();
            }}
            onDropFile={(file) => {
              void runExtractFlow(file);
            }}
            onReplace={() => plainInputRef.current?.click()}
            onReextract={() => aiInputRef.current?.click()}
            onRemove={handleRemoveCv}
            onPreview={() => setPaneOpen(true)}
            onRetry={cvError && lastFailedCvRef.current ? handleCvRetry : undefined}
          />
        </FormSection>

        {/* CANDIDATE */}
        <FormSection title="Candidate">
          <Field label="Name" htmlFor="name">
            <Input
              id="name"
              name="name"
              placeholder="Candidate name"
              value={formData.name}
              onChange={handleChange}
              maxLength={30}
              autoComplete="off"
              className={aiClass('name')}
            />
          </Field>
          <Field label="Post" htmlFor="post">
            <Input
              id="post"
              name="post"
              placeholder="e.g. Production Manager"
              value={formData.post}
              onChange={handleChange}
              maxLength={50}
              autoComplete="off"
              className={aiClass('post')}
            />
          </Field>
          <Field label="Department" htmlFor="department">
            <Input
              id="department"
              name="department"
              placeholder="e.g. Production"
              value={formData.department}
              onChange={handleChange}
              maxLength={30}
              autoComplete="off"
              className={aiClass('department')}
            />
          </Field>
          <Field label="Location" htmlFor="location">
            <Input
              id="location"
              name="location"
              placeholder="e.g. Moradabad"
              value={formData.location}
              onChange={handleChange}
              maxLength={30}
              autoComplete="off"
              className={aiClass('location')}
            />
          </Field>
        </FormSection>

        {/* CONTACT */}
        <FormSection title="Contact" hint="Phone 1 is required">
          <Field
            label="Phone 1"
            htmlFor="phone1"
            required
            error={phoneErrors.phone1.error || null}
            hint={
              phoneErrors.phone1.isChecking
                ? 'Checking…'
                : phoneErrors.phone1.touched && phoneErrors.phone1.isValid
                  ? 'Valid phone number'
                  : undefined
            }
          >
            <Input
              ref={phone1Ref}
              id="phone1"
              name="phone1"
              placeholder="10-digit number"
              value={formData.phone1}
              onChange={(e) => handlePhoneChange('phone1', e.target.value)}
              onBlur={handlePhone1Blur}
              maxLength={10}
              inputMode="numeric"
              autoComplete="off"
              className={aiClass('phone1', 'font-mono tabular-nums')}
              error={Boolean(phoneErrors.phone1.error)}
            />
          </Field>
          <Field
            label="Phone 2 (Optional)"
            htmlFor="phone2"
            error={phoneErrors.phone2.error || null}
            hint={
              phoneErrors.phone2.isChecking
                ? 'Checking…'
                : phoneErrors.phone2.touched && phoneErrors.phone2.isValid
                  ? 'Valid phone number'
                  : undefined
            }
          >
            <Input
              ref={phone2Ref}
              id="phone2"
              name="phone2"
              placeholder="10-digit number"
              value={formData.phone2}
              onChange={(e) => handlePhoneChange('phone2', e.target.value)}
              onBlur={handlePhone2Blur}
              maxLength={10}
              inputMode="numeric"
              autoComplete="off"
              className="font-mono tabular-nums"
              error={Boolean(phoneErrors.phone2.error)}
            />
          </Field>
          <Field
            label="Email"
            htmlFor="email"
            hint="Candidate's Google account email — used for candidate login"
            className="col-span-2"
          >
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="candidate@example.com"
              value={formData.email}
              onChange={handleChange}
              maxLength={100}
              autoComplete="off"
            />
          </Field>
        </FormSection>

        {/* EXPERIENCE & SALARY */}
        <FormSection title="Experience & Salary" gridClass="grid grid-cols-3 gap-x-2.5 gap-y-3.5">
          <Field label="Experience" htmlFor="experience">
            <Input
              id="experience"
              type="number"
              name="experience"
              min={0}
              placeholder="0"
              value={formData.experience}
              onChange={handleChange}
              trailing="yrs"
              className={aiClass('experience', 'no-spinner tabular-nums')}
            />
          </Field>
          <Field label="Current Salary" htmlFor="currentSalary">
            <Input
              id="currentSalary"
              type="number"
              name="currentSalary"
              min={0}
              placeholder="0"
              value={formData.currentSalary}
              onChange={handleChange}
              leading="₹"
              className="no-spinner tabular-nums"
            />
          </Field>
          <Field label="Expected Salary" htmlFor="expectedSalary">
            <Input
              id="expectedSalary"
              type="number"
              name="expectedSalary"
              min={0}
              placeholder="0"
              value={formData.expectedSalary}
              onChange={handleChange}
              leading="₹"
              className="no-spinner tabular-nums"
            />
          </Field>
        </FormSection>

        {/* TRACKING */}
        <FormSection title="Tracking">
          <Field label="Status" htmlFor="status">
            <Select id="status" name="status" value={formData.status} onChange={handleChange}>
              {formData.status === '' && <option value="">Not set</option>}
              {formData.status !== '' &&
                !STATUS_OPTIONS.some((option) => option.value === formData.status) && (
                  <option value={formData.status}>{statusLabel(formData.status)}</option>
                )}
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assign To" htmlFor="assignTo">
            <Select id="assignTo" name="assignTo" value={formData.assignTo} onChange={handleChange}>
              {formData.assignTo === '' && <option value="">Not assigned</option>}
              {formData.assignTo !== '' &&
                !ASSIGN_OPTIONS.some((option) => option.value === formData.assignTo) && (
                  <option value={formData.assignTo}>{formData.assignTo}</option>
                )}
              {ASSIGN_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Entry Date" htmlFor="entryDate">
            <Input
              id="entryDate"
              type="date"
              name="entryDate"
              value={formData.entryDate}
              onChange={handleChange}
              disabled={isEdit}
              title={isEdit ? 'Entry date is set when the record is created' : undefined}
              className="tabular-nums"
            />
          </Field>
          <Field label="Entry No" htmlFor="entryNo">
            <Input
              id="entryNo"
              name="entryNo"
              value={formData.entryNo}
              onChange={handleChange}
              disabled
              title="Entry number is assigned automatically"
              className="font-mono tabular-nums"
            />
          </Field>
        </FormSection>

        {/* NOTES */}
        <FormSection title="Notes" hint="Up to 30 characters" gridClass="grid grid-cols-1">
          <Field label="Remark" htmlFor="remark">
            <Textarea
              id="remark"
              name="remark"
              rows={2}
              maxLength={30}
              placeholder="Short note (e.g. Immediate joiner)"
              value={formData.remark}
              onChange={handleChange}
              className={aiClass('remark')}
            />
          </Field>
        </FormSection>
      </div>

      {/* STICKY SAVE BAR */}
      <div className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-h-5 min-w-0 flex-1 items-center gap-1.5 text-xs" aria-live="polite">
          {cvPhase !== 'idle' ? (
            <>
              <CircleNotch
                size={13}
                className="shrink-0 animate-spin text-blue-600 dark:text-slate-300"
              />
              <span className="truncate text-slate-500 dark:text-slate-400">
                {cvPhase === 'uploading' ? 'Uploading CV…' : 'Extracting with AI…'}
              </span>
            </>
          ) : saving ? (
            <>
              <CircleNotch
                size={13}
                className="shrink-0 animate-spin text-blue-600 dark:text-slate-300"
              />
              <span className="truncate text-slate-500 dark:text-slate-400">Saving…</span>
            </>
          ) : isDirty ? (
            <>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
              <span className="truncate font-medium text-amber-700 dark:text-amber-300">
                Unsaved changes
              </span>
            </>
          ) : savedFlash ? (
            <>
              <CheckCircle size={14} weight="fill" className="shrink-0 text-emerald-500" />
              <span className="truncate font-medium text-emerald-700 dark:text-emerald-400">
                Saved
              </span>
            </>
          ) : (
            <span className="truncate text-slate-500 dark:text-slate-400">
              {initializing ? 'Loading…' : isEdit ? `Editing #${formData.entryNo}` : 'New entry'}
            </span>
          )}
        </div>
        {isDirty && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCancel}
            disabled={saving || cvPhase !== 'idle'}
          >
            Cancel
          </Button>
        )}
        <Button
          size="sm"
          icon={
            saving ? (
              <CircleNotch size={14} className="animate-spin" />
            ) : (
              <Check size={14} weight="bold" />
            )
          }
          onClick={() => {
            void handleSubmit();
          }}
          disabled={!canSave}
          title={`${isEdit ? 'Update record' : 'Save record'} (${modKey}+S)`}
        >
          {saving ? 'Saving…' : isEdit ? 'Update' : 'Save'}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <WorkspaceShell
        topbar={
          <TopNav
            tabs={TABS}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            dark={dark}
            onToggleDark={onToggleDark}
            role="admin"
            onLogout={onLogout}
          />
        }
        pane={activeTab === 'entry' ? entryPane : searchPane}
        paneLabel={activeTab === 'entry' ? 'Resume preview' : 'Candidate resume preview'}
        paneOpen={paneOpen}
        onPaneOpenChange={setPaneOpen}
        focusMode={focusMode}
      >
        {activeTab === 'entry' ? (
          entryPanel
        ) : (
          <SearchView
            search={search}
            onEdit={(record) => {
              void handleRecordSelect(record);
            }}
            onOpenPane={() => setPaneOpen(true)}
            paneOpen={paneOpen}
            onClosePane={() => setPaneOpen(false)}
          />
        )}
      </WorkspaceShell>
      <Toaster />
      <ConfirmDialog
        open={pendingTab !== null}
        title="Discard unsaved changes?"
        message="You have unsaved changes in the entry form. Switching to Search will discard them."
        confirmLabel="Discard"
        onConfirm={confirmDiscard}
        onCancel={() => setPendingTab(null)}
      />
    </>
  );
}

export default App;
