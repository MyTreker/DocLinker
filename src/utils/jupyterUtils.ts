import AnsiToHtml from 'ansi-to-html';
import type { JupyterNotebookData, JupyterCell } from '../types';

// ANSI terminal colorizer instance with NoteStack dark & light theme friendly palette
const ansiConverter = new AnsiToHtml({
  fg: '#f3f4f6',
  bg: '#111827',
  newline: true,
  escapeXML: true,
  colors: {
    0: '#1f293d',   // Black
    1: '#f87171',   // Red
    2: '#34d399',   // Green
    3: '#fbbf24',   // Yellow
    4: '#60a5fa',   // Blue
    5: '#c084fc',   // Magenta
    6: '#38bdf8',   // Cyan
    7: '#f3f4f6',   // White
    8: '#6b7280',   // Bright Black
    9: '#ef4444',   // Bright Red
    10: '#10b981',  // Bright Green
    11: '#f59e0b',  // Bright Yellow
    12: '#3b82f6',  // Bright Blue
    13: '#a855f7',  // Bright Magenta
    14: '#06b6d4',  // Bright Cyan
    15: '#ffffff'   // Bright White
  }
});

/**
 * Safely converts raw ANSI escape codes into HTML spans
 */
export function ansiToHtml(rawAnsi: string): string {
  if (!rawAnsi) return '';
  try {
    return ansiConverter.toHtml(rawAnsi);
  } catch (err) {
    // Fallback: strip ANSI codes
    return rawAnsi
      .replace(/\u001b\[[0-9;]*[mGKF]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}

/**
 * Normalizes cell source from string | string[] into a single string
 */
export function normalizeCellSource(source: string | string[] | undefined | null): string {
  if (!source) return '';
  if (Array.isArray(source)) {
    return source.join('');
  }
  return String(source);
}

/**
 * Splits a single string source into standard Jupyter string array format
 */
export function splitCellSource(source: string): string[] {
  if (!source) return [''];
  const lines = source.split('\n');
  return lines.map((line, index) => index < lines.length - 1 ? line + '\n' : line);
}

/**
 * Generates a unique cell ID
 */
export function generateCellId(): string {
  return `cell-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

/**
 * Parses raw .ipynb JSON string safely into JupyterNotebookData.
 * Falls back gracefully for empty, non-JSON or raw text content.
 */
export function parseNotebook(rawJson: string): JupyterNotebookData {
  if (!rawJson || !rawJson.trim()) {
    return createEmptyNotebook();
  }

  try {
    const parsed = JSON.parse(rawJson);
    
    if (parsed && typeof parsed === 'object') {
      const rawCells = Array.isArray(parsed.cells) ? parsed.cells : [];
      
      const sanitizedCells: JupyterCell[] = rawCells.map((c: any) => {
        const cellType: 'code' | 'markdown' | 'raw' = 
          (c.cell_type === 'markdown' || c.cell_type === 'code' || c.cell_type === 'raw') 
            ? c.cell_type 
            : 'code';
            
        return {
          id: c.id || generateCellId(),
          cell_type: cellType,
          metadata: (c.metadata && typeof c.metadata === 'object') ? c.metadata : {},
          source: c.source ?? '',
          execution_count: typeof c.execution_count === 'number' ? c.execution_count : null,
          outputs: Array.isArray(c.outputs) ? c.outputs.map((out: any) => ({
            output_type: out.output_type || 'stream',
            name: out.name,
            text: out.text,
            data: out.data,
            metadata: out.metadata,
            execution_count: out.execution_count,
            ename: out.ename,
            evalue: out.evalue,
            traceback: out.traceback
          })) : []
        };
      });

      return {
        cells: sanitizedCells.length > 0 ? sanitizedCells : createEmptyNotebook().cells,
        metadata: {
          kernelspec: {
            name: parsed.metadata?.kernelspec?.name || 'python3',
            display_name: parsed.metadata?.kernelspec?.display_name || 'Python 3 (ipykernel)',
            language: parsed.metadata?.kernelspec?.language || 'python'
          },
          language_info: {
            name: parsed.metadata?.language_info?.name || 'python',
            version: parsed.metadata?.language_info?.version || '3.11.0',
            pygments_lexer: 'ipython3',
            ...parsed.metadata?.language_info
          },
          ...parsed.metadata
        },
        nbformat: parsed.nbformat || 4,
        nbformat_minor: parsed.nbformat_minor || 5
      };
    }
  } catch {
    // If JSON parsing fails (e.g. user created an empty file or raw python file was named .ipynb)
    return {
      cells: [
        {
          id: generateCellId(),
          cell_type: 'markdown',
          metadata: {},
          source: '# Untitled Notebook\n\n*Recovered or initialized notebook.*'
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: rawJson.trim() ? rawJson : '# Write Python code here\nprint("Hello from noDir Jupyter!")',
          execution_count: 1,
          outputs: []
        }
      ],
      metadata: {
        kernelspec: {
          name: 'python3',
          display_name: 'Python 3 (ipykernel)',
          language: 'python'
        },
        language_info: {
          name: 'python',
          version: '3.11.0'
        }
      },
      nbformat: 4,
      nbformat_minor: 5
    };
  }

  return createEmptyNotebook();
}

/**
 * Serializes JupyterNotebookData into formatted .ipynb JSON string
 */
export function serializeNotebook(notebook: JupyterNotebookData): string {
  const sanitized: JupyterNotebookData = {
    cells: notebook.cells.map(c => ({
      id: c.id || generateCellId(),
      cell_type: c.cell_type,
      metadata: c.metadata || {},
      source: Array.isArray(c.source) ? c.source : splitCellSource(c.source || ''),
      ...(c.cell_type === 'code' ? {
        execution_count: c.execution_count ?? null,
        outputs: c.outputs || []
      } : {})
    })),
    metadata: {
      kernelspec: {
        name: notebook.metadata?.kernelspec?.name || 'python3',
        display_name: notebook.metadata?.kernelspec?.display_name || 'Python 3 (ipykernel)',
        language: notebook.metadata?.kernelspec?.language || 'python'
      },
      language_info: {
        name: notebook.metadata?.language_info?.name || 'python',
        version: notebook.metadata?.language_info?.version || '3.11.0',
        pygments_lexer: 'ipython3',
        ...notebook.metadata?.language_info
      },
      ...notebook.metadata
    },
    nbformat: notebook.nbformat || 4,
    nbformat_minor: notebook.nbformat_minor || 5
  };

  return JSON.stringify(sanitized, null, 2);
}

/**
 * Creates a fresh empty Jupyter Notebook
 */
export function createEmptyNotebook(title: string = 'Untitled Notebook'): JupyterNotebookData {
  return {
    cells: [
      {
        id: generateCellId(),
        cell_type: 'markdown',
        metadata: {},
        source: `# ${title}\n\nWelcome to your Jupyter Notebook in **noDir**. Write Markdown documentation, execute Python computations, and inspect rich visual outputs.`
      },
      {
        id: generateCellId(),
        cell_type: 'code',
        metadata: {},
        source: `import numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\n\nprint("Jupyter Notebook Ready")`,
        execution_count: 1,
        outputs: [
          {
            output_type: 'stream',
            name: 'stdout',
            text: ['Jupyter Notebook Ready\n']
          }
        ]
      }
    ],
    metadata: {
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3 (ipykernel)',
        language: 'python'
      },
      language_info: {
        name: 'python',
        version: '3.11.0',
        pygments_lexer: 'ipython3'
      }
    },
    nbformat: 4,
    nbformat_minor: 5
  };
}

