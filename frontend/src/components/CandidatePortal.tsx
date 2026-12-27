import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react';
import {
  ArrowClockwise,
  Check,
  CircleNotch,
  FileText,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  Button,
  CvDropzone,
  DocumentPane,
  Field,
  Input,
  Panel,
  Select,
  StatusBadge,
  Toaster,
  TopNav,
  WorkspaceShell,
} from './index';
import type { CvPhase } from './index';
import { API_URL, apiFetch } from '../utils/api';
import { getToken } from '../utils/auth';
import { isPdfPath } from '../utils/document';
import { STATUS_OPTIONS, formatShortDate, statusLabel } from '../utils/status';
import { trimRecordStrings } from '../utils/text';
import { toast } from '../utils/toast';

interface CandidateRecord {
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
  status?: string;
  email?: string;
}

interface ProfileForm {
  name: string;
  post: string;
  department: string;
  location: string;
  phone1: string;
  phone2: string;
  experience: number | string;
  currentSalary: number | string;
  expectedSalary: number | string;
  status: string;
}

interface Baseline {
  form: ProfileForm;
  filePath: string | null;
}

const EMPTY_FORM: ProfileForm = {
  name: '',
  post: '',
  department: '',
  location: '',
  phone1: '',
  phone2: '',
  experience: 0,
  currentSalary: 0,
  expectedSalary: 0,
  status: '',
};

const MAX_LENGTHS: Partial<Record<keyof ProfileForm, number>> = {
  name: 30,
  post: 50,
  department: 30,
  location: 30,
};

const CV_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_CV_BYTES = 5 * 1024 * 1024;
const PLACEHOLDER_PHONE = '0000000000';
const SAVED_FLASH_MS = 2000;

const fileNameFromPath = (path: string) => path.split('/').pop() || path;

const numberValue = (value: number | string): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formFromRecord = (data: CandidateRecord): ProfileForm => ({
  name: data.name || '',
  post: data.post || '',
  department: data.department || '',
  location: data.location || '',
  phone1: data.phone1 || '',
  phone2: data.phone2 || '',
  experience: data.experience ?? 0,
  currentSalary: data.currentSalary ?? 0,
  expectedSalary: data.expectedSalary ?? 0,
  status: data.status || '',
});

const formsEqual = (a: ProfileForm, b: ProfileForm): boolean =>
  a.name === b.name &&
  a.post === b.post &&
  a.department === b.department &&
  a.location === b.location &&
  a.phone1 === b.phone1 &&
  a.phone2 === b.phone2 &&
  a.status === b.status &&
  numberValue(a.experience) === numberValue(b.experience) &&
  numberValue(a.currentSalary) === numberValue(b.currentSalary) &&
  numberValue(a.expectedSalary) === numberValue(b.expectedSalary);

function applyField(prev: ProfileForm, name: string, value: string): ProfileForm {
  switch (name) {
    case 'name':
      return { ...prev, name: value };
    case 'post':
      return { ...prev, post: value };
    case 'department':
      return { ...prev, department: value };
    case 'location':
      return { ...prev, location: value };
    case 'experience':
      return { ...prev, experience: value };
    case 'currentSalary':
      return { ...prev, currentSalary: value };
    case 'expectedSalary':
      return { ...prev, expectedSalary: value };
    case 'status':
      return { ...prev, status: value };
    default:
      return prev;
  }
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
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-500 dark:text-slate-400">
          {title}
        </h2>
        {hint && <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">{hint}</span>}
      </div>
      <div className={`mt-2.5 ${gridClass}`}>{children}</div>
    </section>
  );
}

interface CandidatePortalProps {
  dark: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function CandidatePortal({ dark, onToggleDark, onLogout }: CandidatePortalProps) {
  const [record, setRecord] = useState<CandidateRecord | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formData, setFormData] = useState<ProfileForm>(EMPTY_FORM);
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [uploadedFilePath, setUploadedFilePath] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [phone1Error, setPhone1Error] = useState<string | null>(null);
  const [phone2Error, setPhone2Error] = useState<string | null>(null);

  const [cvPhase, setCvPhase] = useState<CvPhase>('idle');
  const [cvError, setCvError] = useState<string | null>(null);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<{ url: string; isPdf: boolean } | null>(null);

