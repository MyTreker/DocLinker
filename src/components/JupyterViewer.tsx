import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import {
  Play,
  PlayCircle,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  X,
  ChevronDown,
  ChevronRight,
  FileCode,
  FileText,
  Eraser,
  Edit3,
  Check,
  ZoomIn,
  Loader2,
  Code2,
  Save,
  RotateCcw,
  Copy,
  AlertCircle
} from 'lucide-react';
import katex from 'katex';
import type { FileItem, JupyterNotebookData, JupyterCell, JupyterCellOutput } from '../types';
import {
  parseNotebook,
  serializeNotebook,
  normalizeCellSource,
  ansiToHtml,
  generateCellId
} from '../utils/jupyterUtils';
import { executeNotebookCell, restartPythonKernel } from '../utils/jupyterRunner';
import { renderMarkdownToHtml } from '../utils/markdownUtils';
import { getFileState, saveFileState, type FileState } from '../utils/stateMemory';
import { JupyterCodeCellEditor } from './JupyterCodeCellEditor';

interface JupyterViewerProps {
  file: FileItem;
  onContentChange: (newContent: string) => void;
}

export const JupyterViewer: React.FC<JupyterViewerProps> = ({ file, onContentChange }) => {
  const isDuplicateTab = Boolean(file.isDuplicate || (file.tabId && file.tabId.includes('_dup_')));
  const fileKey = file.fullPath || file.id;

  const [notebook, setNotebook] = useState<JupyterNotebookData>(() => parseNotebook(file.content || ''));
  const [isSaved, setIsSaved] = useState<boolean>(true);
  const [activeCellId, setActiveCellId] = useState<string | null>(null);
  const [editingMdIds, setEditingMdIds] = useState<Record<string, boolean>>({});
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [isRunningAll, setIsRunningAll] = useState<boolean>(false);
  const [cellDurations, setCellDurations] = useState<Record<string, number>>({});
  const [collapsedOutputs, setCollapsedOutputs] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    return saved.searchQuery || '';
  });
  const [showSearch, setShowSearch] = useState<boolean>(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const currentScrollTopRef = useRef<number>(0);
  const notebookRef = useRef<JupyterNotebookData>(notebook);
  notebookRef.current = notebook;

  // Sync external file changes / tab switches
  useLayoutEffect(() => {
    const parsed = parseNotebook(file.content || '');
    setNotebook(parsed);
    setIsSaved(true);

    const saved: FileState = isDuplicateTab ? {} : getFileState(fileKey);
    if (saved.searchQuery) setSearchQuery(saved.searchQuery);
    if (saved.scrollTop && containerRef.current) {
      containerRef.current.scrollTop = saved.scrollTop;
    }
  }, [file.id, fileKey, isDuplicateTab, file.content]);

  // Save scroll position on unmount
  useEffect(() => {
    return () => {
      if (!isDuplicateTab && currentScrollTopRef.current > 0) {
        saveFileState(fileKey, { scrollTop: currentScrollTopRef.current, searchQuery });
      }
    };
  }, [fileKey, isDuplicateTab, searchQuery]);

  const commitChange = useCallback(
    (updated: JupyterNotebookData) => {
      setNotebook(updated);
      setIsSaved(false);
      onContentChange(serializeNotebook(updated));
      setTimeout(() => setIsSaved(true), 250);
    },
    [onContentChange]
  );

  // Ctrl+S explicit save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (containerRef.current && containerRef.current.contains(document.activeElement)) {
          e.preventDefault();
          onContentChange(serializeNotebook(notebookRef.current));
          setIsSaved(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContentChange]);

  const cwd = useMemo(() => {
    if (!file.fullPath) return undefined;
    const idx = Math.max(file.fullPath.lastIndexOf('/'), file.fullPath.lastIndexOf('\\'));
    return idx > 0 ? file.fullPath.slice(0, idx) : undefined;
  }, [file.fullPath]);

  const nextExecutionCount = useCallback((cells: JupyterCell[]) => {
    let maxCount = 0;
    for (const c of cells) {
      if (typeof c.execution_count === 'number' && c.execution_count > maxCount) {
        maxCount = c.execution_count;
      }
    }
    return maxCount + 1;
  }, []);

  const handleRunCell = useCallback(
    async (cellId: string, advance: boolean = false) => {
      const current = notebookRef.current;
      const idx = current.cells.findIndex((c) => (c.id || '') === cellId);
      if (idx < 0) return;
      const cell = current.cells[idx];

      if (cell.cell_type === 'markdown') {
        setEditingMdIds((prev) => ({ ...prev, [cellId]: false }));
        if (advance && idx + 1 < current.cells.length) {
          setActiveCellId(current.cells[idx + 1].id || null);
        }
        return;
      }

      const execNum = nextExecutionCount(current.cells);
      setRunningCellId(cellId);
      const result = await executeNotebookCell(current.cells, idx, cwd, fileKey, execNum);
      setRunningCellId(null);

      setCellDurations((prev) => ({ ...prev, [cellId]: result.durationMs }));

      const latest = notebookRef.current;
      const updatedCells = latest.cells.map((c, i) =>
        i === idx
          ? { ...c, execution_count: execNum, outputs: result.outputs }
          : c
      );

      commitChange({ ...latest, cells: updatedCells });

      if (advance) {
        if (idx + 1 < updatedCells.length) {
          setActiveCellId(updatedCells[idx + 1].id || null);
        } else {
          // Append a fresh code cell below when Shift+Enter on last cell (standard Jupyter behavior)
          const newId = generateCellId();
          const newCell: JupyterCell = {
            id: newId,
            cell_type: 'code',
            execution_count: null,
            metadata: {},
            source: [],
            outputs: []
          };
          commitChange({ ...latest, cells: [...updatedCells, newCell] });
          setActiveCellId(newId);
        }
      }
    },
    [cwd, fileKey, nextExecutionCount, commitChange]
  );

  const handleRunAll = useCallback(async () => {
    if (isRunningAll) return;
    setIsRunningAll(true);
    let working = notebookRef.current;
    let count = 1;

    for (let i = 0; i < working.cells.length; i++) {
      const c = working.cells[i];
      if (c.cell_type !== 'code') continue;
      const cid = c.id || `cell_${i}`;
      setRunningCellId(cid);
      const res = await executeNotebookCell(working.cells, i, cwd, fileKey, count);
      setCellDurations((prev) => ({ ...prev, [cid]: res.durationMs }));
      const nextCells = working.cells.map((item, j) =>
        j === i ? { ...item, execution_count: count, outputs: res.outputs } : item
      );
      working = { ...working, cells: nextCells };
      commitChange(working);
      count++;
    }

    setRunningCellId(null);
    setIsRunningAll(false);
  }, [isRunningAll, cwd, fileKey, commitChange]);

  const handleRestartKernel = useCallback(async () => {
    await restartPythonKernel(fileKey);
    setCellDurations({});
  }, [fileKey]);

  const handleAddCell = (type: 'code' | 'markdown', insertAt?: number) => {
    const newId = generateCellId();
    const newCell: JupyterCell = {
      id: newId,
      cell_type: type,
      metadata: {},
      source: [],
      ...(type === 'code' ? { execution_count: null, outputs: [] } : {})
    };
    const cells = [...notebook.cells];
    if (insertAt !== undefined && insertAt >= 0 && insertAt <= cells.length) {
      cells.splice(insertAt, 0, newCell);
    } else {
      cells.push(newCell);
    }
    commitChange({ ...notebook, cells });
    setActiveCellId(newId);
    if (type === 'markdown') {
      setEditingMdIds((prev) => ({ ...prev, [newId]: true }));
    }
  };

  const handleUpdateSource = useCallback(
    (cellId: string, newSource: string) => {
      const updatedCells = notebookRef.current.cells.map((c) =>
        c.id === cellId ? { ...c, source: newSource.split(/(?<=\n)/) } : c
      );
      commitChange({ ...notebookRef.current, cells: updatedCells });
    },
    [commitChange]
  );

  const handleDeleteCell = (cellId: string) => {
    const updatedCells = notebook.cells.filter((c) => c.id !== cellId);
    commitChange({ ...notebook, cells: updatedCells });
    if (activeCellId === cellId) setActiveCellId(null);
  };

  const handleMoveCell = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= notebook.cells.length) return;
    const cells = [...notebook.cells];
    const [moved] = cells.splice(idx, 1);
    cells.splice(target, 0, moved);
    commitChange({ ...notebook, cells });
  };

  const handleDuplicateCell = (idx: number) => {
    const src = notebook.cells[idx];
    if (!src) return;
    const newId = generateCellId();
    const copy: JupyterCell = {
      ...src,
      id: newId,
      execution_count: src.cell_type === 'code' ? null : undefined,
      outputs: src.cell_type === 'code' ? [] : undefined
    };
    const cells = [...notebook.cells];
    cells.splice(idx + 1, 0, copy);
    commitChange({ ...notebook, cells });
    setActiveCellId(newId);
  };

  const handleToggleCellType = (cellId: string) => {
    const updatedCells = notebook.cells.map((c) => {
      if (c.id !== cellId) return c;
      const nextType = c.cell_type === 'code' ? 'markdown' : 'code';
      return {
        ...c,
        cell_type: nextType,
        ...(nextType === 'code' ? { execution_count: null, outputs: c.outputs || [] } : {})
      } as JupyterCell;
    });
    commitChange({ ...notebook, cells: updatedCells });
    setEditingMdIds((prev) => ({ ...prev, [cellId]: true }));
  };

  const handleClearCellOutput = (cellId: string) => {
    const updatedCells = notebook.cells.map((c) =>
      c.id === cellId ? { ...c, execution_count: null, outputs: [] } : c
    );
    commitChange({ ...notebook, cells: updatedCells });
  };

  const handleClearAllOutputs = () => {
    const updatedCells = notebook.cells.map((c) =>
      c.cell_type === 'code' ? { ...c, execution_count: null, outputs: [] } : c
    );
    setCellDurations({});
    commitChange({ ...notebook, cells: updatedCells });
  };

  const filteredCells = useMemo(() => {
    if (!searchQuery.trim()) return notebook.cells;
    const q = searchQuery.toLowerCase();
    return notebook.cells.filter((c) => normalizeCellSource(c.source).toLowerCase().includes(q));
  }, [notebook.cells, searchQuery]);

  const kernelLabel = notebook.metadata?.kernelspec?.display_name || 'Python 3';
  const codeCount = notebook.cells.filter((c) => c.cell_type === 'code').length;
  const mdCount = notebook.cells.length - codeCount;

  return (
    <div
      ref={containerRef}
      className="jnb-root"
      onScroll={(e) => {
        if (!isDuplicateTab) currentScrollTopRef.current = e.currentTarget.scrollTop;
      }}
    >
      {/* Top Minimal VS Code / JupyterLab Toolbar */}
      <header className="jnb-toolbar">
        <div className="jnb-toolbar-left">
          <FileCode size={15} style={{ color: '#f97316', flexShrink: 0 }} />
          <span className="jnb-title" title={file.name}>{file.name}</span>
          <span className="jnb-kernel-pill" title="Python Kernel Status">
            <span className={`jnb-kernel-dot${runningCellId || isRunningAll ? ' busy' : ''}`} />
            {kernelLabel}
          </span>
          <span className="jnb-meta-pill">{codeCount} Code · {mdCount} MD</span>
        </div>

        <div className="jnb-toolbar-actions">
          <div className="jnb-segmented-group">
            <button type="button" className="jnb-btn" onClick={() => handleAddCell('code')} title="Add Code Cell">
              <Plus size={13} />
              <span>Code</span>
            </button>
            <button type="button" className="jnb-btn" onClick={() => handleAddCell('markdown')} title="Add Text (Markdown) Cell">
              <Plus size={13} />
              <span>Text</span>
            </button>
          </div>

          <button
            type="button"
            className="jnb-btn primary"
            onClick={handleRunAll}
            disabled={isRunningAll}
            title="Run All Code Cells"
          >
            {isRunningAll ? <Loader2 size={13} className="spin" /> : <PlayCircle size={13} />}
            <span>{isRunningAll ? 'Running...' : 'Run All'}</span>
          </button>
          <button type="button" className="jnb-btn" onClick={handleRestartKernel} title="Restart Python Kernel">
            <RotateCcw size={13} />
            <span>Restart</span>
          </button>
          <button type="button" className="jnb-btn" onClick={handleClearAllOutputs} title="Clear All Outputs">
            <Eraser size={13} />
            <span>Clear</span>
          </button>

          <div className="jnb-sep" />

          <button
            type="button"
            className={`jnb-btn icon-only${showSearch || searchQuery ? ' active' : ''}`}
            onClick={() => setShowSearch((p) => !p)}
            title="Filter Cells"
          >
            <Search size={13} />
          </button>

          <button
            type="button"
            className={`jnb-save-dot ${isSaved ? 'saved' : 'dirty'}`}
            onClick={() => {
              onContentChange(serializeNotebook(notebookRef.current));
              setIsSaved(true);
            }}
            title="Save Notebook (Ctrl+S)"
          >
            {isSaved ? <Check size={12} /> : <Save size={12} />}
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </header>

      {/* Optional Filter Bar */}
      {(showSearch || searchQuery) && (
        <div className="jnb-search-bar">
          <Search size={13} style={{ color: 'var(--text-dim)' }} />
          <input
            type="text"
            className="jnb-search-input"
            placeholder="Filter notebook cells..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          {searchQuery && (
            <span className="jnb-search-count">{filteredCells.length} / {notebook.cells.length}</span>
          )}
          <button
            type="button"
            className="jnb-icon-btn"
            onClick={() => {
              setSearchQuery('');
              setShowSearch(false);
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Notebook Cells Stream */}
      <div className="jnb-cells-container">
        {filteredCells.length === 0 ? (
          <div className="jnb-empty">
            <FileCode size={32} style={{ opacity: 0.35, marginBottom: 8 }} />
            <p>{searchQuery ? 'No matching cells found.' : 'This notebook has no cells yet.'}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" className="jnb-btn primary" onClick={() => handleAddCell('code')}>
                <Plus size={13} /> Add Code Cell
              </button>
              <button type="button" className="jnb-btn" onClick={() => handleAddCell('markdown')}>
                <Plus size={13} /> Add Markdown Cell
              </button>
            </div>
          </div>
        ) : (
          filteredCells.map((cell, idx) => {
            const cellId = cell.id || `cell_${idx}`;
            const sourceStr = normalizeCellSource(cell.source);
            const isActive = activeCellId === cellId;
            const isRunning = runningCellId === cellId;
            const isEditingMd = Boolean(editingMdIds[cellId]);
            const outputs = cell.outputs || [];
            const isOutCollapsed = Boolean(collapsedOutputs[cellId]);
            const hasError = outputs.some((o) => o.output_type === 'error');
            const duration = cellDurations[cellId];
            const realIdx = notebook.cells.findIndex((c) => c.id === cellId);
            const insertIndex = realIdx >= 0 ? realIdx : idx;

            return (
              <React.Fragment key={cellId}>
                <div
                  className={`jnb-cell${isActive ? ' active' : ''}${cell.cell_type === 'markdown' ? ' is-md' : ' is-code'}${isRunning ? ' is-running' : ''}${hasError ? ' has-error' : ''}`}
                  onClick={() => setActiveCellId(cellId)}
                >
                  {/* Integrated Cell Header Strip */}
                  <div className="jnb-cell-header">
                    <div className="jnb-cell-meta">
                      {cell.cell_type === 'code' ? (
                        <>
                          <button
                            type="button"
                            className={`jnb-run-gutter-btn${isRunning ? ' running' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRunCell(cellId, false);
                            }}
                            title="Run cell (Shift+Enter)"
                          >
                            {isRunning ? <Loader2 size={11} className="spin" /> : <Play size={11} />}
                          </button>
                          <span className="jnb-exec-count">
                            {isRunning ? 'Running…' : `In [${cell.execution_count ?? ' '}]`}
                          </span>
                          {duration !== undefined && (
                            <span className="jnb-duration">{duration}ms</span>
                          )}
                          {hasError && (
                            <span className="jnb-cell-error-pill">
                              <AlertCircle size={10} /> Error
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="jnb-md-badge">Markdown</span>
                      )}
                      {isActive && <span className="jnb-active-pill">Selected</span>}
                    </div>

                    <div className="jnb-cell-actions">
                      {cell.cell_type === 'markdown' && (
                        <button
                          type="button"
                          className="jnb-icon-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingMdIds((p) => ({ ...p, [cellId]: !isEditingMd }));
                          }}
                          title={isEditingMd ? 'Preview Markdown' : 'Edit Markdown'}
                        >
                          {isEditingMd ? <Check size={12} /> : <Edit3 size={12} />}
                        </button>
                      )}

                      <button
                        type="button"
                        className="jnb-icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateCell(insertIndex);
                        }}
                        title="Duplicate Cell"
                      >
                        <Copy size={12} />
                      </button>

                      <button
                        type="button"
                        className="jnb-icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleCellType(cellId);
                        }}
                        title={cell.cell_type === 'code' ? 'Convert to Markdown' : 'Convert to Code'}
                      >
                        {cell.cell_type === 'code' ? <FileText size={12} /> : <Code2 size={12} />}
                      </button>

                      <button
                        type="button"
                        className="jnb-icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveCell(insertIndex, -1);
                        }}
                        disabled={insertIndex === 0}
                        title="Move Cell Up"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        className="jnb-icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveCell(insertIndex, 1);
                        }}
                        disabled={insertIndex === notebook.cells.length - 1}
                        title="Move Cell Down"
                      >
                        <ArrowDown size={12} />
                      </button>

                      {cell.cell_type === 'code' && outputs.length > 0 && (
                        <button
                          type="button"
                          className="jnb-icon-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleClearCellOutput(cellId);
                          }}
                          title="Clear Output"
                        >
                          <Eraser size={12} />
                        </button>
                      )}

                      <button
                        type="button"
                        className="jnb-icon-btn danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCell(cellId);
                        }}
                        title="Delete Cell"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Cell Input Row */}
                  <div className="jnb-cell-row">
                    <div className="jnb-cell-body">
                    {cell.cell_type === 'code' ? (
                      <div className="jnb-editor-box">
                        <JupyterCodeCellEditor
                          value={sourceStr}
                          language="python"
                          onChange={(val) => handleUpdateSource(cellId, val)}
                          onRunCell={(advance) => handleRunCell(cellId, advance)}
                          onFocus={() => setActiveCellId(cellId)}
                        />
                      </div>
                    ) : isEditingMd ? (
                      <div className="jnb-editor-box md-edit">
                        <JupyterCodeCellEditor
                          value={sourceStr}
                          language="markdown"
                          autoFocus
                          onChange={(val) => handleUpdateSource(cellId, val)}
                          onRunCell={(advance) => handleRunCell(cellId, advance)}
                          onFocus={() => setActiveCellId(cellId)}
                        />
                        <div className="jnb-md-footer">
                          <span>Shift+Enter to render</span>
                          <button
                            type="button"
                            className="jnb-btn primary"
                            style={{ height: 22, padding: '0 8px', fontSize: '0.7rem' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingMdIds((p) => ({ ...p, [cellId]: false }));
                            }}
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="jnb-md-rendered markdown-preview-body"
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingMdIds((p) => ({ ...p, [cellId]: true }));
                        }}
                        title="Double-click to edit Markdown"
                        dangerouslySetInnerHTML={{
                          __html: sourceStr.trim()
                            ? renderMarkdownToHtml(sourceStr)
                            : '<span style="opacity:0.45;font-style:italic">Empty markdown cell (double-click to edit)</span>'
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* Cell Outputs */}
                {cell.cell_type === 'code' && outputs.length > 0 && (
                  <div className="jnb-output-row">
                    <div className="jnb-gutter">
                      <button
                        type="button"
                        className="jnb-collapse-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsedOutputs((p) => ({ ...p, [cellId]: !isOutCollapsed }));
                        }}
                        title={isOutCollapsed ? 'Expand Output' : 'Collapse Output'}
                      >
                        {isOutCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                      </button>
                    </div>

                    <div className="jnb-outputs-wrap">
                      {isOutCollapsed ? (
                        <div className="jnb-output-collapsed" onClick={() => setCollapsedOutputs((p) => ({ ...p, [cellId]: false }))}>
                          Output collapsed ({outputs.length} item{outputs.length > 1 ? 's' : ''})
                        </div>
                      ) : (
                        outputs.map((out, oIdx) => (
                          <JupyterOutputRenderer key={oIdx} output={out} onZoomImage={setZoomedImage} />
                        ))
                      )}
                    </div>
                  </div>
                )}

                </div>

                {/* Subtle Insert-Below Trigger */}
                {!searchQuery && (
                  <div className="jnb-insert-divider">
                    <div className="jnb-insert-pills">
                      <button
                        type="button"
                        className="jnb-insert-pill"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddCell('code', insertIndex + 1);
                        }}
                      >
                        <Plus size={11} /> Code
                      </button>
                      <button
                        type="button"
                        className="jnb-insert-pill"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddCell('markdown', insertIndex + 1);
                        }}
                      >
                        <Plus size={11} /> Text
                      </button>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })
        )}

        {filteredCells.length > 0 && (
          <div className="jnb-bottom-add">
            <button type="button" className="jnb-btn" onClick={() => handleAddCell('code')}>
              <Plus size={13} /> Code
            </button>
            <button type="button" className="jnb-btn" onClick={() => handleAddCell('markdown')}>
              <Plus size={13} /> Text
            </button>
          </div>
        )}
      </div>

      {/* Image Output Lightbox */}
      {zoomedImage && (
        <div className="jnb-lightbox" onClick={() => setZoomedImage(null)}>
          <button type="button" className="jnb-lightbox-close" onClick={() => setZoomedImage(null)}>
            <X size={18} />
          </button>
          <img src={zoomedImage} alt="Cell Output" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
};

const JupyterErrorCard: React.FC<{ output: JupyterCellOutput }> = ({ output }) => {
  const [showTraceback, setShowTraceback] = useState<boolean>(true);
  const [copiedErr, setCopiedErr] = useState<boolean>(false);
  const ename = output.ename || 'Error';
  const evalue = output.evalue || '';
  const tb = output.traceback && output.traceback.length > 0
    ? output.traceback.join('\n')
    : `${ename}${evalue ? `: ${evalue}` : ''}`;

  const handleCopyError = (e: React.MouseEvent) => {
    e.stopPropagation();
    const plainTb = tb.replace(/\x1b\[[0-9;]*m/g, '');
    navigator.clipboard.writeText(plainTb).catch(() => {});
    setCopiedErr(true);
    setTimeout(() => setCopiedErr(false), 1200);
  };

  return (
    <div className="jnb-out-error">
      <div className="jnb-out-error-header">
        <div className="jnb-out-error-heading">
          <AlertCircle size={14} className="jnb-out-error-icon" />
          <span className="jnb-out-error-badge">{ename}</span>
          {evalue && <span className="jnb-out-error-msg">{evalue}</span>}
        </div>
        <div className="jnb-out-error-actions">
          <button
            type="button"
            className="jnb-out-error-btn"
            onClick={handleCopyError}
            title="Copy error & traceback"
          >
            {copiedErr ? <Check size={11} /> : <Copy size={11} />}
            <span>{copiedErr ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            className="jnb-out-error-btn"
            onClick={(e) => {
              e.stopPropagation();
              setShowTraceback((p) => !p);
            }}
            title={showTraceback ? 'Hide traceback' : 'Show traceback'}
          >
            {showTraceback ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <span>{showTraceback ? 'Hide' : 'Details'}</span>
          </button>
        </div>
      </div>
      {showTraceback && (
        <div className="jnb-out-error-body">
          <pre className="jnb-out-pre" dangerouslySetInnerHTML={{ __html: ansiToHtml(tb) }} />
        </div>
      )}
    </div>
  );
};

/* ────────────────── Rich Output Renderer ────────────────── */
const JupyterOutputRenderer: React.FC<{
  output: JupyterCellOutput;
  onZoomImage: (src: string) => void;
}> = ({ output, onZoomImage }) => {
  if (output.output_type === 'error') {
    return <JupyterErrorCard output={output} />;
  }

  if (output.output_type === 'stream') {
    const txt = normalizeCellSource(output.text);
    return (
      <div className={`jnb-out-stream${output.name === 'stderr' ? ' stderr' : ''}`}>
        <pre className="jnb-out-pre" dangerouslySetInnerHTML={{ __html: ansiToHtml(txt) }} />
      </div>
    );
  }

  const data = output.data || {};
  const png = data['image/png'] ? normalizeCellSource(data['image/png']) : '';
  const jpeg = data['image/jpeg'] ? normalizeCellSource(data['image/jpeg']) : '';
  const svg = data['image/svg+xml'] ? normalizeCellSource(data['image/svg+xml']) : '';
  const html = data['text/html'] ? normalizeCellSource(data['text/html']) : '';
  const latex = data['text/latex'] ? normalizeCellSource(data['text/latex']) : '';
  const json = data['application/json'] ? JSON.stringify(data['application/json'], null, 2) : '';
  const plain = data['text/plain'] ? normalizeCellSource(data['text/plain']) : '';

  if (png || jpeg) {
    const src = png
      ? (png.startsWith('data:') ? png : `data:image/png;base64,${png.replace(/\s/g, '')}`)
      : (jpeg.startsWith('data:') ? jpeg : `data:image/jpeg;base64,${jpeg.replace(/\s/g, '')}`);
    return (
      <div className="jnb-out-image" onClick={() => onZoomImage(src)} title="Click to zoom">
        <img src={src} alt="Output" />
        <span className="jnb-zoom-hint"><ZoomIn size={12} /></span>
      </div>
    );
  }

  if (svg) {
    return <div className="jnb-out-svg" dangerouslySetInnerHTML={{ __html: svg }} />;
  }

  if (html) {
    return <div className="jnb-out-html" dangerouslySetInnerHTML={{ __html: html }} />;
  }

  if (latex) {
    let rendered = latex;
    try {
      rendered = katex.renderToString(latex.replace(/^\$\$|\$\$$/g, '').trim(), {
        throwOnError: false,
        displayMode: true
      });
    } catch {}
    return <div className="jnb-out-latex" dangerouslySetInnerHTML={{ __html: rendered }} />;
  }

  if (json) {
    return <pre className="jnb-out-pre">{json}</pre>;
  }

  if (plain) {
    return <pre className="jnb-out-pre" dangerouslySetInnerHTML={{ __html: ansiToHtml(plain) }} />;
  }

  return null;
};