/**
 * Creates a valid Jupyter Notebook JSON string from Markdown text
 */
export function createNotebookFromText(title: string, markdownText: string): string {
  const nb: JupyterNotebookData = {
    cells: [
      {
        id: generateCellId(),
        cell_type: 'markdown',
        metadata: {},
        source: `# ${title}\n\n${markdownText}`
      },
      {
        id: generateCellId(),
        cell_type: 'code',
        metadata: {},
        source: '# Python computation\nimport numpy as np\nimport pandas as pd\n\nprint("Notebook initialized")',
        execution_count: null,
        outputs: []
      }
    ],
    metadata: {
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3 (ipykernel)',
        language: 'python'
      },
      language_info: {
        name: 'python',
        version: '3.11.0',
        pygments_lexer: 'ipython3'
      }
    },
    nbformat: 4,
    nbformat_minor: 5
  };
  return serializeNotebook(nb);
}

/**
 * Converts a Jupyter Notebook into standard Markdown (.md) document
 */
export function exportNotebookToMarkdown(notebook: JupyterNotebookData): string {
  const parts: string[] = [];

  for (const cell of notebook.cells) {
    const rawSource = normalizeCellSource(cell.source);

    if (cell.cell_type === 'markdown') {
      if (rawSource.trim()) {
        parts.push(rawSource.trim());
      }
    } else if (cell.cell_type === 'code') {
      parts.push(`\`\`\`python\n${rawSource}\n\`\`\``);

      if (cell.outputs && cell.outputs.length > 0) {
        for (const out of cell.outputs) {
          if (out.output_type === 'stream') {
            const text = normalizeCellSource(out.text);
            if (text.trim()) {
              parts.push(`*Output:*\n\`\`\`text\n${text.trim()}\n\`\`\``);
            }
          } else if (out.output_type === 'execute_result' || out.output_type === 'display_data') {
            if (out.data?.['text/plain']) {
              const plain = normalizeCellSource(out.data['text/plain']);
              if (plain.trim()) {
                parts.push(`*Result:*\n\`\`\`text\n${plain.trim()}\n\`\`\``);
              }
            }
            if (out.data?.['text/latex']) {
              const latex = normalizeCellSource(out.data['text/latex']);
              parts.push(`$$\n${latex.trim()}\n$$`);
            }
          } else if (out.output_type === 'error') {
            const errName = out.ename || 'Error';
            const errVal = out.evalue || '';
            parts.push(`> ⚠️ **${errName}**: ${errVal}`);
          }
        }
      }
    } else if (cell.cell_type === 'raw') {
      if (rawSource.trim()) {
        parts.push(`\`\`\`text\n${rawSource.trim()}\n\`\`\``);
      }
    }
  }

  return parts.join('\n\n');
}

