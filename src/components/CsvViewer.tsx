import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import {
  Table,
  Edit3,
  Eye,
  Search,
  Download,
  Check,
  Save,
  ExternalLink,
  X,
} from 'lucide-react';
import type { FileItem } from '../types';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { isTauriRuntime, parseCsvCraft, type CsvDocumentDto } from '../utils/craftViewers';
import { SpreadsheetGrid, type GridRowData } from './SpreadsheetGrid';

interface CsvViewerProps {
  file: FileItem;
  onContentChange: (newContent: string) => void;
}

function parseCsvFallback(text: string): { delimiter: string; headers: string[]; rows: string[][] } {
  const trimmed = text.trim();
  if (!trimmed) return { delimiter: ',', headers: [], rows: [] };

  const firstLine = trimmed.split(/\r?\n/, 1)[0] || '';
  const candidates = [',', '\t', ';', '|'];
  let delimiter = ',';
  let bestCount = 0;
  for (const cand of candidates) {
    const count = firstLine.split(cand).length - 1;
    if (count > bestCount) {
      bestCount = count;
      delimiter = cand;
    }
  }

  const parsed: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) parsed.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) parsed.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) parsed.push(row);
  }

  if (parsed.length === 0) return { delimiter, headers: [], rows: [] };
  return {
    delimiter,
    headers: parsed[0],
    rows: parsed.slice(1),
  };
}

