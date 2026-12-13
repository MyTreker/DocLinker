import { invoke } from '@tauri-apps/api/core';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export interface PdfPageInfo {
  index: number;
  width: number;
  height: number;
}

export interface PdfDocumentInfo {
  pageCount: number;
  pages: PdfPageInfo[];
}

export interface WordRunDto {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  color?: string;
  fontFamily?: string;
  fontSize?: number;
}

export interface WordImageDto {
  src: string;
  widthPt: number;
  heightPt: number;
}

export type WordBlockDto =
  | {
      kind: 'paragraph';
      style: string | null;
      headingLevel: number | null;
      align: string | null;
      isList: boolean;
      listLevel: number;
      indentLeftPt: number;
      indentRightPt: number;
      indentFirstPt: number;
      spaceBeforePt: number;
      spaceAfterPt: number;
      pageBreakBefore: boolean;
      runs: WordRunDto[];
      images: WordImageDto[];
    }
  | {
      kind: 'table';
      rows: WordRunDto[][][];
    };

export interface WordPageLayoutDto {
  pageWPt: number;
  pageHPt: number;
  marginTopPt: number;
  marginBottomPt: number;
  marginLeftPt: number;
  marginRightPt: number;
  landscape: boolean;
}

export interface WordCommentDto {
  id: number;
  author: string;
  date: string;
  resolved: boolean;
  text: string;
}

export interface WordDocumentDto {
  title: string | null;
  wordCount: number;
  charCount: number;
  readingTimeMins: number;
  revisionCount: number;
  pageLayout: WordPageLayoutDto;
  comments: WordCommentDto[];
  blocks: WordBlockDto[];
  skippedParts: string[];
}

export interface XlsxCellDto {
  col: number;
  value: string;
  formula?: string;
  kind: 'empty' | 'number' | 'string' | 'bool' | 'error' | 'date' | 'other';
}

export interface XlsxRowDto {
  row: number;
  cells: XlsxCellDto[];
}

export interface XlsxSheetDto {
  name: string;
  rowCount: number;
  colCount: number;
  rows: XlsxRowDto[];
}

export interface XlsxWorkbookDto {
  sheets: XlsxSheetDto[];
  warnings: string[];
}

export interface CsvDocumentDto {
  delimiter: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
  totalCols: number;
}

export interface PptxShapeDto {
  kind: string;
  geom?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  paragraphs: WordRunDto[][];
  paraAligns?: string[];
  verticalAlign?: string;
  imageDataUrl?: string;
  fillHex?: string;
  strokeHex?: string;
  strokeWidth?: number;
  tableRows?: WordRunDto[][][];
}

export interface PptxSlideDto {
  index: number;
  title: string;
  notes: string;
  backgroundCss?: string;
  shapes: PptxShapeDto[];
}

export interface PptxDeckDto {
  slideWidth: number;
  slideHeight: number;
  slideCount: number;
  slides: PptxSlideDto[];
}

export interface ImageInfoDto {
  width: number;
  height: number;
  layout: string;
  sampleType: string;
  hasIcc: boolean;
  pngDataUrl: string;
}

export interface VideoTrackDto {
  id: number;
  kind: string;
  codec: string;
  width?: number;
  height?: number;
  sampleRate?: number;
  channels?: number;
  sampleCount: number;
}

export interface VideoInfoDto {
  container: string;
  durationSecs: number;
  tracks: VideoTrackDto[];
}

export async function inspectPdfCraft(filePath: string): Promise<PdfDocumentInfo> {
  return invoke<PdfDocumentInfo>('inspect_pdf', { filePath });
}

export interface PdfSearchMatchDto {
  pageNumber: number;
  matchIndex: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  rotationDeg?: number;
}

export async function searchPdfCraft(
  filePath: string,
  query: string,
): Promise<PdfSearchMatchDto[]> {
  return invoke<PdfSearchMatchDto[]>('search_pdf', {
    filePath,
    query,
  });
}