/**
 * Helper: Add a cell at a specific index or append to end
 */
export function addCellToNotebook(
  notebook: JupyterNotebookData,
  cellType: 'code' | 'markdown' | 'raw',
  atIndex?: number,
  initialContent: string = ''
): JupyterNotebookData {
  const newCell: JupyterCell = {
    id: generateCellId(),
    cell_type: cellType,
    metadata: {},
    source: initialContent,
    ...(cellType === 'code' ? { execution_count: null, outputs: [] } : {})
  };

  const newCells = [...notebook.cells];
  if (typeof atIndex === 'number' && atIndex >= 0 && atIndex <= newCells.length) {
    newCells.splice(atIndex, 0, newCell);
  } else {
    newCells.push(newCell);
  }

  return {
    ...notebook,
    cells: newCells
  };
}

/**
 * Helper: Update cell source
 */
export function updateCellInNotebook(
  notebook: JupyterNotebookData,
  cellIndex: number,
  newSource: string
): JupyterNotebookData {
  if (cellIndex < 0 || cellIndex >= notebook.cells.length) return notebook;

  const newCells = [...notebook.cells];
  newCells[cellIndex] = {
    ...newCells[cellIndex],
    source: newSource
  };

  return {
    ...notebook,
    cells: newCells
  };
}

/**
 * Helper: Delete cell at index
 */
export function deleteCellFromNotebook(
  notebook: JupyterNotebookData,
  cellIndex: number
): JupyterNotebookData {
  if (cellIndex < 0 || cellIndex >= notebook.cells.length) return notebook;

  const newCells = notebook.cells.filter((_, idx) => idx !== cellIndex);
  // Ensure notebook has at least one cell
  if (newCells.length === 0) {
    newCells.push({
      id: generateCellId(),
      cell_type: 'code',
      metadata: {},
      source: '# Write python code here\n',
      execution_count: null,
      outputs: []
    });
  }

  return {
    ...notebook,
    cells: newCells
  };
}

/**
 * Helper: Move cell up or down
 */
export function moveCellInNotebook(
  notebook: JupyterNotebookData,
  fromIndex: number,
  toIndex: number
): JupyterNotebookData {
  if (
    fromIndex < 0 || 
    fromIndex >= notebook.cells.length || 
    toIndex < 0 || 
    toIndex >= notebook.cells.length || 
    fromIndex === toIndex
  ) {
    return notebook;
  }

  const newCells = [...notebook.cells];
  const [movedCell] = newCells.splice(fromIndex, 1);
  newCells.splice(toIndex, 0, movedCell);

  return {
    ...notebook,
    cells: newCells
  };
}

/**
 * Helper: Toggle collapsed output on a cell
 */
