import type { Metadata } from 'next';
import './globals.css';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'noDir — Local-First Desktop Workspace for Notes, Code, Docs & Knowledge Graphs',
  description:
    'A fast, local-first desktop workspace built with Tauri v2, Rust, React, and TypeScript. Native PDF/DOCX/PPTX/XLSX viewers, Jupyter notebooks, Markdown, media players, and 2D knowledge graphs.',
  icons: {
    icon: `${basePath}/nodirlogo.png`,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Inter:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
