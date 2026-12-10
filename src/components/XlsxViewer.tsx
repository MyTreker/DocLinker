import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileSpreadsheet,
  Search,
  ExternalLink,
  AlertCircle,
  Cpu,
  Download,
  X,
} from 'lucide-react';
import type { FileItem } from '../types';
import {
  isTauriRuntime,
  parseXlsxCraft,
  type XlsxWorkbookDto,
  type XlsxCellDto,
} from '../utils/craftViewers';
import {
  SpreadsheetGrid,
  colIndexToLetter,
  type GridCellData,
  type GridRowData,
} from './SpreadsheetGrid';

interface XlsxViewerProps {
  file: FileItem;
}

export const XlsxViewer: React.FC<XlsxViewerProps> = ({ file }) => {
  const [workbook, setWorkbook] = useState<XlsxWorkbookDto | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setWorkbook(null);
    setActiveSheetIdx(0);

    if (!isTauriRuntime() || !file.fullPath) {
      setError('Excel GridCraft engine requires the desktop Rust runtime and a local file path.');
      setLoading(false);
      return;
    }

    parseXlsxCraft(file.fullPath)
      .then((wb) => {
        if (!cancelled) {
          setWorkbook(wb);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(String(err));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file.id, file.fullPath]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeSheet = workbook?.sheets[activeSheetIdx] || null;

  const { headers, gridRows } = useMemo(() => {
    if (!activeSheet) return { headers: [] as string[], gridRows: [] as GridRowData[] };

    let maxCol = Math.max(activeSheet.colCount || 0, 8);
    const rowByNum = new Map<number, Map<number, XlsxCellDto>>();
    let maxRow = 0;

    for (const r of activeSheet.rows) {
      const cellMap = new Map<number, XlsxCellDto>();
      for (const c of r.cells) {
        cellMap.set(c.col, c);
        if (c.col + 1 > maxCol) maxCol = c.col + 1;
      }
      rowByNum.set(r.row, cellMap);
      if (r.row + 1 > maxRow) maxRow = r.row + 1;
    }

    const colHeaders = Array.from({ length: maxCol }, (_, i) => colIndexToLetter(i));
    const totalRows = Math.min(Math.max(maxRow, activeSheet.rows.length), 10000);
    const q = searchQuery.trim().toLowerCase();
    const rows: GridRowData[] = [];

    for (let rIdx = 0; rIdx < totalRows; rIdx++) {
      const cellMap = rowByNum.get(rIdx);
      if (q) {
        if (!cellMap) continue;
        let matched = false;
        for (const c of cellMap.values()) {
          if (
            c.value.toLowerCase().includes(q) ||
            (c.formula && c.formula.toLowerCase().includes(q))
          ) {
            matched = true;
            break;
          }
        }
        if (!matched) continue;
      }

      const cells: GridCellData[] = new Array(maxCol);
      for (let cIdx = 0; cIdx < maxCol; cIdx++) {
        const cell = cellMap?.get(cIdx);
        cells[cIdx] = cell
          ? { value: cell.value, formula: cell.formula, kind: cell.kind }
          : { value: '', kind: 'empty' };
      }
      rows.push({ rowIndex: rIdx, cells });
    }

    return { headers: colHeaders, gridRows: rows };
  }, [activeSheet, searchQuery]);

  const handleExportSheetCsv = () => {
    if (!activeSheet) return;
    const csvLines = gridRows.map((r) =>
      r.cells
        .map((c) => {
          const val = c.value ?? '';
          return /[",\n\r]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
        })
        .join(','),
    );
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.name.replace(/\.[^.]+$/, '')}-${activeSheet.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenExternal = async () => {
    if (file.fullPath && window.electronAPI?.openExternalFile) {
      await window.electronAPI.openExternalFile(file.fullPath);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', gap: 10 }}>
        <Cpu size={18} className="animate-spin" />
        <span>Parsing spreadsheet with GridCraft Rust engine...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, padding: 32, color: 'var(--text-muted)' }}>
        <AlertCircle size={32} color="#f59e0b" />
        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>Unable to open {file.name}</div>
        <div style={{ fontSize: 13, maxWidth: 460, textAlign: 'center' }}>{error}</div>
        {file.fullPath && window.electronAPI?.openExternalFile && (
          <button className="tool-btn" onClick={handleOpenExternal}>
            <ExternalLink size={14} />
            <span>Open in Excel</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)' }}>
      {/* Top Toolbar */}
      <div
        className="editor-toolbar"
        style={{
          padding: '7px 14px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-color)',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileSpreadsheet size={16} style={{ color: '#22c55e' }} />
          <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>{file.name}</span>
          {activeSheet && (
            <span
              style={{
                fontSize: '0.7rem',
                padding: '2px 8px',
                borderRadius: 999,
                background: 'rgba(34, 197, 94, 0.14)',
                color: '#4ade80',
                fontWeight: 700,
              }}
            >
              {activeSheet.rowCount.toLocaleString()} × {activeSheet.colCount}
            </span>
          )}
        </div>

        {/* Search */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '3px 9px',
            borderRadius: 6,
            background: 'var(--bg-main)',
            border: '1px solid var(--border-color)',
            minWidth: 210,
          }}
        >
          <Search size={13} style={{ color: 'var(--text-dim)' }} />
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search cells & formulas (Ctrl+F)..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-main)',
              fontSize: '0.78rem',
            }}
          />
          {searchQuery && (
            <button className="btn-icon" style={{ width: 16, height: 16 }} onClick={() => setSearchQuery('')}>
              <X size={11} />
            </button>
          )}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <button className="tool-btn" onClick={handleExportSheetCsv} title="Export Active Sheet as CSV">
            <Download size={13} />
            <span>Export CSV</span>
          </button>

          {file.fullPath && window.electronAPI?.openExternalFile && (
            <button className="tool-btn" onClick={handleOpenExternal} title="Open in External App">
              <ExternalLink size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Main Spreadsheet Grid */}
      <SpreadsheetGrid
        key={`${file.id}-sheet-${activeSheetIdx}`}
        headers={headers}
        rows={gridRows}
        searchQuery={searchQuery}
        showColumnLetters={true}
      />

      {/* Bottom Sheet Tabs + Status Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '4px 12px',
          borderTop: '1px solid var(--border-color)',
          background: 'var(--bg-surface)',
          fontSize: '0.74rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {(workbook?.sheets || []).map((sheet, idx) => {
            const active = idx === activeSheetIdx;
            return (
              <button
                key={`${sheet.name}-${idx}`}
                onClick={() => setActiveSheetIdx(idx)}
                style={{
                  padding: '4px 12px',
                  borderRadius: 5,
                  border: active ? '1px solid var(--primary)' : '1px solid transparent',
                  background: active ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                  color: active ? 'var(--primary)' : 'var(--text-muted)',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontSize: '0.75rem',
                }}
              >
                {sheet.name}
              </button>
            );
          })}
        </div>

        <span style={{ color: 'var(--text-dim)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          Sheet {activeSheetIdx + 1} of {workbook?.sheets.length || 1} • GridCraft Rust Engine
        </span>
      </div>
    </div>
  );
};
