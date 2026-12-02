import { useState, useEffect, useCallback, useRef } from 'react';

const MIN_COL_PX = 56;
const MIN_COL_PCT = 8;
const MAX_COL_PCT = 72;

function colWidthStyle(width) {
  if (width == null || width === '') return undefined;
  if (typeof width === 'string') return { width };
  return { width: `${width}px` };
}

/** shortcut: one resize at a time per tab, revisit if multi-table drag needed */
let activeResizeSession = null;

function finishResizeSession() {
  const session = activeResizeSession;
  if (!session) return;
  const { handle, pointerId, onMove, onEnd } = session;
  try {
    if (handle?.hasPointerCapture?.(pointerId)) {
      handle.releasePointerCapture(pointerId);
    }
  } catch {
    // already released
  }
  document.removeEventListener('pointermove', onMove);
  document.removeEventListener('pointerup', onEnd);
  document.removeEventListener('pointercancel', onEnd);
  handle?.classList.remove('col-resize-handle-active');
  document.body.classList.remove('gdrive-col-resizing');
  activeResizeSession = null;
}

export function useResizableColumns(columnCount, defaultWidths = null) {
  const [widths, setWidths] = useState(() => {
    if (defaultWidths?.length === columnCount) return [...defaultWidths];
    return Array(columnCount).fill(null);
  });

  const widthsRef = useRef(widths);
  widthsRef.current = widths;

  useEffect(() => {
    setWidths((prev) => {
      const next = defaultWidths?.length === columnCount
        ? [...defaultWidths]
        : Array(columnCount).fill(null);
      for (let i = 0; i < Math.min(prev.length, columnCount); i += 1) {
        if (prev[i] != null) next[i] = prev[i];
      }
      return next;
    });
  }, [columnCount]);

  useEffect(() => () => finishResizeSession(), []);

  const onResizePointerDown = useCallback((index, e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    finishResizeSession();

    const handle = e.currentTarget;
    const th = handle.closest('th');
    const table = th?.closest('table');
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startW = th?.offsetWidth ?? 120;

    handle.setPointerCapture(pointerId);
    handle.classList.add('col-resize-handle-active');
    document.body.classList.add('gdrive-col-resizing');

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const tableW = table?.clientWidth || 1;
      const nextW = Math.max(MIN_COL_PX, startW + (ev.clientX - startX));
      const pct = Math.min(MAX_COL_PCT, Math.max(MIN_COL_PCT, (nextW / tableW) * 100));
      setWidths((prev) => {
        const next = [...prev];
        next[index] = `${pct.toFixed(1)}%`;
        return next;
      });
    };

    const onEnd = (ev) => {
      if (ev.pointerId !== pointerId) return;
      finishResizeSession();
    };

    activeResizeSession = { handle, pointerId, onMove, onEnd };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onEnd);
    document.addEventListener('pointercancel', onEnd);
  }, []);

  const resizeHandleProps = (index) => ({
    className: 'col-resize-handle',
    'aria-hidden': 'true',
    tabIndex: -1,
    onPointerDown: (e) => onResizePointerDown(index, e),
    onClick: (e) => e.stopPropagation(),
    onLostPointerCapture: () => finishResizeSession(),
  });

  return { widths, resizeHandleProps };
}

export function TableColGroup({ columnCount, widths }) {
  return (
    <colgroup>
      {Array.from({ length: columnCount }, (_, i) => (
        <col key={i} style={colWidthStyle(widths[i])} />
      ))}
    </colgroup>
  );
}

export function ResizableTh({ index, resizeHandleProps, alignRight, children, blankHeader }) {
  return (
    <th
      scope="col"
      aria-hidden={blankHeader ? true : undefined}
      className={`gdrive-th-resizable${alignRight ? ' gdrive-th-align-right' : ''}${blankHeader ? ' gdrive-th-blank' : ''}`}
    >
      {blankHeader ? null : <span className="gdrive-th-label">{children}</span>}
      <span {...resizeHandleProps(index)} />
    </th>
  );
}