  const [paneOpen, setPaneOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  const cvInputRef = useRef<HTMLInputElement>(null);
  const phone1Ref = useRef<HTMLInputElement>(null);
  const phone2Ref = useRef<HTMLInputElement>(null);
  const localPreviewRef = useRef<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const applyRecord = useCallback((data: CandidateRecord) => {
    const nextForm = formFromRecord(data);
    const nextPath = data.docPath || null;
    setRecord(data);
    setFormData(nextForm);
    setUploadedFilePath(nextPath);
    setBaseline({ form: nextForm, filePath: nextPath });
    setPhone1Error(null);
    setPhone2Error(null);
    setCvError(null);
  }, []);

  const loadRecord = useCallback(async () => {
    setInitialLoading(true);
    setLoadError(null);
    try {
      const response = await apiFetch(API_URL.candidateMe);
      if (response.status === 404) {
        setLoadError('No candidate record is linked to this account.');
        return;
      }
      if (!response.ok) {
        setLoadError('Failed to load your profile. Please try again.');
        return;
      }
      let data: CandidateRecord;
      try {
        data = trimRecordStrings(await response.json());
      } catch {
        setLoadError('Unexpected server response. Please try again.');
        return;
      }
      applyRecord(data);
    } catch {
      setLoadError('Server error. Please try again.');
    } finally {
      setInitialLoading(false);
    }
  }, [applyRecord]);

  useEffect(() => {
    void loadRecord();
  }, [loadRecord]);

  // Revoke any outstanding blob URL and clear the "Saved" flash timer on unmount.
  useEffect(() => {
    return () => {
      if (localPreviewRef.current) {
        URL.revokeObjectURL(localPreviewRef.current);
        localPreviewRef.current = null;
      }
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
    };
  }, []);

  const flashSaved = useCallback(() => {
    setJustSaved(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      setJustSaved(false);
      savedTimerRef.current = null;
    }, SAVED_FLASH_MS);
  }, []);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const maxLen = MAX_LENGTHS[name as keyof ProfileForm];
    const nextValue = maxLen ? value.slice(0, maxLen) : value;
    setFormData((prev) => applyField(prev, name, nextValue));
  };

  const handlePhone1Change = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 10);
    setFormData((prev) => ({ ...prev, phone1: value }));
    setPhone1Error(value.length > 0 && value.length !== 10 ? 'Phone number must be exactly 10 digits' : null);
  };

  const handlePhone2Change = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 10);
    setFormData((prev) => ({ ...prev, phone2: value }));
    setPhone2Error(value.length > 0 && value.length !== 10 ? 'Phone number must be exactly 10 digits' : null);
  };

  const isFormValid = (): boolean => {
    if (formData.phone1.length !== 10 || phone1Error) return false;
    if (formData.phone2.length > 0 && (formData.phone2.length !== 10 || phone2Error)) return false;
    return true;
  };

  const isDirty = useMemo(() => {
    if (!baseline) return false;
    return !formsEqual(formData, baseline.form) || (uploadedFilePath ?? null) !== baseline.filePath;
  }, [baseline, formData, uploadedFilePath]);

  const canSave = isFormValid() && isDirty && !saving && cvPhase === 'idle';

  const handleCancel = () => {
    if (!baseline || saving || cvPhase !== 'idle') return;
    setFormData(baseline.form);
    setUploadedFilePath(baseline.filePath);
    setPhone1Error(null);
    setPhone2Error(null);
    setCvError(null);
  };

  const handleSave = useCallback(async () => {
    if (saving || cvPhase !== 'idle') return;

    if (formData.phone1.length !== 10) {
      setPhone1Error('Phone number must be exactly 10 digits');
      toast.error('Enter a valid 10-digit phone number for Phone 1.');
      return;
    }
    if (formData.phone2.length > 0 && formData.phone2.length !== 10) {
      setPhone2Error('Phone number must be exactly 10 digits');
      toast.error('Enter a valid 10-digit phone number for Phone 2, or leave it empty.');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      post: formData.post.trim(),
      department: formData.department.trim(),
      location: formData.location.trim(),
      phone1: formData.phone1,
      phone2: formData.phone2,
      experience: numberValue(formData.experience),
      currentSalary: numberValue(formData.currentSalary),
      expectedSalary: numberValue(formData.expectedSalary),
      status: formData.status,
    };

    setSaving(true);
    try {
      const response = await apiFetch(API_URL.candidateMe, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let result: { success?: boolean; error?: string } | null = null;
      try {
        result = (await response.json()) as { success?: boolean; error?: string };
      } catch {
        result = null;
      }

      if (response.ok && result?.success) {
        // Keep the UI mounted (and the toaster alive): apply the saved values locally
        // and reset the dirty baseline instead of triggering a full-page reload.
        const savedForm: ProfileForm = { ...payload };
        setFormData(savedForm);
        setRecord((prev) =>
          prev
            ? {
                ...prev,
                name: payload.name,
                post: payload.post,
                department: payload.department,
                location: payload.location,
                phone1: payload.phone1,
                phone2: payload.phone2,
                experience: payload.experience,
                currentSalary: payload.currentSalary,
                expectedSalary: payload.expectedSalary,
                status: payload.status,
              }
            : prev,
        );
        setBaseline({ form: savedForm, filePath: uploadedFilePath });
        setPhone1Error(null);
        setPhone2Error(null);
        flashSaved();
        toast.success('Profile updated successfully!');
        return;
      }

      const message =
        result?.error ||
        (response.ok ? 'Update failed. Please try again.' : `Failed to save profile (HTTP ${response.status}).`);

      if (response.status === 400 && /phone|duplicate|already exists/i.test(message)) {
        if (/phone\s*2/i.test(message)) {
          setPhone2Error(message);
          phone2Ref.current?.focus();
        } else {
          setPhone1Error(message);
          phone1Ref.current?.focus();
        }
      } else {
        toast.error(message);
      }
    } catch {
      toast.error('Server error. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [cvPhase, flashSaved, formData, saving, uploadedFilePath]);

  // Ctrl/Cmd + S saves while valid, dirty and idle.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (canSave) void handleSave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canSave, handleSave]);

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const handleCvUploadFile = async (file: File) => {
    if (cvPhase !== 'idle') return;

    const lower = file.name.toLowerCase();
    if (!CV_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      setCvError('Unsupported file type. Upload a PDF, DOC or DOCX file.');
      return;
    }
    if (file.size > MAX_CV_BYTES) {
      setCvError('File is too large. The maximum size is 5 MB.');
      return;
    }

    // Instant local preview; revoke any previous blob URL first.
    if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    const objectUrl = URL.createObjectURL(file);
    localPreviewRef.current = objectUrl;
    setLocalPreview({ url: objectUrl, isPdf: isPdfPath(file.name) || file.type === 'application/pdf' });
    setCvError(null);
    setUploadingName(file.name);
    setCvPhase('uploading');

    const fd = new FormData();
    fd.append('file', file);

    const releaseLocalPreview = () => {
      URL.revokeObjectURL(objectUrl);
      if (localPreviewRef.current === objectUrl) localPreviewRef.current = null;
      setLocalPreview(null);
    };

    try {
      const response = await apiFetch(API_URL.candidateCv, {
        method: 'POST',
        body: fd,
      });

      let data: { success?: boolean; docPath?: string; error?: string } | null = null;
      try {
        data = (await response.json()) as { success?: boolean; docPath?: string; error?: string };
      } catch {
        data = null;
      }

      if (response.ok && data?.success && data.docPath) {
        releaseLocalPreview();
        setUploadedFilePath(data.docPath);
        // The CV is already persisted server-side, so it is not an unsaved form change.
        setBaseline((prev) => (prev ? { ...prev, filePath: data.docPath ?? null } : prev));
        setCvError(null);
        toast.success('CV uploaded successfully!');
      } else {
        // Keep the previously attached CV (and its preview) intact on failure.
        const message = data?.error || 'Failed to upload CV. Please try again.';
        releaseLocalPreview();
        setCvError(message);
        toast.error(message);
      }
    } catch {
      const message = 'Failed to upload CV. Please try again.';
      releaseLocalPreview();
      setCvError(message);
      toast.error(message);
    } finally {
      setUploadingName(null);
      setCvPhase('idle');
    }
  };

  const handleCvInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    // Reset immediately so choosing the same file again fires onChange.
    e.target.value = '';
    if (file) void handleCvUploadFile(file);
  };

  const topNav = (
    <TopNav
      tabs={[]}
      activeTab=""
      onTabChange={() => undefined}
      dark={dark}
      onToggleDark={onToggleDark}
      role="candidate"
      onLogout={onLogout}
    />
  );

  if (initialLoading) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
        {topNav}
        <main className="flex min-h-0 flex-1 items-center justify-center" role="status" aria-live="polite">
          <div className="flex items-center gap-3">
            <CircleNotch size={20} className="animate-spin text-blue-600 dark:text-slate-300" />
            <p className="text-sm text-slate-500 dark:text-slate-400">Loading your profile…</p>
          </div>
        </main>
        <Toaster />
      </div>
    );
  }

  if (loadError || !record) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
        {topNav}
        <main className="flex min-h-0 flex-1 items-center justify-center px-6">
          <Panel className="w-full max-w-sm p-6 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              <WarningCircle size={20} weight="bold" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Profile unavailable</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              {loadError ?? 'No candidate record is linked to this account.'}
            </p>
            <Button
              size="sm"
              className="mt-4"
              icon={<ArrowClockwise size={14} weight="bold" />}
              onClick={() => void loadRecord()}
            >
              Retry
            </Button>
          </Panel>
        </main>
        <Toaster />
      </div>
    );
  }

  const attachedFileName = uploadedFilePath ? fileNameFromPath(uploadedFilePath) : null;
  const dropzoneFileName = cvPhase === 'uploading' ? (uploadingName ?? attachedFileName) : attachedFileName;
  const isPlaceholderPhone = formData.phone1 === PLACEHOLDER_PHONE;

  const docUrl =
    localPreview?.url ?? (uploadedFilePath ? API_URL.docUrl(uploadedFilePath, getToken()) : null);
  const previewable = localPreview ? localPreview.isPdf : uploadedFilePath ? isPdfPath(uploadedFilePath) : true;
  const isNonPreviewableDoc = Boolean(docUrl) && !previewable;

  const documentPane = (
    <DocumentPane
      title={formData.name || record?.name || ''}
      fallbackTitle="My CV"
      status={formData.status}
      meta={[
        { label: 'Entry', value: record?.entryNo || '—', mono: true, showFrom: 'lg' },
        { label: 'Date', value: formatShortDate(record?.datez) || '—', showFrom: 'xl' },
      ]}
      docUrl={docUrl}
      previewable={previewable}
      onBack={() => setPaneOpen(false)}
      backLabel="Close"
      focusMode={focusMode}
      onToggleFocus={() => setFocusMode((v) => !v)}
      emptyIcon={<FileText size={22} />}
      emptyTitle={isNonPreviewableDoc ? "Preview isn't available for this file type" : 'No CV uploaded yet'}
      emptyDescription={
        isNonPreviewableDoc
          ? 'Use Open to view or download the document.'
          : 'Upload a PDF or Word document to preview it here.'
      }
      emptyAction={
        <Button className="lg:hidden" size="sm" onClick={() => cvInputRef.current?.click()}>
          Upload CV
        </Button>
      }
    />
  );

  const leftContent = (
    <>
      <div
        role="region"
        aria-label="Profile form"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 [scrollbar-gutter:stable] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/40 dark:focus-visible:ring-slate-400/40"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">My Profile</h1>
            <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
              Entry number and email are managed by the admin.
            </p>
          </div>
          <div className="shrink-0 pt-0.5">
            <StatusBadge status={formData.status} />
          </div>
        </div>

        <div className="mt-3.5">
          <FormSection title="Resume" gridClass="grid grid-cols-1">
            <CvDropzone
              fileName={dropzoneFileName}
              phase={cvPhase}
              error={cvError}
              allowExtract={false}
              onPickFile={() => cvInputRef.current?.click()}
              onDropFile={(file) => void handleCvUploadFile(file)}
              onReplace={() => cvInputRef.current?.click()}
              onPreview={() => setPaneOpen(true)}
            />
            <input
              ref={cvInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={handleCvInputChange}
            />
          </FormSection>

          <FormSection title="Candidate">
            <Field label="Name" htmlFor="name">
              <Input
                id="name"
                name="name"
                placeholder="Candidate name"
                value={formData.name}
                onChange={handleChange}
                maxLength={30}
                autoComplete="name"
              />
            </Field>
            <Field label="Post" htmlFor="post">
              <Input
                id="post"
                name="post"
                placeholder="Enter post"
                value={formData.post}
                onChange={handleChange}
                maxLength={50}
              />
            </Field>
            <Field label="Department" htmlFor="department">
              <Input
                id="department"
                name="department"
                placeholder="Enter department"
                value={formData.department}
                onChange={handleChange}
                maxLength={30}
              />
            </Field>
            <Field label="Location" htmlFor="location">
              <Input
                id="location"
                name="location"
                placeholder="Enter location"
                value={formData.location}
                onChange={handleChange}
                maxLength={30}
              />
            </Field>
          </FormSection>

          <FormSection title="Contact" hint="Phone 1 required">
            <Field label="Phone 1" htmlFor="phone1" required error={phone1Error}>
              <Input
                ref={phone1Ref}
                id="phone1"
                name="phone1"
                placeholder="10-digit number"
                value={formData.phone1}
                onChange={handlePhone1Change}
                maxLength={10}
                inputMode="numeric"
                autoComplete="off"
                className="font-mono"
                error={!!phone1Error}
              />
            </Field>
            <Field label="Phone 2 (Optional)" htmlFor="phone2" error={phone2Error}>
              <Input
                ref={phone2Ref}
                id="phone2"
                name="phone2"
                placeholder="10-digit number"
                value={formData.phone2}
                onChange={handlePhone2Change}
                maxLength={10}
                inputMode="numeric"
                autoComplete="off"
                className="font-mono"
                error={!!phone2Error}
              />
            </Field>
            {isPlaceholderPhone && !phone1Error && (
              <p className="-mt-1 col-span-2 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-amber-700 dark:text-amber-400">
                <WarningCircle size={14} weight="bold" className="mt-0.5 shrink-0" />
                <span>Replace the placeholder phone number so you can save your profile.</span>
              </p>
            )}
          </FormSection>

          <FormSection title="Experience & Salary" gridClass="grid grid-cols-3 gap-3">
            <Field label="Experience" htmlFor="experience">
              <Input
                id="experience"
                type="number"
                name="experience"
                placeholder="0"
                value={formData.experience}
                onChange={handleChange}
                inputMode="decimal"
                trailing="yrs"
                className="no-spinner"
              />
            </Field>
            <Field label="Current Salary" htmlFor="currentSalary">
              <Input
                id="currentSalary"
                type="number"
                name="currentSalary"
                placeholder="0"
                value={formData.currentSalary}
                onChange={handleChange}
                inputMode="numeric"
                leading="₹"
                className="no-spinner"
              />
            </Field>
            <Field label="Expected Salary" htmlFor="expectedSalary">
              <Input
                id="expectedSalary"
                type="number"
                name="expectedSalary"
                placeholder="0"
                value={formData.expectedSalary}
                onChange={handleChange}
                inputMode="numeric"
                leading="₹"
                className="no-spinner"
              />
            </Field>
          </FormSection>

          <FormSection title="Tracking">
            <Field label="Email" htmlFor="email" className="col-span-2">
              <Input id="email" name="email" value={record.email || ''} placeholder="Not set" disabled />
            </Field>
            <Field label="Entry No" htmlFor="entryNo">
              <Input
                id="entryNo"
                name="entryNo"
                value={record.entryNo || ''}
                disabled
                className="font-mono"
              />
            </Field>
            <Field label="Entry Date" htmlFor="entryDate">
              <Input id="entryDate" name="entryDate" type="date" value={record.datez || ''} disabled />
            </Field>
            <Field label="Current Status" htmlFor="status" className="col-span-2">
              <Select id="status" name="status" value={formData.status} onChange={handleChange}>
                {!formData.status && <option value="">Select status</option>}
                {formData.status && !STATUS_OPTIONS.some((o) => o.value === formData.status) && (
                  <option value={formData.status}>{statusLabel(formData.status)}</option>
                )}
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          </FormSection>
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-200 px-3 py-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 text-xs" aria-live="polite">
            {saving ? (
              <>
                <CircleNotch size={13} weight="bold" className="shrink-0 animate-spin text-blue-600 dark:text-slate-300" />
                <span className="truncate text-slate-500 dark:text-slate-400">Saving…</span>
              </>
            ) : isDirty ? (
              <>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                <span className="truncate font-medium text-slate-600 dark:text-slate-300">Unsaved changes</span>
              </>
            ) : justSaved ? (
              <>
                <Check size={13} weight="bold" className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate font-medium text-emerald-700 dark:text-emerald-400">Saved</span>
              </>
            ) : (
              <>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
                <span className="truncate text-slate-500 dark:text-slate-400">All changes saved</span>
              </>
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
            onClick={() => void handleSave()}
            disabled={!canSave}
            aria-keyshortcuts="Control+S Meta+S"
            title="Save changes (Ctrl/Cmd + S)"
            icon={
              saving ? (
                <CircleNotch size={14} weight="bold" className="animate-spin" />
              ) : (
                <Check size={14} weight="bold" />
              )
            }
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <>
      <WorkspaceShell
        topbar={topNav}
        paneOpen={paneOpen}
        onPaneOpenChange={setPaneOpen}
        focusMode={focusMode}
        pane={documentPane}
      >
        {leftContent}
      </WorkspaceShell>
      <Toaster />
    </>
  );
}