export async function getPdfPageTextCraft(
  filePath: string,
  pageIndex: number,
): Promise<PageTextSpanDto[]> {
  return invoke<PageTextSpanDto[]>('get_pdf_page_text', {
    filePath,
    pageIndex,
  });
}

export async function renderPdfPageCraft(
  filePath: string,
  pageIndex: number,
  scale = 1.5,
  darkMode = false,
  readingMode?: 'light' | 'dark' | 'sepia',
): Promise<Uint8Array> {
  const res = await invoke<ArrayBuffer | Uint8Array>('render_pdf_page', {
    filePath,
    pageIndex,
    scale,
    darkMode,
    readingMode: readingMode ?? (darkMode ? 'dark' : 'light'),
  });
  return res instanceof Uint8Array ? res : new Uint8Array(res);
}

export async function parseDocxCraft(filePath: string): Promise<WordDocumentDto> {
  return invoke<WordDocumentDto>('parse_docx', { filePath });
}

export async function inspectDocxPagesCraft(filePath: string): Promise<PdfDocumentInfo> {
  return invoke<PdfDocumentInfo>('inspect_docx_pages', { filePath });
}

export interface PageTextSpanDto {
  text: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  fontSizePt: number;
  rotationDeg?: number;
}

export async function searchDocxCraft(
  filePath: string,
  query: string,
): Promise<PdfSearchMatchDto[]> {
  return invoke<PdfSearchMatchDto[]>('search_docx', {
    filePath,
    query,
  });
}

export async function getDocxPageTextCraft(
  filePath: string,
  pageIndex: number,
): Promise<PageTextSpanDto[]> {
  return invoke<PageTextSpanDto[]>('get_docx_page_text', {
    filePath,
    pageIndex,
  });
}

export async function renderDocxPageCraft(
  filePath: string,
  pageIndex: number,
  scale = 1.5,
  readingMode: 'light' | 'dark' | 'sepia' = 'light',
): Promise<Uint8Array> {
  const res = await invoke<ArrayBuffer | Uint8Array>('render_docx_page', {
    filePath,
    pageIndex,
    scale,
    readingMode,
  });
  return res instanceof Uint8Array ? res : new Uint8Array(res);
}

export async function parseMarkdownCraft(content: string): Promise<WordDocumentDto> {
  return invoke<WordDocumentDto>('parse_markdown_craft', { content });
}

export async function parseXlsxCraft(filePath: string): Promise<XlsxWorkbookDto> {
  return invoke<XlsxWorkbookDto>('parse_xlsx', { filePath });
}

export async function parseCsvCraft(filePath: string): Promise<CsvDocumentDto> {
  return invoke<CsvDocumentDto>('parse_csv', { filePath });
}

export async function parsePptxCraft(filePath: string): Promise<PptxDeckDto> {
  return invoke<PptxDeckDto>('parse_pptx', { filePath });
}

export async function inspectPptxSlidesCraft(filePath: string): Promise<PdfDocumentInfo> {
  return invoke<PdfDocumentInfo>('inspect_pptx_slides', { filePath });
}

export async function renderPptxSlideCraft(
  filePath: string,
  slideIndex: number,
  scale = 1.5,
): Promise<Uint8Array> {
  const res = await invoke<ArrayBuffer | Uint8Array>('render_pptx_slide', {
    filePath,
    slideIndex,
    scale,
  });
  return res instanceof Uint8Array ? res : new Uint8Array(res);
}

export async function getPptxSlideTextCraft(
  filePath: string,
  slideIndex: number,
): Promise<PageTextSpanDto[]> {
  return invoke<PageTextSpanDto[]>('get_pptx_slide_text', {
    filePath,
    slideIndex,
  });
}

export async function decodeImageCraft(filePath: string): Promise<ImageInfoDto> {
  return invoke<ImageInfoDto>('decode_image_craft', { filePath });
}

export async function probeVideoCraft(filePath: string): Promise<VideoInfoDto> {
  return invoke<VideoInfoDto>('probe_video_craft', { filePath });
}