export const CsvViewer: React.FC<CsvViewerProps> = ({ file, onContentChange }) => {
  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;

  const [csvText, setCsvText] = useState<string>(file.content || '');
  const [viewMode, setViewMode] = useState<'grid' | 'raw'>(() => {
    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    return (saved.viewMode as 'grid' | 'raw') || 'grid';
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    return saved.searchQuery || '';
  });
  const [isSaved, setIsSaved] = useState<boolean>(true);
  const [craftCsv, setCraftCsv] = useState<CsvDocumentDto | null>(null);

  const lastSavedRef = useRef<string>(file.content || '');
  const scrollTopRef = useRef<number>(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setCraftCsv(null);
    if (isTauriRuntime() && file.fullPath && isSaved) {
      parseCsvCraft(file.fullPath)
        .then((res) => {
          if (!cancelled) setCraftCsv(res);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [file.id, file.fullPath, isSaved]);

  useLayoutEffect(() => {
    const next = file.content || '';
    lastSavedRef.current = next;
    setCsvText(next);
    setIsSaved(true);

    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    if (saved.searchQuery) setSearchQuery(saved.searchQuery);
    if (saved.viewMode === 'grid' || saved.viewMode === 'raw') setViewMode(saved.viewMode);
    if (saved.scrollTop) scrollTopRef.current = saved.scrollTop;
  }, [file.id, fileKey, isDuplicateTab]);

  useEffect(() => {
    if (file.content !== undefined && file.content !== lastSavedRef.current) {
      lastSavedRef.current = file.content;
      setCsvText(file.content);
      setIsSaved(true);
    }
  }, [file.content]);

  useEffect(() => {
    return () => {
      if (!isDuplicateTab) {
        saveFileState(fileKey, {
          scrollTop: scrollTopRef.current,
          searchQuery,
          viewMode,
        });
      }
    };
  }, [fileKey, isDuplicateTab, searchQuery, viewMode]);

  const handleManualSave = useCallback(() => {
    lastSavedRef.current = csvText;
    onContentChange(csvText);
    setIsSaved(true);
  }, [csvText, onContentChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleManualSave]);

  const parsed = useMemo(() => {
    if (isSaved && craftCsv && craftCsv.headers.length > 0) {
      return {
        delimiter: craftCsv.delimiter || ',',
        headers: craftCsv.headers,
        rows: craftCsv.rows,
        isCraft: true,
      };
    }
    const fb = parseCsvFallback(csvText);
    return { ...fb, isCraft: false };
  }, [isSaved, craftCsv, csvText]);

  const filteredRows: GridRowData[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: GridRowData[] = [];
    for (let i = 0; i < parsed.rows.length; i++) {
      const cells = parsed.rows[i];
      if (q && !cells.some((c) => c.toLowerCase().includes(q))) continue;
      out.push({
        rowIndex: i,
        cells: cells.map((value) => ({ value })),
      });
    }
    return out;
  }, [parsed.rows, searchQuery]);

  const handleExportCsv = () => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name.endsWith('.csv') ? file.name : `${file.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenExternal = async () => {
    if (file.fullPath && window.electronAPI?.openExternalFile) {
      await window.electronAPI.openExternalFile(file.fullPath);
    }
  };

  const delimiterLabel =
    parsed.delimiter === '\t' ? 'TSV' : parsed.delimiter === ';' ? 'CSV ;' : parsed.delimiter === '|' ? 'Pipe |' : 'CSV ,';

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
          <Table size={16} style={{ color: '#10b981' }} />
          <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>{file.name}</span>
          <span
            style={{
              fontSize: '0.7rem',
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#34d399',
              fontWeight: 700,
            }}
          >
            {parsed.rows.length.toLocaleString()} × {parsed.headers.length}
          </span>
        </div>

        {/* Mode Toggle */}
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className={`mode-pill ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            <Eye size={12} /> Grid
          </button>
          <button
            className={`mode-pill ${viewMode === 'raw' ? 'active' : ''}`}
            onClick={() => setViewMode('raw')}
          >
            <Edit3 size={12} /> Raw
          </button>
        </div>

        {/* Search */}
        {viewMode === 'grid' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '3px 9px',
              borderRadius: 6,
              background: 'var(--bg-main)',
              border: '1px solid var(--border-color)',
              minWidth: 200,
            }}
          >
            <Search size={13} style={{ color: 'var(--text-dim)' }} />
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter rows (Ctrl+F)..."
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
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className={`tool-btn save-btn ${isSaved ? 'saved' : 'pending'}`}
            onClick={handleManualSave}
            title="Save CSV (Ctrl+S)"
          >
            {isSaved ? <Check size={13} /> : <Save size={13} />}
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button className="tool-btn" onClick={handleExportCsv} title="Download CSV">
            <Download size={13} />
            <span>Export</span>
          </button>

          {file.fullPath && window.electronAPI?.openExternalFile && (
            <button className="tool-btn" onClick={handleOpenExternal} title="Open in External App">
              <ExternalLink size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {viewMode === 'grid' ? (
        <SpreadsheetGrid
          headers={parsed.headers}
          rows={filteredRows}
          searchQuery={searchQuery}
          initialScrollTop={scrollTopRef.current}
          onScrollTopChange={(top) => {
            scrollTopRef.current = top;
          }}
        />
      ) : (
        <textarea
          value={csvText}
          onChange={(e) => {
            const val = e.target.value;
            setCsvText(val);
            setIsSaved(val === lastSavedRef.current);
          }}
          spellCheck={false}
          style={{
            flex: 1,
            width: '100%',
            padding: '18px 22px',
            background: 'var(--bg-main)',
            color: 'var(--text-main)',
            border: 'none',
            outline: 'none',
            resize: 'none',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.86rem',
            lineHeight: 1.6,
          }}
        />
      )}

      {/* Status Bar */}
      <div
        style={{
          padding: '5px 14px',
          borderTop: '1px solid var(--border-color)',
          background: 'var(--bg-surface)',
          fontSize: '0.73rem',
          color: 'var(--text-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>
          {searchQuery.trim()
            ? `Showing ${filteredRows.length.toLocaleString()} of ${parsed.rows.length.toLocaleString()} rows`
            : `${parsed.rows.length.toLocaleString()} rows • ${parsed.headers.length} columns`}
        </span>
        <span style={{ color: 'var(--text-dim)' }}>
          {delimiterLabel} • {parsed.isCraft ? 'GridCraft Rust Parser' : 'CSV Engine'}
        </span>
      </div>
    </div>
  );
};
