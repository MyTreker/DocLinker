# Contributing to noDir

Thank you for your interest in contributing to **noDir**!

## Development Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Rust & Cargo** (stable toolchain)
- **Tauri v2 prerequisites** (on Windows: Microsoft Edge WebView2 Runtime & MSVC Build Tools)

## Local Setup

```bash
git clone https://github.com/tott1o/noDir.git
cd noDir
npm install
```

Run the desktop app in development mode:

```bash
npm run tauri -- dev -- --no-default-features
```

## Verification Before Opening a Pull Request

Please verify both the TypeScript/Vite frontend and the Rust backend compile cleanly:

```bash
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```

## Pull Request Workflow

1. Fork the repository and create a descriptive branch (`feat/...` or `fix/...`).
2. Keep changes focused and preserve existing viewer behavior and theme support (`full-black`, `dark`, `sepia`, `light`).
3. Open a pull request against `main` with a clear summary of your changes and screenshots for any UI updates.

## Reporting Bugs

Please open an issue at [github.com/tott1o/noDir/issues](https://github.com/tott1o/noDir/issues) including:
- Your OS version and `noDir` release version
- Steps to reproduce the issue
- Screenshots or error output if available
