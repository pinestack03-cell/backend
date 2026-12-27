import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

const LEFT_PANE_MIN = 360;
const LEFT_PANE_MAX = 560;
const LEFT_PANE_DEFAULT = 420;
const LEFT_PANE_WIDTH_KEY = 'globe1:workspace-left-pane-width';
const LEFT_PANE_MAX_VW = 0.42;

interface WorkspaceShellProps {
  /** Compact top bar (TopNav) rendered at the top of the left column. */
  topbar: ReactNode;
  /** Left column content below the top bar. Scroll containers live inside this content. */
  children: ReactNode;
  /** Right-hand document pane (DocumentPane). Visible full-height on desktop, overlay below lg. */
  pane: ReactNode;
  paneLabel?: string;
  /** Controls the full-screen document overlay below lg (no visual effect on desktop). */
  paneOpen: boolean;
  onPaneOpenChange: (open: boolean) => void;
  /** Desktop focus mode: collapses the left column to 0px. */
  focusMode: boolean;
  widthKey?: string;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
}

function readStoredWidth(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) return parsed;
  } catch {
    // ignore storage access errors
  }
  return fallback;
}

export function WorkspaceShell({
  topbar,
  children,
  pane,
  paneLabel = 'Document preview',
  paneOpen,
  onPaneOpenChange,
  focusMode,
  widthKey = LEFT_PANE_WIDTH_KEY,
  defaultWidth = LEFT_PANE_DEFAULT,
  minWidth = LEFT_PANE_MIN,
  maxWidth = LEFT_PANE_MAX,
}: WorkspaceShellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const draggingRef = useRef(false);

  const [leftWidth, setLeftWidth] = useState<number>(() =>
    readStoredWidth(widthKey, defaultWidth, minWidth, maxWidth),
  );
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window === 'undefined' ? 1440 : window.innerWidth,
  );
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const maxForViewport = Math.max(
    minWidth,
    Math.min(maxWidth, Math.floor(viewportWidth * LEFT_PANE_MAX_VW)),
  );
  const effectiveWidth = Math.min(leftWidth, maxForViewport);

  useEffect(() => {
    try {
      window.localStorage.setItem(widthKey, String(Math.round(leftWidth)));
    } catch {
      // ignore storage access errors
    }
  }, [leftWidth, widthKey]);

  // Clamp the dragged width between the allowed bounds.
  const applyWidth = useCallback(
    (clientX: number) => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const max = Math.max(
        minWidth,
        Math.min(maxWidth, Math.floor(window.innerWidth * LEFT_PANE_MAX_VW)),
      );
      setLeftWidth(Math.min(max, Math.max(minWidth, Math.round(clientX - rect.left))));
    },
    [maxWidth, minWidth],
  );

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    draggingRef.current = true;
    setDragging(true);

    const onMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return;
      applyWidth(ev.clientX);
    };
    const onUp = () => {
      draggingRef.current = false;
      setDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const onHandleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 16;
    let next: number | null = null;
    if (e.key === 'ArrowLeft') next = effectiveWidth - step;
    else if (e.key === 'ArrowRight') next = effectiveWidth + step;
    else if (e.key === 'Home') next = minWidth;
    else if (e.key === 'End') next = maxForViewport;
    if (next === null) return;
    e.preventDefault();
    setLeftWidth(Math.min(maxForViewport, Math.max(minWidth, next)));
  };

  // Move focus into the mobile overlay when it opens and restore it on close.
  useEffect(() => {
    if (viewportWidth >= 1024) return;
    if (paneOpen) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const id = window.setTimeout(() => paneRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
    const previous = previousFocusRef.current;
    previousFocusRef.current = null;
    if (previous && document.contains(previous)) previous.focus();
    return undefined;
  }, [paneOpen, viewportWidth]);

  // Close the overlay if the viewport grows to desktop while it was open.
  useEffect(() => {
    if (viewportWidth >= 1024 && paneOpen) onPaneOpenChange(false);
  }, [viewportWidth, paneOpen, onPaneOpenChange]);

  const rootStyle = {
    '--left-pane': focusMode ? '0px' : `${effectiveWidth}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      style={rootStyle}
      className={`grid h-dvh w-full grid-rows-1 grid-cols-1 overflow-hidden bg-slate-50 dark:bg-slate-950 lg:grid-cols-[var(--left-pane)_minmax(0,1fr)] ${
        dragging
          ? 'cursor-col-resize select-none'
          : 'transition-[grid-template-columns] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none'
      }`}
    >
      {/* LEFT WORKSPACE COLUMN */}
      <aside
        aria-label="Workspace panel"
        inert={focusMode || undefined}
        className="relative flex min-h-0 min-w-0 flex-col"
      >
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {topbar}
          <div className="@container flex min-h-0 flex-1 flex-col">{children}</div>
        </div>

        {!focusMode && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize workspace panel"
            aria-valuemin={minWidth}
            aria-valuemax={maxForViewport}
            aria-valuenow={Math.round(effectiveWidth)}
            tabIndex={0}
            title="Drag to resize · double-click to reset"
            onPointerDown={startDrag}
            onDoubleClick={() => setLeftWidth(defaultWidth)}
            onKeyDown={onHandleKeyDown}
            className="group absolute inset-y-0 -right-[5px] z-20 hidden w-[10px] cursor-col-resize touch-none items-center justify-center focus-visible:outline-none lg:flex"
          >
            <span className="h-full w-px bg-transparent transition-colors duration-150 group-hover:bg-blue-500/70 group-active:bg-blue-500 group-focus-visible:bg-blue-500 dark:group-hover:bg-slate-400/70" />
          </div>
        )}
      </aside>

      {/* RIGHT DOCUMENT PANE — full viewport height on desktop, overlay below lg */}
      <main
        ref={paneRef}
        tabIndex={-1}
        aria-label={paneLabel}
        className={`min-h-0 min-w-0 flex-col bg-slate-100 focus:outline-none dark:bg-slate-950 max-lg:fixed max-lg:inset-0 max-lg:z-[45] max-lg:bg-white max-lg:dark:bg-slate-900 ${
          paneOpen ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {pane}
      </main>
    </div>
  );
}
