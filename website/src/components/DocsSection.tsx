'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  FolderTree,
  GitPullRequest,
  Keyboard,
  Layers,
  Terminal,
} from 'lucide-react';

type DocTab =
  | 'getting-started'
  | 'shortcuts'
  | 'build-from-source'
  | 'architecture'
  | 'structure'
  | 'contributing';

function CodeBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{label}</span>
        <button type="button" className="copy-btn" onClick={handleCopy}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const NAV_ITEMS: { id: DocTab; label: string; icon: React.ReactNode }[] = [
  { id: 'getting-started', label: 'Getting Started', icon: <BookOpen size={15} /> },
  { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: <Keyboard size={15} /> },
  { id: 'build-from-source', label: 'Build from Source', icon: <Terminal size={15} /> },
  { id: 'architecture', label: 'Architecture & Stack', icon: <Layers size={15} /> },
  { id: 'structure', label: 'Project Structure', icon: <FolderTree size={15} /> },
  { id: 'contributing', label: 'Contributing & License', icon: <GitPullRequest size={15} /> },
];

export default function DocsSection() {
  const [activeTab, setActiveTab] = useState<DocTab>('getting-started');

  return (
    <div className="docs-layout">
      <aside className="docs-nav" aria-label="Documentation Sections">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`docs-nav-btn ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </aside>

      <div className="docs-panel">
        {activeTab === 'getting-started' && (
          <div>
            <h3>Getting Started with noDir v1.0.0</h3>
            <p>
              <strong>noDir</strong> is a local-first desktop workspace that turns any folder on your
              machine into an integrated hub for Markdown notes, code, Jupyter notebooks, PDFs, Office
              documents, spreadsheets, media, and visual knowledge graphs — with zero cloud lock-in.
            </p>

            <h4>1. Install on Windows</h4>
            <ol>
              <li>
                Download <code>noDir_1.0.0_x64-setup.exe</code> from the{' '}
                <a
                  href="https://github.com/tott1o/noDir/releases/latest"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--primary)', textDecoration: 'underline' }}
                >
                  GitHub Releases
                </a>{' '}
                page.
              </li>
              <li>
                Run the NSIS installer to register Start Menu shortcuts and Windows File Explorer file
                associations with dedicated file-type icons.
              </li>
              <li>
                Launch <strong>noDir</strong> and select any local folder as your vault — or right-click
                any supported file in File Explorer and choose <strong>Open with → noDir</strong>.
              </li>
            </ol>

            <h4>2. System Requirements</h4>
            <ul>
              <li>
                <strong>OS</strong>: Windows 10 or Windows 11 (64-bit)
              </li>
              <li>
                <strong>Runtime</strong>: Microsoft Edge WebView2 Runtime (built into Windows 11)
              </li>
              <li>
                <strong>Memory / Disk</strong>: 4 GB RAM minimum (8 GB recommended), 250 MB free space
              </li>
              <li>
                <strong>Optional</strong>: Local Python 3 installation on <code>PATH</code> for running
                <code>.ipynb</code> Jupyter Notebook cells
              </li>
            </ul>
          </div>
        )}

        {activeTab === 'shortcuts' && (
          <div>
            <h3>Keyboard Shortcuts & Gestures</h3>
            <p>Navigate tabs, split panes, and create files without leaving your keyboard.</p>
            <table className="shortcut-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Shortcut / Gesture</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>New File in Vault</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">N</span>
                  </td>
                </tr>
                <tr>
                  <td>Quick Search / Recent Files</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">K</span>
                  </td>
                </tr>
                <tr>
                  <td>Toggle Sidebar</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">B</span>
                  </td>
                </tr>
                <tr>
                  <td>Save Active File</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">S</span>
                  </td>
                </tr>
                <tr>
                  <td>Toggle 2-Pane Split Screen</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">\</span>
                  </td>
                </tr>
                <tr>
                  <td>Cycle Open Tabs</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">Tab</span>
                  </td>
                </tr>
                <tr>
                  <td>Jump to Tab 1–9</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">1</span> ..{' '}
                    <span className="kbd">9</span>
                  </td>
                </tr>
                <tr>
                  <td>Open Blank New Window</td>
                  <td>
                    <span className="kbd">Ctrl</span> + <span className="kbd">Shift</span> +{' '}
                    <span className="kbd">N</span>
                  </td>
                </tr>
                <tr>
                  <td>Zoom Viewers & Graph</td>
                  <td>2-Finger Trackpad Pinch or <span className="kbd">Ctrl</span> + Scroll</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'build-from-source' && (
          <div>
            <h3>Building from Source</h3>
            <p>
              <strong>noDir</strong> uses <strong>Node.js (v18+)</strong>, <strong>Rust & Cargo</strong>,
              and <strong>Tauri v2</strong> prerequisites (MSVC Build Tools + WebView2 on Windows).
            </p>

            <h4>1. Prerequisites</h4>
            <ul>
              <li>
                <strong>Node.js v18+</strong> and <strong>npm</strong>
              </li>
              <li>
                <strong>Rust &amp; Cargo</strong> (via <code>rustup</code>)
              </li>
              <li>
                <strong>Windows Build Tools</strong>: Microsoft C++ Build Tools (Desktop development
                with C++) and Microsoft Edge WebView2 Runtime
              </li>
            </ul>

            <h4>2. Clone &amp; Install Dependencies</h4>
            <CodeBlock
              label="bash"
              code={`git clone https://github.com/tott1o/noDir.git\ncd noDir\nnpm install`}
            />

            <h4>3. Run in Development Mode</h4>
            <CodeBlock
              label="bash"
              code={`# Frontend only (Vite)\nnpm run dev\n\n# Full Tauri Desktop App\nnpm run tauri -- dev -- --no-default-features`}
            />

            <h4>4. Build the Windows NSIS Installer</h4>
            <CodeBlock
              label="bash"
              code={`# Frontend production bundle\nnpm run build\n\n# Windows NSIS Installer\nnpm run tauri:build -- --ignore-version-mismatches --bundles nsis`}
            />
            <p>
              The Windows installer is written to{' '}
              <code>src-tauri/target/release/bundle/nsis/noDir_1.0.0_x64-setup.exe</code>.
            </p>

            <h4>5. Run or Export the Documentation Website</h4>
            <CodeBlock
              label="bash"
              code={`cd website\nnpm install\nnpm run dev      # Local dev server\nnpm run build    # Static export to website/out/`}
            />
          </div>
        )}

        {activeTab === 'architecture' && (
          <div>
            <h3>Architecture & Tech Stack</h3>
            <p>
              noDir pairs a responsive React + TypeScript UI with a native Rust backend via Tauri v2
              commands, avoiding Electron-sized memory footprints while rendering complex formats natively.
            </p>

            <h4>Frontend Layer</h4>
            <ul>
              <li>
                <strong>React + TypeScript + Vite</strong>: Multi-window tab transfer channels,
                independent 2-pane split engine, isolated per-tab viewer state, and 4 built-in
                themes (<code>full-black</code>, <code>dark</code>, <code>sepia</code>,{' '}
                <code>light</code>).
              </li>
              <li>
                <strong>CodeMirror 6</strong>: Syntax-highlighted code editor, live Markdown source
                editing, and Jupyter notebook cells.
              </li>
              <li>
                <strong>KaTeX &amp; Mermaid</strong>: Offline math equations and interactive SVG
                diagrams inside Markdown notes.
              </li>
              <li>
                <strong>Web Speech API TTS</strong>: 100% offline Read Aloud using installed OS
                voices with section progress tracking and TOC/heading-number filtering.
              </li>
            </ul>

            <h4>Native Rust &amp; Tauri v2 Backend</h4>
            <ul>
              <li>
                <strong>Document Engines</strong>: ArtCraft (<code>craft-libs</code>),{' '}
                <code>hayro</code> (PDF high-DPI rendering, text coordinates &amp; search),{' '}
                <code>wordcraft</code> (DOCX layout, rasterization &amp; search),{' '}
                <code>deckcraft</code> (PPTX slide rendering &amp; text extraction), and{' '}
                <code>craft-xlsx</code> / <code>craft-csv</code> spreadsheet parsers.
              </li>
              <li>
                <strong>OS Integration</strong>: <code>drag</code> crate for native OS drag-out,{' '}
                <code>notify</code> for live filesystem watching, Windows file associations with
                custom file-type icons, native Windows <code>SystemMediaTransportControls</code> (
                <code>smtc.rs</code>) for Quick Settings audio/video branding, single-file Explorer
                launch isolation, and a persistent Python kernel bridge for <code>.ipynb</code>{' '}
                notebooks.
              </li>
            </ul>
          </div>
        )}

        {activeTab === 'structure' && (
          <div>
            <h3>Repository Structure</h3>
            <p>The codebase is cleanly split between the React workspace UI and the Rust Tauri core.</p>
            <CodeBlock
              label="text"
              code={`noDir/\n├── .github/\n│   ├── ISSUE_TEMPLATE/     # Bug report & feature request templates\n│   ├── PULL_REQUEST_TEMPLATE.md\n│   └── workflows/pages.yml # GitHub Pages static deployment\n├── public/                 # Static assets & official noDir icons\n├── src/\n│   ├── components/         # Viewers (Markdown, Code, Jupyter, PDF, DOCX, PPTX, CSV/XLSX, YT, Audio, Graph)\n│   ├── utils/              # File system, metadata, state memory, pinch-zoom, mermaidEngine, parsers\n│   ├── App.tsx             # Main workspace, tabs, 2-pane split & global shortcuts\n│   └── index.css           # Theme variables & component styling\n├── src-tauri/\n│   ├── src/                # Rust backend (lib.rs, smtc.rs, viewers.rs)\n│   ├── vendor/             # ArtCraft (craft-libs), WordCraft, DeckCraft crates\n│   ├── icons/              # Tauri app & file-type icons\n│   ├── Cargo.toml\n│   └── tauri.conf.json\n├── website/                # Next.js showcase, interactive guide & open-source docs\n├── CODE_OF_CONDUCT.md\n├── CONTRIBUTING.md\n├── LICENSE                 # MIT License\n├── RELEASE_NOTES.md\n├── SECURITY.md\n└── README.md`}
            />
          </div>
        )}

        {activeTab === 'contributing' && (
          <div>
            <h3>Contributing & Open Source</h3>
            <p>
              Contributions, bug reports, viewer improvements, and UI refinements are welcome! Please
              follow our standard GitHub Pull Request workflow (also documented in{' '}
              <code>CONTRIBUTING.md</code>).
            </p>
            <CodeBlock
              label="bash"
              code={`# 1. Fork the repo on GitHub & clone your fork\ngit checkout -b feat/your-feature-name\n\n# 2. Verify frontend & Rust checks before opening a PR\nnpm run build\ncargo check --manifest-path src-tauri/Cargo.toml`}
            />
            <h4>Before Opening a Pull Request</h4>
            <ul>
              <li>
                Keep viewer state isolated per tab instance (including duplicate tabs of the same
                file) and preserve existing comments/docstrings.
              </li>
              <li>
                Verify both <code>npm run build</code> and{' '}
                <code>cargo check --manifest-path src-tauri/Cargo.toml</code> pass with zero errors.
              </li>
              <li>
                Open issues or pull requests on{' '}
                <a
                  href="https://github.com/tott1o/noDir/issues"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--primary)', textDecoration: 'underline' }}
                >
                  github.com/tott1o/noDir/issues
                </a>{' '}
                with your OS version, reproduction steps, and screenshots if applicable.
              </li>
              <li>
                See <code>CONTRIBUTING.md</code>, <code>CODE_OF_CONDUCT.md</code>, and{' '}
                <code>SECURITY.md</code> for contribution, community, and security guidelines.
              </li>
            </ul>

            <h4>License</h4>
            <p>
              <strong>noDir</strong> is open-source software licensed under the{' '}
              <strong>MIT License</strong> (see <code>LICENSE</code> in the repository root).
            </p>
            <p style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Code2 size={15} style={{ color: 'var(--primary)' }} />
              <span>
                Open-source repository:{' '}
                <a
                  href="https://github.com/tott1o/noDir"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--primary)', textDecoration: 'underline' }}
                >
                  https://github.com/tott1o/noDir
                </a>
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
