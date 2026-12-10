use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use hayro::hayro_interpret::InterpreterSettings;
use hayro::hayro_syntax::Pdf;
use hayro::vello_cpu::color::palette::css::WHITE;
use hayro::{ColorReplacement, RenderCache, RenderSettings};
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::sync::{Arc, Mutex};
use std::time::UNIX_EPOCH;
use tauri::State;

// ---------------------------------------------------------------------------
// 1. PDF (PdfCraft / hayro pure-Rust renderer + cached PDF bytes/documents)
// ---------------------------------------------------------------------------

struct CachedPdfEntry {
    file_path: String,
    modified_ms: u64,
    bytes: Arc<Vec<u8>>,
}

#[derive(Default)]
pub struct PdfCache {
    entries: Mutex<Vec<CachedPdfEntry>>,
}

impl PdfCache {
    fn get_or_load_bytes(&self, file_path: &str) -> Result<Arc<Vec<u8>>, String> {
        let modified_ms = fs::metadata(file_path)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        if let Ok(guard) = self.entries.lock() {
            if let Some(hit) = guard
                .iter()
                .find(|e| e.file_path == file_path && e.modified_ms == modified_ms)
            {
                return Ok(Arc::clone(&hit.bytes));
            }
        }

        let bytes = Arc::new(fs::read(file_path).map_err(|e| format!("Failed to read PDF: {e}"))?);
        if let Ok(mut guard) = self.entries.lock() {
            guard.retain(|e| e.file_path != file_path);
            if guard.len() >= 4 {
                guard.remove(0);
            }
            guard.push(CachedPdfEntry {
                file_path: file_path.to_string(),
                modified_ms,
                bytes: Arc::clone(&bytes),
            });
        }
        Ok(bytes)
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfPageInfo {
    pub index: usize,
    pub width: f32,
    pub height: f32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfDocumentInfo {
    pub page_count: usize,
    pub pages: Vec<PdfPageInfo>,
}

#[tauri::command]
pub async fn inspect_pdf(
    cache: State<'_, PdfCache>,
    file_path: String,
) -> Result<PdfDocumentInfo, String> {
    let bytes = cache.get_or_load_bytes(&file_path)?;
    tauri::async_runtime::spawn_blocking(move || {
        let pdf = Pdf::new(bytes)
            .map_err(|_| "Failed to parse PDF (encrypted or invalid PDF)".to_string())?;
        let pages: Vec<PdfPageInfo> = pdf
            .pages()
            .iter()
            .enumerate()
            .map(|(index, page)| {
                let (width, height) = page.render_dimensions();
                PdfPageInfo {
                    index,
                    width,
                    height,
                }
            })
            .collect();
        Ok(PdfDocumentInfo {
            page_count: pages.len(),
            pages,
        })
    })
    .await
    .map_err(|e| format!("PDF inspect task failed: {e}"))?
}

#[tauri::command]
pub async fn render_pdf_page(
    pdf_cache: State<'_, PdfCache>,
    file_path: String,
    page_index: usize,
    scale: f32,
    dark_mode: bool,
    reading_mode: Option<String>,
) -> Result<tauri::ipc::Response, String> {
    let bytes = pdf_cache.get_or_load_bytes(&file_path)?;
    tauri::async_runtime::spawn_blocking(move || {
        let pdf = Pdf::new(bytes)
            .map_err(|_| "Failed to parse PDF (encrypted or invalid PDF)".to_string())?;
        let page = pdf
            .pages()
            .get(page_index)
            .ok_or_else(|| format!("Page index {page_index} out of bounds"))?;

        let mode = reading_mode.unwrap_or_else(|| {
            if dark_mode {
                "dark".to_string()
            } else {
                "light".to_string()
            }
        });

        let (bg_color, color_replacement) = match mode.as_str() {
            "dark" => (
                hayro::vello_cpu::color::AlphaColor::from_rgb8(17, 24, 39),
                Some(ColorReplacement {
                    text: [226, 232, 240],
                    background: [17, 24, 39],
                    only_black: false,
                    line_art: true,
                }),
            ),
            "sepia" => (
                hayro::vello_cpu::color::AlphaColor::from_rgb8(244, 236, 216),
                Some(ColorReplacement {
                    text: [67, 52, 34],
                    background: [244, 236, 216],
                    only_black: false,
                    line_art: true,
                }),
            ),
            _ => (WHITE, None),
        };

        let clamped_scale = scale.clamp(0.25, 3.0);
        let cache = RenderCache::new();
        let interpreter_settings = InterpreterSettings::default();
        let render_settings = RenderSettings {
            x_scale: clamped_scale,
            y_scale: clamped_scale,
            bg_color,
            color_replacement,
            ..Default::default()
        };

        let pixmap = hayro::render(page, &cache, &interpreter_settings, &render_settings);
        let width = u32::from(pixmap.width());
        let height = u32::from(pixmap.height());
        let rgba = pixmap.data_as_u8_slice();

        let mut png_bytes = Vec::with_capacity((width as usize) * (height as usize));
        {
            let mut encoder = png::Encoder::new(&mut png_bytes, width, height);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            encoder.set_compression(png::Compression::Fast);
            encoder.set_filter(png::FilterType::Sub);
            let mut writer = encoder
                .write_header()
                .map_err(|e| format!("PNG header error: {e}"))?;
            writer
                .write_image_data(rgba)
                .map_err(|e| format!("PNG encode error: {e}"))?;
        }

        Ok(tauri::ipc::Response::new(png_bytes))
    })
    .await
    .map_err(|e| format!("PDF render task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 2. Word (.docx) & Markdown (.md) (WordCraft / craft-docx + craft-markdown)
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordRunDto {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    pub code: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub font_family: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub font_size: Option<f32>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordImageDto {
    pub src: String,
    pub width_pt: f32,
    pub height_pt: f32,
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum WordBlockDto {
    Paragraph {
        style: Option<String>,
        heading_level: Option<u8>,
        align: Option<String>,
        is_list: bool,
        list_level: u8,
        indent_left_pt: f32,
        indent_right_pt: f32,
        indent_first_pt: f32,
        space_before_pt: f32,
        space_after_pt: f32,
        page_break_before: bool,
        runs: Vec<WordRunDto>,
        images: Vec<WordImageDto>,
    },
    Table {
        rows: Vec<Vec<Vec<WordRunDto>>>,
    },
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordPageLayoutDto {
    pub page_w_pt: f32,
    pub page_h_pt: f32,
    pub margin_top_pt: f32,
    pub margin_bottom_pt: f32,
    pub margin_left_pt: f32,
    pub margin_right_pt: f32,
    pub landscape: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordCommentDto {
    pub id: u32,
    pub author: String,
    pub date: String,
    pub resolved: bool,
    pub text: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordDocumentDto {
    pub title: Option<String>,
    pub word_count: usize,
    pub char_count: usize,
    pub reading_time_mins: usize,
    pub revision_count: usize,
    pub page_layout: WordPageLayoutDto,
    pub comments: Vec<WordCommentDto>,
    pub blocks: Vec<WordBlockDto>,
    pub skipped_parts: Vec<String>,
}

fn sniff_image_mime(bytes: &[u8]) -> &'static str {
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        "image/png"
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        "image/jpeg"
    } else if bytes.starts_with(b"GIF8") {
        "image/gif"
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        "image/webp"
    } else if bytes.starts_with(b"<svg") || bytes.starts_with(b"<?xml") {
        "image/svg+xml"
    } else {
        "image/png"
    }
}

fn heading_level_from_style(style: Option<&str>) -> Option<u8> {
    let s = style?.trim();
    if let Some(rest) = s.strip_prefix("Heading") {
        return rest.trim().parse::<u8>().ok().filter(|&n| (1..=6).contains(&n));
    }
    if let Some(rest) = s.strip_prefix("heading ") {
        return rest.trim().parse::<u8>().ok().filter(|&n| (1..=6).contains(&n));
    }
    if s.eq_ignore_ascii_case("Title") {
        return Some(1);
    }
    if s.eq_ignore_ascii_case("Subtitle") {
        return Some(2);
    }
    None
}

fn extract_para_runs(para: &craft_wordmodel::Paragraph) -> Vec<WordRunDto> {
    let mut out = Vec::new();
    let text = &para.text;
    if para.runs.is_empty() {
        let cleaned = text.replace(['\u{FFFC}', '\u{000C}'], "");
        if !cleaned.is_empty() {
            out.push(WordRunDto {
                text: cleaned,
                bold: false,
                italic: false,
                underline: false,
                strike: false,
                code: false,
                color: None,
                font_family: None,
                font_size: None,
            });
        }
        return out;
    }

    let mut offset = 0usize;
    for run in &para.runs {
        let end = (offset + run.len).min(text.len());
        if offset < end && text.is_char_boundary(offset) && text.is_char_boundary(end) {
            let slice = text[offset..end].replace(['\u{FFFC}', '\u{000C}'], "");
            if !slice.is_empty() {
                let is_code = run
                    .props
                    .font
                    .as_deref()
                    .map(|f| {
                        let fl = f.to_ascii_lowercase();
                        fl.contains("mono") || fl.contains("consolas") || fl.contains("courier")
                    })
                    .unwrap_or(false);
                let color = match run.props.color {
                    Some(craft_wordmodel::props::TextColor::Rgb(rgb)) => {
                        Some(format!("#{:02x}{:02x}{:02x}", rgb.0, rgb.1, rgb.2))
                    }
                    _ => None,
                };
                out.push(WordRunDto {
                    text: slice,
                    bold: run.props.bold.unwrap_or(false),
                    italic: run.props.italic.unwrap_or(false),
                    underline: run.props.underline.is_some(),
                    strike: run.props.strike.unwrap_or(false),
                    code: is_code,
                    color,
                    font_family: run.props.font.clone(),
                    font_size: run.props.size.or(run.props.size_cs),
                });
            }
        }
        offset = end;
    }
    out
}

fn wordmodel_to_dto(doc: &craft_wordmodel::Document) -> WordDocumentDto {
    let mut media_urls: HashMap<String, String> = HashMap::new();
    for (key, bytes) in &doc.media {
        let mime = sniff_image_mime(bytes);
        media_urls.insert(
            key.clone(),
            format!("data:{};base64,{}", mime, BASE64.encode(bytes.as_slice())),
        );
    }

    let mut blocks = Vec::new();
    for block in &doc.body {
        match block.as_ref() {
            craft_wordmodel::Block::Para(para) => {
                let style = para.props.style.clone();
                let heading_level = heading_level_from_style(style.as_deref());
                let align = para.props.align.map(|a| format!("{a:?}").to_lowercase());
                let is_list = style
                    .as_deref()
                    .map(|s| s.to_ascii_lowercase().contains("list"))
                    .unwrap_or(false);
                let list_level = 0u8;
                let page_break_before = para.props.page_break_before.unwrap_or(false)
                    || para.text.contains('\u{000C}');
                let runs = extract_para_runs(para);
                let mut images = Vec::new();
                for obj in &para.objects {
                    if let craft_wordmodel::para::InlineObject::Image { media, w, h, .. } = obj {
                        if let Some(url) = media_urls.get(media) {
                            images.push(WordImageDto {
                                src: url.clone(),
                                width_pt: *w,
                                height_pt: *h,
                            });
                        }
                    }
                }
                blocks.push(WordBlockDto::Paragraph {
                    style,
                    heading_level,
                    align,
                    is_list,
                    list_level,
                    indent_left_pt: para.props.indent_left.unwrap_or(0.0),
                    indent_right_pt: para.props.indent_right.unwrap_or(0.0),
                    indent_first_pt: para.props.indent_first.unwrap_or(0.0),
                    space_before_pt: para.props.space_before.unwrap_or(0.0),
                    space_after_pt: para.props.space_after.unwrap_or(4.0),
                    page_break_before,
                    runs,
                    images,
                });
            }
            craft_wordmodel::Block::Table(table) => {
                let mut rows_dto = Vec::new();
                for row in &table.rows {
                    let mut cells_dto = Vec::new();
                    for cell in &row.cells {
                        let mut cell_runs = Vec::new();
                        for b in &cell.blocks {
                            if let craft_wordmodel::Block::Para(p) = &**b {
                                if !cell_runs.is_empty() {
                                    cell_runs.push(WordRunDto {
                                        text: "\n".to_string(),
                                        bold: false,
                                        italic: false,
                                        underline: false,
                                        strike: false,
                                        code: false,
                                        color: None,
                                        font_family: None,
                                        font_size: None,
                                    });
                                }
                                cell_runs.extend(extract_para_runs(p));
                            }
                        }
                        cells_dto.push(cell_runs);
                    }
                    rows_dto.push(cells_dto);
                }
                blocks.push(WordBlockDto::Table { rows: rows_dto });
            }
        }
    }

    let mut word_count = 0usize;
    let mut char_count = 0usize;
    for b in &blocks {
        if let WordBlockDto::Paragraph { runs, .. } = b {
            for r in runs {
                word_count += craft_wordmodel::count_words(&r.text);
                char_count += craft_wordmodel::count_chars(&r.text);
            }
        }
    }

    let comments: Vec<WordCommentDto> = doc
        .comments
        .iter()
        .map(|(&id, c)| {
            let text = doc
                .parts
                .get(&c.part)
                .map(|part| {
                    part.blocks
                        .iter()
                        .filter_map(|b| b.as_para())
                        .map(|p| p.text.replace('\u{FFFC}', ""))
                        .collect::<Vec<_>>()
                        .join("\n")
                })
                .unwrap_or_default();
            WordCommentDto {
                id,
                author: c.author.clone(),
                date: c.date.clone(),
                resolved: c.resolved,
                text,
            }
        })
        .collect();

    let sec = &doc.last_section;
    let page_layout = WordPageLayoutDto {
        page_w_pt: if sec.page_w > 0.0 { sec.page_w } else { 612.0 },
        page_h_pt: if sec.page_h > 0.0 { sec.page_h } else { 792.0 },
        margin_top_pt: sec.margin_top,
        margin_bottom_pt: sec.margin_bottom,
        margin_left_pt: sec.margin_left,
        margin_right_pt: sec.margin_right,
        landscape: sec.landscape,
    };

    WordDocumentDto {
        title: if doc.core.title.is_empty() {
            None
        } else {
            Some(doc.core.title.clone())
        },
        word_count,
        char_count,
        reading_time_mins: (word_count / 200).max(usize::from(word_count > 0)),
        revision_count: doc.revisions.len(),
        page_layout,
        comments,
        blocks,
        skipped_parts: doc.skipped_parts.clone(),
    }
}

#[tauri::command]
pub async fn parse_docx(file_path: String) -> Result<WordDocumentDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&file_path).map_err(|e| format!("Failed to read DOCX: {e}"))?;
        let doc = craft_docx::read(&bytes).map_err(|e| format!("Failed to parse DOCX: {e}"))?;
        Ok(wordmodel_to_dto(&doc))
    })
    .await
    .map_err(|e| format!("DOCX task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 2b. WordCraft Pixel-Exact Page Layout & Rasterizer (wordcraft-layout + wordcraft-render)
// ---------------------------------------------------------------------------

struct CachedDocxLayoutEntry {
    file_path: String,
    modified_ms: u64,
    doc: Arc<wordcraft_doc::Document>,
    layout: Arc<wordcraft_layout::DocLayout>,
}

#[derive(Default)]
pub struct DocxRenderCache {
    entries: Mutex<Vec<CachedDocxLayoutEntry>>,
}

impl DocxRenderCache {
    fn get_or_layout(
        &self,
        file_path: &str,
    ) -> Result<(Arc<wordcraft_doc::Document>, Arc<wordcraft_layout::DocLayout>), String> {
        let modified_ms = fs::metadata(file_path)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        if let Ok(guard) = self.entries.lock() {
            if let Some(hit) = guard
                .iter()
                .find(|e| e.file_path == file_path && e.modified_ms == modified_ms)
            {
                return Ok((Arc::clone(&hit.doc), Arc::clone(&hit.layout)));
            }
        }

        let bytes = fs::read(file_path).map_err(|e| format!("Failed to read DOCX: {e}"))?;
        let doc = Arc::new(
            wordcraft_docx::read(&bytes)
                .map_err(|e| format!("Failed to parse DOCX with WordCraft: {e}"))?,
        );
        let mut layout_cache = wordcraft_layout::LayoutCache::new();
        let doc_layout = Arc::new(wordcraft_layout::layout(
            &doc,
            &mut layout_cache,
            &wordcraft_layout::LayoutOptions::default(),
        ));

        if let Ok(mut guard) = self.entries.lock() {
            guard.retain(|e| e.file_path != file_path);
            if guard.len() >= 4 {
                guard.remove(0);
            }
            guard.push(CachedDocxLayoutEntry {
                file_path: file_path.to_string(),
                modified_ms,
                doc: Arc::clone(&doc),
                layout: Arc::clone(&doc_layout),
            });
        }

        Ok((doc, doc_layout))
    }
}

#[tauri::command]
pub async fn inspect_docx_pages(
    cache: State<'_, DocxRenderCache>,
    file_path: String,
) -> Result<PdfDocumentInfo, String> {
    let (_doc, doc_layout) = cache.get_or_layout(&file_path)?;
    let pages: Vec<PdfPageInfo> = doc_layout
        .pages
        .iter()
        .enumerate()
        .map(|(index, p)| PdfPageInfo {
            index,
            width: p.w,
            height: p.h,
        })
        .collect();
    Ok(PdfDocumentInfo {
        page_count: pages.len(),
        pages,
    })
}

#[tauri::command]
pub async fn render_docx_page(
    cache: State<'_, DocxRenderCache>,
    file_path: String,
    page_index: usize,
    scale: f32,
    reading_mode: Option<String>,
) -> Result<tauri::ipc::Response, String> {
    let (doc, doc_layout) = cache.get_or_layout(&file_path)?;
    tauri::async_runtime::spawn_blocking(move || {
        let page = doc_layout
            .pages
            .get(page_index)
            .ok_or_else(|| format!("DOCX page index {page_index} out of bounds"))?;
        let clamped_scale = scale.clamp(0.5, 3.0);
        let mode = reading_mode.unwrap_or_else(|| "light".to_string());
        let mut opts = wordcraft_render::RenderOptions::default();
        match mode.as_str() {
            "dark" => {
                opts.dark = true;
            }
            "sepia" => {
                opts.read_paper = Some(wordcraft_render::SEPIA_PAPER);
            }
            _ => {}
        }
        let rendered = wordcraft_render::render_page(&doc, page, clamped_scale, &opts);
        Ok(tauri::ipc::Response::new(rendered.to_png()))
    })
    .await
    .map_err(|e| format!("DOCX render task failed: {e}"))?
}

#[tauri::command]
pub async fn parse_markdown_craft(content: String) -> Result<WordDocumentDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let doc = craft_markdown::import(&content);
        Ok(wordmodel_to_dto(&doc))
    })
    .await
    .map_err(|e| format!("Markdown task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 3. Excel (.xlsx / .xlsm / .xlsb) (GridCraft / craft-xlsx)
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct XlsxCellDto {
    pub col: u32,
    pub value: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub formula: Option<String>,
    pub kind: &'static str,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct XlsxRowDto {
    pub row: u32,
    pub cells: Vec<XlsxCellDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct XlsxSheetDto {
    pub name: String,
    pub row_count: usize,
    pub col_count: u32,
    pub rows: Vec<XlsxRowDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct XlsxWorkbookDto {
    pub sheets: Vec<XlsxSheetDto>,
    pub warnings: Vec<String>,
}

fn format_xlsx_cell_value(
    val: &craft_xlsx::CellValue,
    shared_strings: &[craft_xlsx::StringItem],
) -> (String, &'static str) {
    use craft_xlsx::CellValue;
    match val {
        CellValue::Empty => (String::new(), "empty"),
        CellValue::Number(n) => {
            if n.fract() == 0.0 && n.abs() < 1e15 {
                (format!("{}", *n as i64), "number")
            } else {
                (format!("{n}"), "number")
            }
        }
        CellValue::Shared(idx) => {
            let s = shared_strings
                .get(*idx as usize)
                .map(|item| item.text.to_string())
                .unwrap_or_default();
            (s, "string")
        }
        CellValue::Text(s) => (s.to_string(), "string"),
        CellValue::Inline(item) => (item.text.to_string(), "string"),
        CellValue::Bool(b) => (if *b { "TRUE" } else { "FALSE" }.to_string(), "bool"),
        CellValue::Error(e) => (format!("{e:?}"), "error"),
        CellValue::Date(d) => (d.clone(), "date"),
        _ => (String::new(), "other"),
    }
}

#[tauri::command]
pub async fn parse_xlsx(file_path: String) -> Result<XlsxWorkbookDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&file_path).map_err(|e| format!("Failed to read XLSX: {e}"))?;
        let mut pkg = craft_xlsx::Package::open(&bytes, &craft_xlsx::Limits::default())
            .map_err(|e| format!("Failed to open XLSX package: {e}"))?;
        let workbook = pkg
            .workbook()
            .map_err(|e| format!("Failed to read workbook: {e}"))?;
        let shared_strings = pkg.shared_strings().unwrap_or_default();

        let mut sheets = Vec::new();
        const MAX_PREVIEW_ROWS: usize = 5000;

        for entry in &workbook.sheets {
            let mut rows_dto = Vec::new();
            let mut max_col = 0u32;

            let _ = pkg.sheet(entry, |row| {
                if rows_dto.len() >= MAX_PREVIEW_ROWS {
                    return Ok(());
                }
                let mut cells_dto = Vec::new();
                for cell in row.cells {
                    let (text, kind) = format_xlsx_cell_value(&cell.value, &shared_strings);
                    let formula = cell.formula.map(|f| f.text);
                    if text.is_empty() && formula.is_none() {
                        continue;
                    }
                    if cell.at.col + 1 > max_col {
                        max_col = cell.at.col + 1;
                    }
                    cells_dto.push(XlsxCellDto {
                        col: cell.at.col,
                        value: text,
                        formula,
                        kind,
                    });
                }
                if !cells_dto.is_empty() {
                    rows_dto.push(XlsxRowDto {
                        row: row.index,
                        cells: cells_dto,
                    });
                }
                Ok(())
            });

            sheets.push(XlsxSheetDto {
                name: entry.name.clone(),
                row_count: rows_dto.len(),
                col_count: max_col,
                rows: rows_dto,
            });
        }

        Ok(XlsxWorkbookDto {
            sheets,
            warnings: pkg.warnings().to_vec(),
        })
    })
    .await
    .map_err(|e| format!("XLSX task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 4. CSV / TSV (GridCraft / craft-csv)
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvDocumentDto {
    pub delimiter: String,
    pub headers: Vec<String>,
    pub rows: Vec<Vec<String>>,
    pub total_rows: usize,
    pub total_cols: usize,
}

#[tauri::command]
pub async fn parse_csv(file_path: String) -> Result<CsvDocumentDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&file_path).map_err(|e| format!("Failed to read CSV: {e}"))?;
        let text = craft_csv::decode_text(&bytes);
        let delim_byte = craft_csv::sniff_csv_delimiter(&text, '"');
        let delim = char::from(delim_byte);
        let mut all_rows = craft_csv::records(&text, delim, '"', 512, 20_000);

        let total_rows = all_rows.len();
        let total_cols = all_rows.iter().map(|r| r.len()).max().unwrap_or(0);
        let headers = if all_rows.is_empty() {
            Vec::new()
        } else {
            all_rows.remove(0)
        };

        Ok(CsvDocumentDto {
            delimiter: match delim {
                '\t' => "TAB".to_string(),
                ';' => ";".to_string(),
                _ => ",".to_string(),
            },
            headers,
            rows: all_rows,
            total_rows,
            total_cols,
        })
    })
    .await
    .map_err(|e| format!("CSV task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 5. PowerPoint (.pptx / .potx / .ppsx) (DeckCraft / craft-pptx)
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PptxShapeDto {
    pub kind: String,
    pub geom: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub rotation: f64,
    pub paragraphs: Vec<Vec<WordRunDto>>,
    pub para_aligns: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vertical_align: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image_data_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fill_hex: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stroke_hex: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stroke_width: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub table_rows: Option<Vec<Vec<Vec<WordRunDto>>>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PptxSlideDto {
    pub index: usize,
    pub title: String,
    pub notes: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub background_css: Option<String>,
    pub shapes: Vec<PptxShapeDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PptxDeckDto {
    pub slide_width: f64,
    pub slide_height: f64,
    pub slide_count: usize,
    pub slides: Vec<PptxSlideDto>,
}

fn rgba_to_css(c: craft_drawingml::color::Rgba) -> String {
    if c.a == 255 {
        format!("#{:02x}{:02x}{:02x}", c.r, c.g, c.b)
    } else {
        format!(
            "rgba({}, {}, {}, {:.3})",
            c.r,
            c.g,
            c.b,
            c.a as f32 / 255.0
        )
    }
}

fn resolve_fill_css(
    fill: &craft_drawingml::style::Fill,
    scheme: &craft_drawingml::color::ColorScheme,
    pres: &craft_pptx::Presentation,
) -> Option<String> {
    match fill {
        craft_drawingml::style::Fill::Solid { color } => {
            Some(rgba_to_css(color.resolve(scheme, None)))
        }
        craft_drawingml::style::Fill::Gradient(grad) => {
            if grad.stops.is_empty() {
                None
            } else if grad.stops.len() == 1 {
                Some(rgba_to_css(grad.stops[0].color.resolve(scheme, None)))
            } else {
                let stops: Vec<String> = grad
                    .stops
                    .iter()
                    .map(|s| {
                        format!(
                            "{} {:.1}%",
                            rgba_to_css(s.color.resolve(scheme, None)),
                            s.pos * 100.0
                        )
                    })
                    .collect();
                Some(format!("linear-gradient(180deg, {})", stops.join(", ")))
            }
        }
        craft_drawingml::style::Fill::Picture(pic) => {
            pres.media(pic.media).map(|item| {
                let mime = if item.content_type.is_empty() {
                    sniff_image_mime(&item.data)
                } else {
                    item.content_type.as_str()
                };
                format!(
                    "url(\"data:{};base64,{}\") center / cover no-repeat",
                    mime,
                    BASE64.encode(&*item.data)
                )
            })
        }
        _ => None,
    }
}

fn resolve_slide_background_css(
    slide: &craft_pptx::Slide,
    layout: Option<&craft_pptx::Layout>,
    master: Option<&craft_pptx::Master>,
    scheme: &craft_drawingml::color::ColorScheme,
    pres: &craft_pptx::Presentation,
) -> Option<String> {
    let bg = slide
        .background
        .as_ref()
        .or_else(|| layout.and_then(|l| l.background.as_ref()))
        .or_else(|| master.and_then(|m| m.background.as_ref()))?;

    match bg {
        craft_pptx::Background::Fill { fill } => resolve_fill_css(fill, scheme, pres),
        craft_pptx::Background::Ref { color, .. } => Some(rgba_to_css(color.resolve(scheme, None))),
    }
}

fn align_to_css(a: craft_drawingml::text::Align) -> &'static str {
    match a {
        craft_drawingml::text::Align::Center => "center",
        craft_drawingml::text::Align::Right => "right",
        craft_drawingml::text::Align::Justify | craft_drawingml::text::Align::JustLow => "justify",
        _ => "left",
    }
}

fn drawingml_text_to_runs(
    body: &craft_drawingml::text::TextBody,
    scheme: &craft_drawingml::color::ColorScheme,
) -> (Vec<Vec<WordRunDto>>, Vec<String>) {
    let mut paragraphs = Vec::with_capacity(body.paragraphs.len());
    let mut aligns = Vec::with_capacity(body.paragraphs.len());

    for p in &body.paragraphs {
        aligns.push(
            p.props
                .align
                .map(align_to_css)
                .unwrap_or("left")
                .to_string(),
        );
        let runs: Vec<WordRunDto> = p
            .runs
            .iter()
            .filter(|r| !r.text.is_empty())
            .map(|r| {
                let color = r.props.fill.as_ref().and_then(|f| match f {
                    craft_drawingml::style::Fill::Solid { color } => {
                        Some(rgba_to_css(color.resolve(scheme, None)))
                    }
                    _ => None,
                });
                WordRunDto {
                    text: r.text.clone(),
                    bold: r.props.bold.unwrap_or(false),
                    italic: r.props.italic.unwrap_or(false),
                    underline: r.props.underline.is_some(),
                    strike: r.props.strike.is_some(),
                    code: false,
                    color,
                    font_family: r.props.font.clone(),
                    font_size: r.props.size.map(|s| s as f32),
                }
            })
            .collect();
        paragraphs.push(runs);
    }

    (paragraphs, aligns)
}

fn collect_pptx_shapes(
    shapes: &[craft_pptx::Shape],
    pres: &craft_pptx::Presentation,
    master: Option<&craft_pptx::Master>,
    layout: Option<&craft_pptx::Layout>,
    scheme: &craft_drawingml::color::ColorScheme,
    out: &mut Vec<PptxShapeDto>,
) {
    for shape in shapes {
        if shape.hidden {
            continue;
        }
        if shape.is_group() {
            collect_pptx_shapes(shape.children(), pres, master, layout, scheme, out);
            continue;
        }

        let (layout_ph, master_ph) = match master {
            Some(m) => craft_pptx::placeholder::parents(
                m,
                layout,
                craft_pptx::placeholder::Owner::Slide,
                shape,
            ),
            None => (None, None),
        };

        let (paragraphs, para_aligns) = shape
            .text
            .as_ref()
            .map(|b| drawingml_text_to_runs(b, scheme))
            .unwrap_or_default();

        let vertical_align = shape.text.as_ref().and_then(|b| {
            b.body.anchor.map(|a| match a {
                craft_drawingml::text::Anchor::Middle => "center".to_string(),
                craft_drawingml::text::Anchor::Bottom => "flex-end".to_string(),
                craft_drawingml::text::Anchor::Top
                | craft_drawingml::text::Anchor::Justified
                | craft_drawingml::text::Anchor::Distributed => "flex-start".to_string(),
            })
        });

        let mut image_data_url = None;
        let mut table_rows = None;

        match &shape.kind {
            craft_pptx::ShapeKind::Picture { fill } => {
                if let Some(item) = pres.media(fill.media) {
                    let mime = if item.content_type.is_empty() {
                        sniff_image_mime(&item.data)
                    } else {
                        item.content_type.as_str()
                    };
                    image_data_url = Some(format!(
                        "data:{};base64,{}",
                        mime,
                        BASE64.encode(&*item.data)
                    ));
                }
            }
            craft_pptx::ShapeKind::Table(tbl) => {
                let rows = tbl
                    .rows
                    .iter()
                    .map(|row| {
                        row.cells
                            .iter()
                            .map(|cell| {
                                drawingml_text_to_runs(&cell.text, scheme)
                                    .0
                                    .into_iter()
                                    .flatten()
                                    .collect()
                            })
                            .collect()
                    })
                    .collect();
                table_rows = Some(rows);
            }
            _ => {}
        }

        let effective_fill = shape
            .fill
            .as_ref()
            .or_else(|| layout_ph.and_then(|s| s.fill.as_ref()))
            .or_else(|| master_ph.and_then(|s| s.fill.as_ref()));
        let fill_hex = effective_fill.and_then(|f| resolve_fill_css(f, scheme, pres));

        let stroke_hex = shape.line.as_ref().and_then(|l| {
            l.fill
                .as_ref()
                .and_then(|f| resolve_fill_css(f, scheme, pres))
        });
        let stroke_width = shape.line.as_ref().and_then(|l| l.width);

        let has_text = paragraphs.iter().any(|p| !p.is_empty());
        if !has_text
            && image_data_url.is_none()
            && table_rows.is_none()
            && fill_hex.is_none()
            && stroke_hex.is_none()
        {
            continue;
        }

        let xfrm = shape
            .xfrm
            .or_else(|| layout_ph.and_then(|s| s.xfrm))
            .or_else(|| master_ph.and_then(|s| s.xfrm))
            .unwrap_or_default();

        if xfrm.w <= 0.0 && xfrm.h <= 0.0 {
            continue;
        }

        out.push(PptxShapeDto {
            kind: shape.kind_name().to_string(),
            geom: shape.geom.preset_name().unwrap_or("rect").to_string(),
            x: xfrm.x,
            y: xfrm.y,
            width: xfrm.w,
            height: xfrm.h,
            rotation: xfrm.rot,
            paragraphs,
            para_aligns,
            vertical_align,
            image_data_url,
            fill_hex,
            stroke_hex,
            stroke_width,
            table_rows,
        });
    }
}

struct CachedPptxEntry {
    file_path: String,
    modified_ms: u64,
    pres: Arc<deckcraft_model::Presentation>,
}

#[derive(Default)]
pub struct PptxRenderCache {
    entries: Mutex<Vec<CachedPptxEntry>>,
}

impl PptxRenderCache {
    fn get_or_load(&self, file_path: &str) -> Result<Arc<deckcraft_model::Presentation>, String> {
        let modified_ms = fs::metadata(file_path)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        if let Ok(guard) = self.entries.lock() {
            if let Some(hit) = guard
                .iter()
                .find(|e| e.file_path == file_path && e.modified_ms == modified_ms)
            {
                return Ok(Arc::clone(&hit.pres));
            }
        }

        let bytes = fs::read(file_path).map_err(|e| format!("Failed to read presentation: {e}"))?;
        let pres = if deckcraft_ppt::sniff(&bytes) {
            deckcraft_ppt::import(&bytes)
                .map_err(|e| format!("Failed to parse PPT with DeckCraft: {e}"))?
        } else {
            deckcraft_pptx::import(&bytes)
                .map_err(|e| format!("Failed to parse PPTX with DeckCraft: {e}"))?
        };
        let pres = Arc::new(pres);

        if let Ok(mut guard) = self.entries.lock() {
            guard.retain(|e| e.file_path != file_path);
            if guard.len() >= 4 {
                guard.remove(0);
            }
            guard.push(CachedPptxEntry {
                file_path: file_path.to_string(),
                modified_ms,
                pres: Arc::clone(&pres),
            });
        }

        Ok(pres)
    }
}

#[tauri::command]
pub async fn inspect_pptx_slides(
    cache: State<'_, PptxRenderCache>,
    file_path: String,
) -> Result<PdfDocumentInfo, String> {
    let pres = cache.get_or_load(&file_path)?;
    let pages: Vec<PdfPageInfo> = (0..pres.slides.len())
        .map(|index| PdfPageInfo {
            index,
            width: pres.slide_size.width as f32,
            height: pres.slide_size.height as f32,
        })
        .collect();
    Ok(PdfDocumentInfo {
        page_count: pages.len(),
        pages,
    })
}

#[tauri::command]
pub async fn render_pptx_slide(
    cache: State<'_, PptxRenderCache>,
    file_path: String,
    slide_index: usize,
    scale: f32,
) -> Result<tauri::ipc::Response, String> {
    let pres = cache.get_or_load(&file_path)?;
    tauri::async_runtime::spawn_blocking(move || {
        if slide_index >= pres.slides.len() {
            return Err(format!("PPTX slide index {slide_index} out of bounds"));
        }
        let clamped_scale = (scale as f64).clamp(0.5, 3.0);
        let opts = deckcraft_render::RenderOpts {
            scale: clamped_scale,
            ..Default::default()
        };
        let rendered = deckcraft_render::render_slide(&pres, slide_index, &opts);
        Ok(tauri::ipc::Response::new(rendered.to_png()))
    })
    .await
    .map_err(|e| format!("PPTX render task failed: {e}"))?
}

#[tauri::command]
pub async fn parse_pptx(file_path: String) -> Result<PptxDeckDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&file_path).map_err(|e| format!("Failed to read PPTX: {e}"))?;
        let pres = craft_pptx::import(&bytes, &craft_pptx::Plain)
            .map_err(|e| format!("Failed to parse PPTX: {e}"))?;

        let slides: Vec<PptxSlideDto> = pres
            .slides
            .iter()
            .enumerate()
            .map(|(index, slide)| {
                let (master, layout) = match pres.master_for(slide) {
                    Some((m, l)) => (Some(m), l),
                    None => (None, None),
                };
                let scheme = match (master, slide.color_map.as_deref()) {
                    (Some(m), Some(map)) => m.scheme_with(map),
                    (Some(m), None) => layout
                        .and_then(|l| l.color_map.as_deref())
                        .map(|map| m.scheme_with(map))
                        .unwrap_or_else(|| m.scheme()),
                    _ => craft_drawingml::theme::Theme::default().colors,
                };
                let background_css =
                    resolve_slide_background_css(slide, layout, master, &scheme, &pres);
                let mut shapes = Vec::new();
                collect_pptx_shapes(&slide.shapes, &pres, master, layout, &scheme, &mut shapes);
                PptxSlideDto {
                    index,
                    title: slide.title(),
                    notes: slide.notes_text(),
                    background_css,
                    shapes,
                }
            })
            .collect();

        Ok(PptxDeckDto {
            slide_width: pres.slide_size.width,
            slide_height: pres.slide_size.height,
            slide_count: slides.len(),
            slides,
        })
    })
    .await
    .map_err(|e| format!("PPTX task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 6. Image (PhotoCraft / craft-image-codecs)
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageInfoDto {
    pub width: u32,
    pub height: u32,
    pub layout: String,
    pub sample_type: String,
    pub has_icc: bool,
    pub png_data_url: String,
}

#[tauri::command]
pub async fn decode_image_craft(file_path: String) -> Result<ImageInfoDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&file_path).map_err(|e| format!("Failed to read image: {e}"))?;
        let img = craft_image_codecs::decode(&bytes)
            .map_err(|e| format!("Failed to decode image: {e}"))?;

        let width = img.width();
        let height = img.height();
        let layout = format!("{:?}", img.layout());
        let sample_type = format!("{:?}", img.sample_type());
        let has_icc = img.icc.is_some();

        let png_bytes = craft_image_codecs::encode(
            &img,
            craft_image_codecs::Format::Png,
            &craft_image_codecs::EncodeOptions::default(),
        )
        .map_err(|e| format!("Failed to encode PNG: {e}"))?;

        Ok(ImageInfoDto {
            width,
            height,
            layout,
            sample_type,
            has_icc,
            png_data_url: format!("data:image/png;base64,{}", BASE64.encode(png_bytes)),
        })
    })
    .await
    .map_err(|e| format!("Image task failed: {e}"))?
}

// ---------------------------------------------------------------------------
// 7. Video (craft-media ISO BMFF / Matroska container & codec probe)
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoTrackDto {
    pub id: u32,
    pub kind: String,
    pub codec: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub sample_rate: Option<f64>,
    pub channels: Option<u32>,
    pub sample_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoInfoDto {
    pub container: String,
    pub duration_secs: f64,
    pub tracks: Vec<VideoTrackDto>,
}

#[tauri::command]
pub async fn probe_video_craft(file_path: String) -> Result<VideoInfoDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let file = fs::File::open(&file_path).map_err(|e| format!("Failed to open video: {e}"))?;
        let ext = std::path::Path::new(&file_path)
            .extension()
            .map(|e| e.to_string_lossy().to_ascii_lowercase())
            .unwrap_or_default();

        if matches!(ext.as_str(), "mp4" | "mov" | "m4v") {
            if let Ok(mp4) = craft_media::isobmff::open(file) {
                let duration_secs = if mp4.timescale > 0 {
                    mp4.duration as f64 / mp4.timescale as f64
                } else {
                    0.0
                };
                let tracks = mp4
                    .tracks
                    .iter()
                    .map(|t| {
                        let kind = format!("{:?}", t.kind);
                        let codec = format!("{:?}", t.codec());
                        let (width, height) = t
                            .video()
                            .map(|v| (Some(u32::from(v.width)), Some(u32::from(v.height))))
                            .unwrap_or((None, None));
                        let (sample_rate, channels) = t
                            .audio()
                            .map(|a| (Some(a.sample_rate), Some(a.channels)))
                            .unwrap_or((None, None));
                        VideoTrackDto {
                            id: t.id,
                            kind,
                            codec,
                            width,
                            height,
                            sample_rate,
                            channels,
                            sample_count: t.samples.len(),
                        }
                    })
                    .collect();

                return Ok(VideoInfoDto {
                    container: "ISO BMFF (MP4/MOV)".to_string(),
                    duration_secs,
                    tracks,
                });
            }
        }

        Ok(VideoInfoDto {
            container: ext.to_uppercase(),
            duration_secs: 0.0,
            tracks: Vec::new(),
        })
    })
    .await
    .map_err(|e| format!("Video probe task failed: {e}"))?
}