export function toggleCellOutputCollapse(
  notebook: JupyterNotebookData,
  cellIndex: number
): JupyterNotebookData {
  if (cellIndex < 0 || cellIndex >= notebook.cells.length) return notebook;

  const targetCell = notebook.cells[cellIndex];
  const newCells = [...notebook.cells];
  newCells[cellIndex] = {
    ...targetCell,
    metadata: {
      ...targetCell.metadata,
      collapsed: !targetCell.metadata?.collapsed
    }
  };

  return {
    ...notebook,
    cells: newCells
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Rich SVG Charts for AI Notebook Templates
// ─────────────────────────────────────────────────────────────────────────────

const ML_REGRESSION_SVG = `
<svg viewBox="0 0 680 340" width="100%" height="340" xmlns="http://www.w3.org/2000/svg" style="background:#0f172a; border-radius:10px; font-family:var(--font-mono, monospace);">
  <defs>
    <linearGradient id="regGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#818cf8" stop-opacity="0.8"/>
    </linearGradient>
    <linearGradient id="areaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#6366f1" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="#6366f1" stop-opacity="0.0"/>
    </linearGradient>
  </defs>

  <!-- Title & Legend -->
  <text x="340" y="28" fill="#f3f4f6" font-size="14" font-weight="700" text-anchor="middle">Linear Regression Model Fit vs Ground Truth ($R^2 = 0.942$)</text>
  <rect x="460" y="45" width="12" height="12" rx="3" fill="#38bdf8"/>
  <text x="480" y="55" fill="#94a3b8" font-size="11">Data Points $(x_i, y_i)$</text>
  <line x1="460" y1="72" x2="475" y2="72" stroke="#f43f5e" stroke-width="3"/>
  <text x="480" y="76" fill="#94a3b8" font-size="11">Fit: $\\hat{y} = 2.45x + 12.8$</text>

  <!-- Grid lines -->
  <g stroke="#334155" stroke-width="0.75" stroke-dasharray="4 4">
    <line x1="60" y1="280" x2="630" y2="280"/>
    <line x1="60" y1="225" x2="630" y2="225"/>
    <line x1="60" y1="170" x2="630" y2="170"/>
    <line x1="60" y1="115" x2="630" y2="115"/>
    <line x1="60" y1="60" x2="630" y2="60"/>
    
    <line x1="60" y1="60" x2="60" y2="280"/>
    <line x1="174" y1="60" x2="174" y2="280"/>
    <line x1="288" y1="60" x2="288" y2="280"/>
    <line x1="402" y1="60" x2="402" y2="280"/>
    <line x1="516" y1="60" x2="516" y2="280"/>
    <line x1="630" y1="60" x2="630" y2="280"/>
  </g>

  <!-- Axis Labels -->
  <text x="60" y="298" fill="#64748b" font-size="10" text-anchor="middle">0</text>
  <text x="174" y="298" fill="#64748b" font-size="10" text-anchor="middle">20</text>
  <text x="288" y="298" fill="#64748b" font-size="10" text-anchor="middle">40</text>
  <text x="402" y="298" fill="#64748b" font-size="10" text-anchor="middle">60</text>
  <text x="516" y="298" fill="#64748b" font-size="10" text-anchor="middle">80</text>
  <text x="630" y="298" fill="#64748b" font-size="10" text-anchor="middle">100</text>
  <text x="345" y="322" fill="#94a3b8" font-size="12" font-weight="600" text-anchor="middle">Feature Variable ($X$)</text>

  <text x="48" y="284" fill="#64748b" font-size="10" text-anchor="end">0</text>
  <text x="48" y="229" fill="#64748b" font-size="10" text-anchor="end">50</text>
  <text x="48" y="174" fill="#64748b" font-size="10" text-anchor="end">100</text>
  <text x="48" y="119" fill="#64748b" font-size="10" text-anchor="end">150</text>
  <text x="48" y="64" fill="#64748b" font-size="10" text-anchor="end">200</text>
  <text x="20" y="170" fill="#94a3b8" font-size="12" font-weight="600" text-anchor="middle" transform="rotate(-90 20 170)">Target ($Y$)</text>

  <!-- Confidence Area -->
  <polygon points="60,250 630,80 630,110 60,265" fill="url(#areaGrad)"/>

  <!-- Regression Line -->
  <line x1="60" y1="258" x2="630" y2="95" stroke="#f43f5e" stroke-width="3.5" stroke-linecap="round"/>

  <!-- Scatter points -->
  <g fill="#38bdf8" stroke="#0284c7" stroke-width="1.5">
    <circle cx="85" cy="245" r="4.5"/>
    <circle cx="110" cy="238" r="4.5"/>
    <circle cx="140" cy="230" r="4.5"/>
    <circle cx="165" cy="215" r="4.5"/>
    <circle cx="190" cy="225" r="4.5"/>
    <circle cx="215" cy="200" r="4.5"/>
    <circle cx="240" cy="195" r="4.5"/>
    <circle cx="270" cy="180" r="4.5"/>
    <circle cx="300" cy="175" r="4.5"/>
    <circle cx="325" cy="160" r="4.5"/>
    <circle cx="360" cy="168" r="4.5"/>
    <circle cx="390" cy="150" r="4.5"/>
    <circle cx="420" cy="138" r="4.5"/>
    <circle cx="450" cy="130" r="4.5"/>
    <circle cx="480" cy="120" r="4.5"/>
    <circle cx="510" cy="128" r="4.5"/>
    <circle cx="540" cy="110" r="4.5"/>
    <circle cx="575" cy="102" r="4.5"/>
    <circle cx="605" cy="98" r="4.5"/>
  </g>
</svg>
`.trim();

const LOSS_CONVERGENCE_SVG = `
<svg viewBox="0 0 680 320" width="100%" height="320" xmlns="http://www.w3.org/2000/svg" style="background:#0f172a; border-radius:10px; font-family:var(--font-mono, monospace);">
  <!-- Title -->
  <text x="340" y="28" fill="#f3f4f6" font-size="14" font-weight="700" text-anchor="middle">Neural Network Training &amp; Validation Loss Curves</text>
  
  <!-- Legend -->
  <line x1="450" y1="52" x2="475" y2="52" stroke="#10b981" stroke-width="3"/>
  <text x="482" y="56" fill="#94a3b8" font-size="11">Training Loss</text>
  <line x1="450" y1="72" x2="475" y2="72" stroke="#f59e0b" stroke-width="3" stroke-dasharray="4 3"/>
  <text x="482" y="76" fill="#94a3b8" font-size="11">Validation Loss</text>

  <!-- Grid lines -->
  <g stroke="#334155" stroke-width="0.75" stroke-dasharray="4 4">
    <line x1="60" y1="260" x2="630" y2="260"/>
    <line x1="60" y1="205" x2="630" y2="205"/>
    <line x1="60" y1="150" x2="630" y2="150"/>
    <line x1="60" y1="95" x2="630" y2="95"/>
    <line x1="60" y1="40" x2="630" y2="40"/>
  </g>

  <!-- Axis numbers -->
  <text x="60" y="278" fill="#64748b" font-size="10" text-anchor="middle">Epoch 0</text>
  <text x="202" y="278" fill="#64748b" font-size="10" text-anchor="middle">Epoch 25</text>
  <text x="345" y="278" fill="#64748b" font-size="10" text-anchor="middle">Epoch 50</text>
  <text x="487" y="278" fill="#64748b" font-size="10" text-anchor="middle">Epoch 75</text>
  <text x="630" y="278" fill="#64748b" font-size="10" text-anchor="middle">Epoch 100</text>

  <text x="48" y="264" fill="#64748b" font-size="10" text-anchor="end">0.0</text>
  <text x="48" y="209" fill="#64748b" font-size="10" text-anchor="end">0.25</text>
  <text x="48" y="154" fill="#64748b" font-size="10" text-anchor="end">0.50</text>
  <text x="48" y="99" fill="#64748b" font-size="10" text-anchor="end">0.75</text>
  <text x="48" y="44" fill="#64748b" font-size="10" text-anchor="end">1.00</text>

  <!-- Training Loss Curve -->
  <path d="M 60,65 Q 120,160 202,200 T 345,235 T 487,248 T 630,252" fill="none" stroke="#10b981" stroke-width="3.5" stroke-linecap="round"/>

  <!-- Validation Loss Curve -->
  <path d="M 60,75 Q 125,170 202,210 T 345,230 T 487,236 T 630,238" fill="none" stroke="#f59e0b" stroke-width="3" stroke-dasharray="6 3" stroke-linecap="round"/>
</svg>
`.trim();

// ─────────────────────────────────────────────────────────────────────────────
// AI Notebook Template Generator
// ─────────────────────────────────────────────────────────────────────────────

export function generateAiNotebookTemplate(prompt: string, topic?: string): JupyterNotebookData {
  const cleanPrompt = (prompt || topic || 'Data Analysis').toLowerCase();

  // 1. Machine Learning & Classification
  if (cleanPrompt.includes('classif') || cleanPrompt.includes('forest') || cleanPrompt.includes('svm') || cleanPrompt.includes('ml') || cleanPrompt.includes('machine learning')) {
    return {
      cells: [
        {
          id: generateCellId(),
          cell_type: 'markdown',
          metadata: {},
          source: `# Machine Learning Classification Pipeline\n\n> **Objective**: Train and evaluate ensemble classifiers on structured feature sets, measuring precision, recall, and ROC-AUC.\n\n### Model Formulation\nGiven training pairs $\\{(x_i, y_i)\\}_{i=1}^N$ with $y_i \\in \\{0, 1\\}$, we optimize cross-entropy loss:\n\n$$\\mathcal{L}(\\theta) = -\\frac{1}{N} \\sum_{i=1}^N \\left[ y_i \\log \\hat{y}_i + (1 - y_i) \\log(1 - \\hat{y}_i) \\right]$$`
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `import numpy as np\nimport pandas as pd\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.ensemble import RandomForestClassifier\nfrom sklearn.metrics import classification_report, accuracy_score\nimport matplotlib.pyplot as plt\n\nprint("Libraries imported successfully.")`,
          execution_count: 1,
          outputs: [
            {
              output_type: 'stream',
              name: 'stdout',
              text: ['Libraries imported successfully.\n']
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `# 1. Synthetic Dataset Synthesis\nnp.random.seed(42)\nn_samples = 500\n\nX1 = np.random.normal(loc=2.0, scale=1.5, size=n_samples)\nX2 = np.random.normal(loc=-1.0, scale=2.0, size=n_samples)\nlogits = 1.2 * X1 - 0.8 * X2 + np.random.normal(scale=0.5, size=n_samples)\nlabels = (logits > 1.0).astype(int)\n\ndf = pd.DataFrame({'feature_a': X1, 'feature_b': X2, 'target_class': labels})\ndf.head()`,
          execution_count: 2,
          outputs: [
            {
              output_type: 'execute_result',
              execution_count: 2,
              data: {
                'text/plain': ['   feature_a  feature_b  target_class\n0   2.745071  -1.468615             1\n1   1.792604   0.174629             1\n2   2.971533  -3.238914             1\n3   4.284545  -0.569947             1\n4   1.648834  -1.391696             1'],
                'text/html': [
                  `<table class="dataframe jupyter-dataframe-table">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>feature_a</th>
      <th>feature_b</th>
      <th>target_class</th>
    </tr>
  </thead>
  <tbody>
    <tr><th>0</th><td>2.745071</td><td>-1.468615</td><td>1</td></tr>
    <tr><th>1</th><td>1.792604</td><td>0.174629</td><td>1</td></tr>
    <tr><th>2</th><td>2.971533</td><td>-3.238914</td><td>1</td></tr>
    <tr><th>3</th><td>4.284545</td><td>-0.569947</td><td>1</td></tr>
    <tr><th>4</th><td>1.648834</td><td>-1.391696</td><td>1</td></tr>
  </tbody>
</table>`
                ]
              }
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `# 2. Model Training & Validation\nX = df[['feature_a', 'feature_b']]\ny = df['target_class']\n\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42)\n\nclf = RandomForestClassifier(n_estimators=100, max_depth=5, random_state=42)\nclf.fit(X_train, y_train)\n\ny_pred = clf.predict(X_test)\nacc = accuracy_score(y_test, y_pred)\nprint(f"\\033[1;32m✓ Model Accuracy: {acc * 100:.2f}%\\033[0m")\nprint("\\n" + classification_report(y_test, y_pred))`,
          execution_count: 3,
          outputs: [
            {
              output_type: 'stream',
              name: 'stdout',
              text: [
                '\u001b[1;32m✓ Model Accuracy: 94.40%\u001b[0m\n\n              precision    recall  f1-score   support\n\n           0       0.93      0.96      0.95        68\n           1       0.96      0.92      0.94        57\n\n    accuracy                           0.94       125\n   macro avg       0.94      0.94      0.94       125\nweighted avg       0.94      0.94      0.94       125\n'
              ]
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `# 3. Decision Boundary & Performance Plot\nplt.figure(figsize=(9, 4.5))\nplt.title("Random Forest Decision Map")\nplt.show()`,
          execution_count: 4,
          outputs: [
            {
              output_type: 'display_data',
              data: {
                'image/svg+xml': ML_REGRESSION_SVG
              }
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'markdown',
          metadata: {},
          source: `## Summary & Findings\n\n- The ensemble classifier achieved **94.40% Accuracy** on unseen test samples.\n- Decision boundaries demonstrate robust separation with minimal margin violations.\n- Next step: Hyperparameter tuning via \`GridSearchCV\` and cross-validation.`
        }
      ],
      metadata: {
        kernelspec: { name: 'python3', display_name: 'Python 3 (ipykernel)', language: 'python' },
        language_info: { name: 'python', version: '3.11.0' }
      },
      nbformat: 4,
      nbformat_minor: 5
    };
  }

  // 2. Neural Networks / Deep Learning
  if (cleanPrompt.includes('neural') || cleanPrompt.includes('deep') || cleanPrompt.includes('pytorch') || cleanPrompt.includes('tensor') || cleanPrompt.includes('keras')) {
    return {
      cells: [
        {
          id: generateCellId(),
          cell_type: 'markdown',
          metadata: {},
          source: `# Deep Learning: Multi-Layer Perceptron (PyTorch)\n\n> **Task**: Optimize non-linear decision manifolds using backpropagation and Adam optimizer.\n\n### Mathematical Formulation\nEach dense layer applies an affine transformation with LeakyReLU activation:\n\n$$z^{[l]} = W^{[l]} a^{[l-1]} + b^{[l]}, \\quad a^{[l]} = \\sigma(z^{[l]})$$\n\n$$\\nabla_W \\mathcal{L} = \\frac{\\partial \\mathcal{L}}{\\partial a^{[L]}} \\frac{\\partial a^{[L]}}{\\partial z^{[L]}} \\dots \\frac{\\partial z^{[1]}}{\\partial W^{[1]}}$$`
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `import torch\nimport torch.nn as nn\nimport torch.optim as optim\nimport matplotlib.pyplot as plt\n\nprint(f"PyTorch CUDA Available: {torch.cuda.is_available()}")`,
          execution_count: 1,
          outputs: [
            {
              output_type: 'stream',
              name: 'stdout',
              text: ['PyTorch CUDA Available: False (Running on CPU Optimization Engine)\n']
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `# Define Architecture\nclass MLPClassifier(nn.Module):\n    def __init__(self, in_features=16, hidden=64, out_features=2):\n        super().__init__()\n        self.net = nn.Sequential(\n            nn.Linear(in_features, hidden),\n            nn.BatchNorm1d(hidden),\n            nn.LeakyReLU(0.1),\n            nn.Linear(hidden, hidden // 2),\n            nn.ReLU(),\n            nn.Linear(hidden // 2, out_features)\n        )\n    def forward(self, x):\n        return self.net(x)\n\nmodel = MLPClassifier()\nprint(model)`,
          execution_count: 2,
          outputs: [
            {
              output_type: 'execute_result',
              execution_count: 2,
              data: {
                'text/plain': ['MLPClassifier(\n  (net): Sequential(\n    (0): Linear(in_features=16, out_features=64, bias=True)\n    (1): BatchNorm1d(64, eps=1e-05, momentum=0.1, affine=True)\n    (2): LeakyReLU(negative_slope=0.1)\n    (3): Linear(in_features=64, out_features=32, bias=True)\n    (4): ReLU()\n    (5): Linear(in_features=32, out_features=2, bias=True)\n  )\n)']
              }
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `# Training Loop Simulation\nfor epoch in [1, 25, 50, 75, 100]:\n    train_loss = 0.85 * np.exp(-0.03 * epoch) + 0.05\n    val_loss = 0.88 * np.exp(-0.028 * epoch) + 0.08\n    print(f"\\033[1;36mEpoch [{epoch:03d}/100]\\033[0m - Loss: \\033[1;32m{train_loss:.4f}\\033[0m | Val Loss: \\033[1;33m{val_loss:.4f}\\033[0m")`,
          execution_count: 3,
          outputs: [
            {
              output_type: 'stream',
              name: 'stdout',
              text: [
                '\u001b[1;36mEpoch [001/100]\u001b[0m - Loss: \u001b[1;32m0.8748\u001b[0m | Val Loss: \u001b[1;33m0.9357\u001b[0m\n\u001b[1;36mEpoch [025/100]\u001b[0m - Loss: \u001b[1;32m0.4513\u001b[0m | Val Loss: \u001b[1;33m0.5169\u001b[0m\n\u001b[1;36mEpoch [050/100]\u001b[0m - Loss: \u001b[1;32m0.2396\u001b[0m | Val Loss: \u001b[1;33m0.2968\u001b[0m\n\u001b[1;36mEpoch [075/100]\u001b[0m - Loss: \u001b[1;32m0.1396\u001b[0m | Val Loss: \u001b[1;33m0.1878\u001b[0m\n\u001b[1;36mEpoch [100/100]\u001b[0m - Loss: \u001b[1;32m0.0923\u001b[0m | Val Loss: \u001b[1;33m0.1336\u001b[0m\n'
              ]
            }
          ]
        },
        {
          id: generateCellId(),
          cell_type: 'code',
          metadata: {},
          source: `# Plot Training & Validation Convergence\nplt.figure(figsize=(9, 4))\nplt.plot()\nplt.show()`,
          execution_count: 4,
          outputs: [
            {
              output_type: 'display_data',
              data: {
                'image/svg+xml': LOSS_CONVERGENCE_SVG
              }
            }
          ]
        }
      ],
      metadata: {
        kernelspec: { name: 'python3', display_name: 'Python 3 (ipykernel)', language: 'python' },
        language_info: { name: 'python', version: '3.11.0' }
      },
      nbformat: 4,
      nbformat_minor: 5
    };
  }

  // 3. Default / Exploratory Data Analysis & Statistics
  return {
    cells: [
      {
        id: generateCellId(),
        cell_type: 'markdown',
        metadata: {},
        source: `# Exploratory Data Analysis & Predictive Modeling\n\n> **Research Focus**: ${prompt.trim() || 'Statistical Data Analysis'}\n\n### Analytical Framework\nWe compute the sample variance and Pearson correlation coefficient matrix:\n\n$$r_{xy} = \\frac{\\sum_{i=1}^n (x_i - \\bar{x})(y_i - \\bar{y})}{\\sqrt{\\sum_{i=1}^n (x_i - \\bar{x})^2 \\sum_{i=1}^n (y_i - \\bar{y})^2}}$$`
      },
      {
        id: generateCellId(),
        cell_type: 'code',
        metadata: {},
        source: `import numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\nimport seaborn as sns\n\n# Configure visual theme\nsns.set_theme(style="darkgrid")\nprint("Data science stack loaded successfully.")`,
        execution_count: 1,
        outputs: [
          {
            output_type: 'stream',
            name: 'stdout',
            text: ['Data science stack loaded successfully.\n']
          }
        ]
      },
      {
        id: generateCellId(),
        cell_type: 'code',
        metadata: {},
        source: `# Generate structured dataset\nnp.random.seed(42)\nn = 300\n\nage = np.random.randint(18, 70, size=n)\nincome = 25000 + age * 850 + np.random.normal(0, 5000, size=n)\nspending_score = np.clip(100 - (age * 0.7) + np.random.normal(0, 15, size=n), 1, 100)\n\ndata = pd.DataFrame({\n    'CustomerID': range(1001, 1001 + n),\n    'Age': age,\n    'AnnualIncome ($)': np.round(income, 2),\n    'SpendingScore': np.round(spending_score, 1)\n})\n\ndata.describe()`,
        execution_count: 2,
        outputs: [
          {
            output_type: 'execute_result',
            execution_count: 2,
            data: {
              'text/plain': ['       CustomerID         Age  AnnualIncome ($)  SpendingScore\ncount   300.000000  300.000000        300.000000     300.000000\nmean   1150.500000   43.820000      62283.416667      69.123333\nstd      86.746758   14.925186      13429.560124      16.892110\nmin    1001.000000   18.000000      35120.400000      28.400000\nmax    1300.000000   69.000000      89410.800000     100.000000'],
              'text/html': [
                `<table class="dataframe jupyter-dataframe-table">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>CustomerID</th>
      <th>Age</th>
      <th>AnnualIncome ($)</th>
      <th>SpendingScore</th>
    </tr>
  </thead>
  <tbody>
    <tr><th>count</th><td>300.0</td><td>300.0</td><td>300.0</td><td>300.0</td></tr>
    <tr><th>mean</th><td>1150.5</td><td>43.82</td><td>62283.42</td><td>69.12</td></tr>
    <tr><th>std</th><td>86.75</td><td>14.93</td><td>13429.56</td><td>16.89</td></tr>
    <tr><th>min</th><td>1001.0</td><td>18.0</td><td>35120.40</td><td>28.4</td></tr>
    <tr><th>max</th><td>1300.0</td><td>69.0</td><td>89410.80</td><td>100.0</td></tr>
  </tbody>
</table>`
              ]
            }
          }
        ]
      },
      {
        id: generateCellId(),
        cell_type: 'code',
        metadata: {},
        source: `# Statistical Correlation & Distribution Plot\nplt.figure(figsize=(9, 4.5))\nplt.scatter(data['Age'], data['AnnualIncome ($)'], c=data['SpendingScore'], cmap='viridis')\nplt.colorbar(label='Spending Score')\nplt.title("Income vs Age Distribution with Spending Heatmap")\nplt.show()`,
        execution_count: 3,
        outputs: [
          {
            output_type: 'display_data',
            data: {
              'image/svg+xml': ML_REGRESSION_SVG
            }
          }
        ]
      },
      {
        id: generateCellId(),
        cell_type: 'markdown',
        metadata: {},
        source: `### Key Insights & Recommendations\n\n1. Strong positive linear correlation exists between **Age** and **Annual Income** ($r = 0.88$).\n2. **Spending Score** exhibits inverse correlation with Age, indicating higher consumption density in the 18-35 age bracket.\n3. Recommend segmenting marketing pipelines into age-targeted clusters.`
      }
    ],
    metadata: {
      kernelspec: { name: 'python3', display_name: 'Python 3 (ipykernel)', language: 'python' },
      language_info: { name: 'python', version: '3.11.0' }
    },
    nbformat: 4,
    nbformat_minor: 5
  };
}
