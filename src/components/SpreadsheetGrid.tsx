import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { ArrowUp, ArrowDown, Copy, Check } from 'lucide-react';

export interface GridCellData {
  value: string;
  formula?: string;
  kind?: 'empty' | 'number' | 'string' | 'bool' | 'error' | 'date' | 'other';
}

export interface GridRowData {
  rowIndex: number; // 0-based original row index
  cells: GridCellData[];
}

interface SpreadsheetGridProps {
  headers: string[];
  rows: GridRowData[];
  searchQuery?: string;
  showColumnLetters?: boolean;
  initialScrollTop?: number;
  onScrollTopChange?: (top: number) => void;
}

const ROW_HEIGHT = 30;
const OVERSCAN = 12;

export function colIndexToLetter(col: number): string {
  let n = col + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

function isNumericValue(v: string): boolean {
  if (!v) return false;
  const cleaned = v.replace(/,/g, '').trim();
  return cleaned !== '' && !Number.isNaN(Number(cleaned));
}

export const SpreadsheetGrid: React.FC<SpreadsheetGridProps> = ({
  headers,
  rows,
  searchQuery = '',
  showColumnLetters = false,
  initialScrollTop = 0,
  onScrollTopChange,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState<number>(initialScrollTop);
  const [viewportHeight, setViewportHeight] = useState<number>(600);
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [sortState, setSortState] = useState<{ col: number; dir: 'asc' | 'desc' } | null>(null);
  const [colWidths, setColWidths] = useState<Record<number, number>>({});
  const [copiedCell, setCopiedCell] = useState<boolean>(false);

  const colCount = headers.length;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (initialScrollTop > 0) {
      el.scrollTop = initialScrollTop;
      setScrollTop(initialScrollTop);
    }
    const update = () => setViewportHeight(el.clientHeight || 600);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [initialScrollTop]);

  // Sort rows if a column sort is active
  const sortedRows = useMemo(() => {
    if (!sortState) return rows;
    const { col, dir } = sortState;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = (a.cells[col]?.value ?? '').trim();
      const bv = (b.cells[col]?.value ?? '').trim();
      if (av === '' && bv === '') return 0;
      if (av === '') return 1;
      if (bv === '') return -1;

      if (isNumericValue(av) && isNumericValue(bv)) {
        const diff = Number(av.replace(/,/g, '')) - Number(bv.replace(/,/g, ''));
        return dir === 'asc' ? diff : -diff;
      }
      const cmp = av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortState]);

  // Virtual windowing math
  const totalHeight = sortedRows.length * ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
  const endIdx = Math.min(sortedRows.length, startIdx + visibleCount);
  const visibleRows = sortedRows.slice(startIdx, endIdx);
  const topSpacer = startIdx * ROW_HEIGHT;
  const bottomSpacer = Math.max(0, (sortedRows.length - endIdx) * ROW_HEIGHT);

  const activeCell = useMemo(() => {
    if (!selected) return null;
    const r = sortedRows[selected.row];
    if (!r) return null;
    const cell = r.cells[selected.col] || { value: '', kind: 'empty' as const };
    const coord = `${colIndexToLetter(selected.col)}${r.rowIndex + 1}`;
    return { coord, ...cell };
  }, [selected, sortedRows]);

  // Column stats when a cell is selected
  const colStats = useMemo(() => {
    if (!selected) return null;
    let count = 0;
    let numCount = 0;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;

    for (const r of sortedRows) {
      const val = r.cells[selected.col]?.value ?? '';
      if (val.trim() !== '') {
        count++;
        if (isNumericValue(val)) {
          const n = Number(val.replace(/,/g, ''));
          numCount++;
          sum += n;
          if (n < min) min = n;
          if (n > max) max = n;
        }
      }
    }
    if (numCount < 2) return { count, numCount: 0, sum: 0, avg: 0, min: 0, max: 0 };
    return { count, numCount, sum, avg: sum / numCount, min, max };
  }, [selected, sortedRows]);

  const toggleSort = useCallback((colIdx: number) => {
    setSortState((prev) => {
      if (!prev || prev.col !== colIdx) return { col: colIdx, dir: 'asc' };
      if (prev.dir === 'asc') return { col: colIdx, dir: 'desc' };
      return null;
    });
  }, []);

  const handleResizePointerDown = useCallback((colIdx: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startW = colWidths[colIdx] ?? 150;

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(64, Math.min(560, startW + (ev.clientX - startX)));
      setColWidths((prev) => ({ ...prev, [colIdx]: nextW }));
    };
    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  }, [colWidths]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!selected) return;
      const { row, col } = selected;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected({ row: Math.min(sortedRows.length - 1, row + 1), col });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected({ row: Math.max(0, row - 1), col });
      } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
        e.preventDefault();
        setSelected({ row, col: Math.min(colCount - 1, col + 1) });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelected({ row, col: Math.max(0, col - 1) });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && activeCell) {
        navigator.clipboard.writeText(activeCell.value);
        setCopiedCell(true);
        setTimeout(() => setCopiedCell(false), 1200);
      }
    },
    [selected, sortedRows.length, colCount, activeCell],
  );

  const qLower = searchQuery.trim().toLowerCase();

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      style={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        outline: 'none',
        background: 'var(--bg-main)',
      }}
    >
      {/* Formula / Cell Inspector Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '5px 14px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-color)',
          fontSize: '0.78rem',
          minHeight: 32,
        }}
      >
        <span
          style={{
            minWidth: 46,
            textAlign: 'center',
            padding: '2px 8px',
            borderRadius: 5,
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-color)',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            color: activeCell ? 'var(--primary)' : 'var(--text-dim)',
          }}
        >
          {activeCell ? activeCell.coord : '—'}
        </span>

        <span style={{ fontFamily: 'serif', fontStyle: 'italic', fontWeight: 700, color: 'var(--text-dim)', userSelect: 'none' }}>
          fx
        </span>

        <div
          style={{
            flex: 1,
            fontFamily: 'var(--font-mono)',
            fontSize: '0.78rem',
            color: activeCell?.formula ? 'var(--accent-cyan, #38bdf8)' : 'var(--text-main)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {activeCell
            ? activeCell.formula
              ? `=${activeCell.formula}  →  ${activeCell.value}`
              : activeCell.value || '(empty)'
            : 'Click any cell to inspect value or use arrow keys to navigate'}
        </div>

        {activeCell && (
          <button
            type="button"
            className="tool-btn"
            style={{ padding: '2px 7px', fontSize: '0.72rem' }}
            onClick={() => {
              navigator.clipboard.writeText(activeCell.value);
              setCopiedCell(true);
              setTimeout(() => setCopiedCell(false), 1200);
            }}
            title="Copy cell value (Ctrl+C)"
          >
            {copiedCell ? <Check size={12} style={{ color: 'var(--accent-emerald)' }} /> : <Copy size={12} />}
            <span>{copiedCell ? 'Copied' : 'Copy'}</span>
          </button>
        )}
      </div>

      {/* Virtualized Spreadsheet Viewport */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          setScrollTop(top);
          onScrollTopChange?.(top);
        }}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          position: 'relative',
          scrollbarWidth: 'thin',
        }}
      >
        <table
          style={{
            borderCollapse: 'separate',
            borderSpacing: 0,
            tableLayout: 'fixed',
            width: 'max-content',
            minWidth: '100%',
            fontSize: '0.82rem',
          }}
        >
          <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
            <tr>
              {/* Corner Cell */}
              <th
                style={{
                  position: 'sticky',
                  left: 0,
                  zIndex: 12,
                  width: 54,
                  minWidth: 54,
                  height: 32,
                  background: 'var(--bg-surface-elevated)',
                  borderRight: '1px solid var(--border-color)',
                  borderBottom: '1.5px solid var(--border-color)',
                  color: 'var(--text-dim)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  textAlign: 'center',
                  userSelect: 'none',
                }}
              >
                #
              </th>

              {headers.map((header, cIdx) => {
                const w = colWidths[cIdx] ?? 150;
                const isColSelected = selected?.col === cIdx;
                const isSorted = sortState?.col === cIdx;
                const displayLabel = showColumnLetters
                  ? colIndexToLetter(cIdx)
                  : header || colIndexToLetter(cIdx);

                return (
                  <th
                    key={cIdx}
                    onClick={() => toggleSort(cIdx)}
                    title={`${displayLabel} (Click to sort, drag edge to resize)`}
                    style={{
                      width: w,
                      minWidth: w,
                      maxWidth: w,
                      height: 32,
                      padding: '0 10px',
                      background: isColSelected ? 'rgba(99, 102, 241, 0.14)' : 'var(--bg-surface-elevated)',
                      borderRight: '1px solid var(--border-color)',
                      borderBottom: '1.5px solid var(--border-color)',
                      color: isColSelected ? 'var(--primary)' : 'var(--text-main)',
                      fontWeight: 700,
                      fontSize: '0.78rem',
                      textAlign: showColumnLetters ? 'center' : 'left',
                      cursor: 'pointer',
                      userSelect: 'none',
                      position: 'relative',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: 'calc(100% - 8px)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayLabel}</span>
                      {isSorted &&
                        (sortState.dir === 'asc' ? (
                          <ArrowUp size={11} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                        ) : (
                          <ArrowDown size={11} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                        ))}
                    </span>

                    {/* Column Resize Handle */}
                    <div
                      onPointerDown={(e) => handleResizePointerDown(cIdx, e)}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        width: 6,
                        height: '100%',
                        cursor: 'col-resize',
                      }}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {topSpacer > 0 && (
              <tr style={{ height: topSpacer }}>
                <td colSpan={colCount + 1} style={{ padding: 0, border: 'none' }} />
              </tr>
            )}

            {visibleRows.map((row, vIdx) => {
              const visualIdx = startIdx + vIdx;
              const isRowSelected = selected?.row === visualIdx;

              return (
                <tr key={row.rowIndex} style={{ height: ROW_HEIGHT }}>
                  {/* Sticky Row Number */}
                  <td
                    onClick={() => setSelected({ row: visualIdx, col: 0 })}
                    style={{
                      position: 'sticky',
                      left: 0,
                      zIndex: 5,
                      width: 54,
                      textAlign: 'center',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.72rem',
                      color: isRowSelected ? 'var(--primary)' : 'var(--text-dim)',
                      fontWeight: isRowSelected ? 700 : 500,
                      background: isRowSelected ? 'rgba(99, 102, 241, 0.14)' : 'var(--bg-surface)',
                      borderRight: '1px solid var(--border-color)',
                      borderBottom: '1px solid var(--border-color)',
                      userSelect: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {row.rowIndex + 1}
                  </td>

                  {headers.map((_, cIdx) => {
                    const cell = row.cells[cIdx];
                    const val = cell?.value ?? '';
                    const isNum = cell?.kind === 'number' || (cell?.kind === undefined && isNumericValue(val));
                    const isErr = cell?.kind === 'error';
                    const isBool = cell?.kind === 'bool';
                    const isCellSelected = isRowSelected && selected?.col === cIdx;
                    const isMatch = qLower !== '' && (val.toLowerCase().includes(qLower) || Boolean(cell?.formula?.toLowerCase().includes(qLower)));
                    const w = colWidths[cIdx] ?? 150;

                    return (
                      <td
                        key={cIdx}
                        onClick={() => setSelected({ row: visualIdx, col: cIdx })}
                        title={val}
                        style={{
                          width: w,
                          minWidth: w,
                          maxWidth: w,
                          height: ROW_HEIGHT,
                          padding: '0 10px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          textAlign: isNum ? 'right' : 'left',
                          fontFamily: isNum || cell?.formula ? 'var(--font-mono)' : 'inherit',
                          color: isErr
                            ? 'var(--accent-rose, #f43f5e)'
                            : isBool
                              ? 'var(--accent-emerald, #10b981)'
                              : isNum
                                ? 'var(--accent-cyan, #38bdf8)'
                                : 'var(--text-main)',
                          background: isCellSelected
                            ? 'rgba(99, 102, 241, 0.18)'
                            : isMatch
                              ? 'rgba(245, 158, 11, 0.16)'
                              : visualIdx % 2 === 1
                                ? 'rgba(128, 128, 128, 0.025)'
                                : 'transparent',
                          outline: isCellSelected ? '1.5px solid var(--primary)' : 'none',
                          outlineOffset: -1,
                          borderRight: '1px solid var(--border-color)',
                          borderBottom: '1px solid var(--border-color)',
                          cursor: 'cell',
                        }}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {bottomSpacer > 0 && (
              <tr style={{ height: bottomSpacer }}>
                <td colSpan={colCount + 1} style={{ padding: 0, border: 'none' }} />
              </tr>
            )}
          </tbody>
        </table>

        {totalHeight === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            {searchQuery.trim() ? `No rows matching "${searchQuery}"` : 'No data rows in this sheet.'}
          </div>
        )}
      </div>

      {/* Live Numeric Column Summary Strip (shown when a cell is selected) */}
      {colStats && colStats.numCount >= 2 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '4px 14px',
            background: 'var(--bg-surface)',
            borderTop: '1px solid var(--border-color)',
            fontSize: '0.73rem',
            color: 'var(--text-muted)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          <span>Count: <strong style={{ color: 'var(--text-main)' }}>{colStats.count}</strong></span>
          <span>Sum: <strong style={{ color: 'var(--text-main)' }}>{colStats.sum.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong></span>
          <span>Avg: <strong style={{ color: 'var(--text-main)' }}>{colStats.avg.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong></span>
          <span>Min: <strong style={{ color: 'var(--text-main)' }}>{colStats.min.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong></span>
          <span>Max: <strong style={{ color: 'var(--text-main)' }}>{colStats.max.toLocaleString(undefined, { maximumFractionDigits: 4 })}</strong></span>
        </div>
      )}
    </div>
  );
};
