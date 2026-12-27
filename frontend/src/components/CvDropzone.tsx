import { useRef, useState } from 'react';
import {
  CircleNotch,
  CloudArrowUp,
  FilePdf,
  Sparkle,
  UploadSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import { Button } from './Button';

export type CvPhase = 'idle' | 'uploading' | 'extracting';

interface CvDropzoneProps {
  fileName?: string | null;
  phase?: CvPhase;
  error?: string | null;
  /** Admin entry mode: show AI Extract (auto-fill) actions and Re-extract. */
  allowExtract?: boolean;
  onPickFile: (extract: boolean) => void;
  onDropFile: (file: File) => void;
  onReplace?: () => void;
  onReextract?: () => void;
  onRemove?: () => void;
  onPreview?: () => void;
  onRetry?: () => void;
}

const ACCEPTED_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_BYTES = 5 * 1024 * 1024;

function validateFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'Unsupported file type. Upload a PDF, DOC or DOCX file.';
  }
  if (file.size > MAX_BYTES) {
    return 'File is too large. The maximum size is 5 MB.';
  }
  return null;
}

const textButtonClass =
  'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 dark:focus-visible:ring-slate-400/60';

export function CvDropzone({
  fileName,
  phase = 'idle',
  error,
  allowExtract = false,
  onPickFile,
  onDropFile,
  onReplace,
  onReextract,
  onRemove,
  onPreview,
  onRetry,
}: CvDropzoneProps) {
  const dragDepth = useRef(0);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const busy = phase !== 'idle';
  const shownError = localError ?? error ?? null;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    if (busy) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const problem = validateFile(file);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setLocalError(null);
    onDropFile(file);
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (busy) return;
    dragDepth.current += 1;
    if (e.dataTransfer.types.includes('Files')) setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = busy ? 'none' : 'copy';
  };

  const pick = (extract: boolean) => {
    if (busy) return;
    setLocalError(null);
    onPickFile(extract);
  };

  const dropHandlers = {
    onDragEnter: handleDragEnter,
    onDragLeave: handleDragLeave,
    onDragOver: handleDragOver,
    onDrop: handleDrop,
  };

  return (
    <div aria-busy={busy || undefined}>
      {shownError && (
        <div
          role="alert"
          className="mb-2 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          <WarningCircle size={14} weight="bold" className="mt-px shrink-0" />
          <span className="min-w-0 flex-1 break-words">{shownError}</span>
          {onRetry && !busy && (
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onRetry();
              }}
              className="shrink-0 underline underline-offset-2 hover:text-red-900 dark:hover:text-red-200"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {fileName && busy ? (
        <div
          {...dropHandlers}
          className="flex items-center gap-2.5 rounded-lg border border-blue-300 bg-blue-50/50 px-3 py-2 dark:border-blue-500/40 dark:bg-blue-500/10"
        >
          <CircleNotch size={18} className="shrink-0 animate-spin text-blue-600 dark:text-slate-200" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-xs text-slate-700 dark:text-slate-200" title={fileName}>
              {fileName}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400" aria-live="polite">
              {phase === 'extracting' ? 'Extracting details with AI…' : 'Uploading CV…'}
            </p>
          </div>
        </div>
      ) : fileName ? (
        <div
          {...dropHandlers}
          className={`rounded-lg border bg-white shadow-panel transition-colors duration-150 dark:bg-slate-950 ${
            dragOver
              ? 'border-blue-500 ring-2 ring-blue-500/20 dark:border-blue-400'
              : 'border-slate-200 dark:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5 px-3 py-2">
            <FilePdf size={18} weight="fill" className="shrink-0 text-blue-600 dark:text-blue-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-xs text-slate-700 dark:text-slate-200" title={fileName}>
                {fileName}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {dragOver ? 'Drop to replace this CV' : 'Attached · saves with the form'}
              </p>
            </div>
          </div>
          {(onPreview || onReplace || (allowExtract && onReextract) || onRemove) && (
            <div className="flex flex-wrap items-center gap-0.5 border-t border-slate-100 px-2 py-1 dark:border-slate-800">
              {onPreview && (
                <button
                  type="button"
                  onClick={onPreview}
                  className={`${textButtonClass} text-blue-600 hover:bg-blue-50 lg:hidden dark:text-blue-400 dark:hover:bg-blue-500/10`}
                >
                  Preview
                </button>
              )}
              {onReplace && (
                <button
                  type="button"
                  onClick={() => pick(false)}
                  title="Upload a different file (keeps the form values)"
                  className={`${textButtonClass} text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
                >
                  Replace
                </button>
              )}
              {allowExtract && onReextract && (
                <button
                  type="button"
                  onClick={onReextract}
                  title="Run AI Extract again (choose a file to extract)"
                  className={`${textButtonClass} text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
                >
                  <Sparkle size={12} weight="bold" />
                  Re-extract
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  onClick={onRemove}
                  title="Detach CV (applies when you save)"
                  className={`${textButtonClass} ml-auto text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-500/10 dark:hover:text-red-400`}
                >
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div
          {...dropHandlers}
          className={`rounded-lg border border-dashed px-3 py-3.5 text-center transition-colors duration-150 ${
            dragOver
              ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/10'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-slate-600'
          }`}
        >
          {busy ? (
            <>
              <CircleNotch size={18} className="mx-auto animate-spin text-blue-600 dark:text-slate-300" />
              <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300" aria-live="polite">
                {phase === 'extracting' ? 'Uploading and extracting details with AI…' : 'Uploading CV…'}
              </p>
            </>
          ) : (
            <>
              <CloudArrowUp size={20} className="mx-auto text-slate-400 dark:text-slate-500" />
              <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300">
                {dragOver
                  ? 'Drop the CV to attach it'
                  : allowExtract
                    ? 'Drop a CV to auto-fill the form'
                    : 'Drop your CV here'}
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {allowExtract ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      icon={<Sparkle size={13} weight="bold" />}
                      onClick={() => pick(true)}
                    >
                      AI Extract
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={<UploadSimple size={13} weight="bold" />}
                      onClick={() => pick(false)}
                    >
                      Browse CV
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    icon={<UploadSimple size={13} weight="bold" />}
                    onClick={() => pick(false)}
                  >
                    Upload CV
                  </Button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                PDF, DOC or DOCX · up to 5 MB
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
