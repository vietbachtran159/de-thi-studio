import { PDFDocument, PDFFont, PDFPage, degrees, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type {
  ExamDocument,
  ExamElement,
  FontFamily,
  ImageElement,
  PatternElement,
  ShapeElement,
  TableElement,
  TextAlign,
  TextElement,
  TextStyle,
  VerticalAlign,
} from '../types';
import { MM_TO_PT, PAGE_HEIGHT_MM, PAGE_WIDTH_MM, PT_TO_MM } from '../types';
import {
  PDF_FONT_FILES,
  elementInset,
  fontVariant,
  strokeDash,
} from '../utils';

const PAGE_W_PT = PAGE_WIDTH_MM * MM_TO_PT;
const PAGE_H_PT = PAGE_HEIGHT_MM * MM_TO_PT;
const S = MM_TO_PT;

type FontKey = string;
type Face = { family: FontFamily; bold: boolean; italic: boolean };

interface PdfContext {
  pdf: PDFDocument;
  fonts: Map<FontKey, PDFFont>;
  images: Map<string, Awaited<ReturnType<PDFDocument['embedPng']>>>;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function parseColor(value: string): RgbColor | null {
  if (!value || value === 'transparent' || value === 'none') return null;
  let hex = value.trim();
  if (hex.startsWith('#')) hex = hex.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((char) => char + char)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16) / 255,
    g: parseInt(hex.slice(2, 4), 16) / 255,
    b: parseInt(hex.slice(4, 6), 16) / 255,
  };
}

function pdfColor(value: string) {
  const color = parseColor(value);
  return color ? rgb(color.r, color.g, color.b) : undefined;
}

function pdfDash(dash?: number[]): number[] | undefined {
  return dash && dash.length ? dash.map((value) => value * S) : undefined;
}

function fontKey(family: FontFamily, bold: boolean, italic: boolean): FontKey {
  return `${family}|${bold ? 1 : 0}|${italic ? 1 : 0}`;
}

function faceOf(style: Pick<TextStyle, 'fontFamily' | 'bold' | 'italic'>): Face {
  return { family: style.fontFamily, bold: style.bold, italic: style.italic };
}

async function fetchFontBytes(path: string): Promise<ArrayBuffer> {
  const base = import.meta.env.BASE_URL || '/';
  const url = `${base.replace(/\/$/, '')}${path}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Không tải được font: ${path}`);
  return response.arrayBuffer();
}

async function embedFonts(doc: ExamDocument, pdf: PDFDocument): Promise<Map<FontKey, PDFFont>> {
  const needed = new Map<FontKey, Face>();
  const addFace = (face: Face) => {
    needed.set(fontKey(face.family, face.bold, face.italic), face);
  };

  doc.elements.forEach((element) => {
    if (element.type === 'text') {
      addFace(faceOf(element.style));
    } else if (element.type === 'table') {
      const baseFace: Face = {
        family: element.fontFamily,
        bold: element.bold,
        italic: false,
      };
      addFace(baseFace);
      if (element.header && element.rows > 0) {
        addFace({ ...baseFace, bold: true });
      }
    }
  });

  if (!needed.size) addFace({ family: 'Be Vietnam Pro', bold: false, italic: false });

  const fonts = new Map<FontKey, PDFFont>();
  await Promise.all(
    [...needed.entries()].map(async ([key, face]) => {
      const variant = fontVariant(face.bold, face.italic);
      const path = PDF_FONT_FILES[face.family][variant];
      const bytes = await fetchFontBytes(path);
      fonts.set(key, await pdf.embedFont(bytes, { subset: true }));
    }),
  );
  return fonts;
}

function getFont(fonts: Map<FontKey, PDFFont>, face: Face): PDFFont {
  return (
    fonts.get(fontKey(face.family, face.bold, face.italic)) ??
    fonts.get(fontKey(face.family, false, false)) ??
    [...fonts.values()][0]
  );
}

/**
 * Convert a point in element-local millimetres (top-left origin) into PDF
 * coordinates, taking the element rotation around its centre into account.
 */
function localToPdf(
  element: Pick<ExamElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  localXmm: number,
  localYmm: number,
): { x: number; y: number } {
  const theta = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const centerPdfX = (element.x + element.width / 2) * S;
  const centerPdfY = PAGE_H_PT - (element.y + element.height / 2) * S;
  const vectorX = (localXmm - element.width / 2) * S;
  const vectorY = (localYmm - element.height / 2) * S;
  const rotatedX = cos * vectorX - sin * vectorY;
  const rotatedY = sin * vectorX + cos * vectorY;
  return { x: centerPdfX + rotatedX, y: centerPdfY - rotatedY };
}

function drawLineLocal(
  page: PDFPage,
  element: ExamElement,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  widthPt: number,
  opacity: number,
  dash?: number[],
) {
  const start = localToPdf(element, x1, y1);
  const end = localToPdf(element, x2, y2);
  const stroke = pdfColor(color);
  if (!stroke) return;
  page.drawLine({
    start,
    end,
    thickness: Math.max(0.2, widthPt),
    color: stroke,
    opacity,
    dashArray: dash && dash.length ? dash : undefined,
  });
}

function drawLocalRect(
  page: PDFPage,
  element: ExamElement,
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    fill?: string;
    fillOpacity?: number;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    dash?: number[];
  },
) {
  if (width <= 0 || height <= 0) return;
  const anchor = localToPdf(element, x, y + height);
  page.drawRectangle({
    x: anchor.x,
    y: anchor.y,
    width: width * S,
    height: height * S,
    rotate: degrees(-element.rotation),
    color: options.fill ? pdfColor(options.fill) : undefined,
    opacity: options.fillOpacity ?? options.opacity ?? 1,
    borderColor: options.stroke ? pdfColor(options.stroke) : undefined,
    borderWidth: options.strokeWidth ?? 0,
    borderDashArray: options.dash,
  });
}

function roundedRectPath(widthPt: number, heightPt: number, radiusPt: number): string {
  const radius = Math.max(0, Math.min(radiusPt, Math.min(widthPt, heightPt) / 2));
  if (radius < 0.2) {
    return `M 0 0 H ${widthPt} V ${heightPt} H 0 Z`;
  }
  return [
    `M ${radius} 0`,
    `H ${widthPt - radius}`,
    `Q ${widthPt} 0 ${widthPt} ${radius}`,
    `V ${heightPt - radius}`,
    `Q ${widthPt} ${heightPt} ${widthPt - radius} ${heightPt}`,
    `H ${radius}`,
    `Q 0 ${heightPt} 0 ${heightPt - radius}`,
    `V ${radius}`,
    `Q 0 0 ${radius} 0`,
    'Z',
  ].join(' ');
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const output: string[] = [];
  const paragraphs = text.replace(/\r\n?/g, '\n').split('\n');
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      output.push('');
      continue;
    }
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) {
        if (font.widthOfTextAtSize(candidate, size) > maxWidth && !line) {
          let chars = '';
          for (const char of word) {
            if (font.widthOfTextAtSize(chars + char, size) > maxWidth && chars) {
              output.push(chars);
              chars = char;
            } else {
              chars += char;
            }
          }
          line = chars;
        } else {
          line = candidate;
        }
      } else {
        output.push(line);
        line = word;
      }
    }
    if (line) output.push(line);
  }
  return output.length ? output : [''];
}

function drawTextBlock(
  page: PDFPage,
  element: ExamElement,
  options: {
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    fontFamily: FontFamily;
    fontSize: number;
    bold: boolean;
    italic: boolean;
    underline?: boolean;
    color: string;
    align: TextAlign;
    verticalAlign: VerticalAlign;
    lineHeight: number;
    opacity: number;
  },
  ctx: PdfContext,
) {
  const font = getFont(ctx.fonts, {
    family: options.fontFamily,
    bold: options.bold,
    italic: options.italic,
  });
  const size = Math.max(2, options.fontSize);
  const maxWidth = Math.max(4, options.width * S);
  const lines = wrapText(options.text, font, size, maxWidth);
  const lineHeight = size * options.lineHeight;
  const blockHeight = lines.length * lineHeight;
  let verticalOffset = 0;
  if (options.verticalAlign === 'middle') {
    verticalOffset = Math.max(0, (options.height * S - blockHeight) / 2);
  } else if (options.verticalAlign === 'bottom') {
    verticalOffset = Math.max(0, options.height * S - blockHeight);
  }
  const color = pdfColor(options.color) ?? rgb(0, 0, 0);

  lines.forEach((line, index) => {
    if (!line) return;
    const lineWidth = font.widthOfTextAtSize(line, size);
    let xOffset = 0;
    if (options.align === 'center') xOffset = Math.max(0, (maxWidth - lineWidth) / 2);
    else if (options.align === 'right') xOffset = Math.max(0, maxWidth - lineWidth);
    const baselineY = options.y + verticalOffset / S + (index * lineHeight + size * 0.8) / S;
    const anchor = localToPdf(element, options.x + xOffset / S, baselineY);
    page.drawText(line, {
      x: anchor.x,
      y: anchor.y,
      size,
      font,
      color,
      opacity: options.opacity,
      rotate: degrees(-element.rotation),
    });
    if (options.underline) {
      drawLineLocal(
        page,
        element,
        options.x + xOffset / S,
        baselineY + 1.8 * PT_TO_MM,
        options.x + (xOffset + lineWidth) / S,
        baselineY + 1.8 * PT_TO_MM,
        options.color,
        0.6,
        options.opacity,
      );
    }
  });
}

function drawTextElement(
  page: PDFPage,
  element: TextElement,
  ctx: PdfContext,
) {
  const inset = elementInset(element.style);
  drawTextBlock(
    page,
    element,
    {
      text: element.content,
      x: inset,
      y: inset,
      width: Math.max(1, element.width - inset * 2),
      height: Math.max(1, element.height - inset * 2),
      fontFamily: element.style.fontFamily,
      fontSize: element.style.fontSize,
      bold: element.style.bold,
      italic: element.style.italic,
      underline: element.style.underline,
      color: element.style.color,
      align: element.style.align,
      verticalAlign: element.style.verticalAlign,
      lineHeight: element.style.lineHeight,
      opacity: element.opacity,
    },
    ctx,
  );
}

function drawShapeElement(page: PDFPage, element: ShapeElement) {
  const widthPt = element.width * S;
  const heightPt = element.height * S;
  const borderWidth = element.strokeWidth;
  const fill = pdfColor(element.fill);
  const stroke = pdfColor(element.stroke);
  const dash = pdfDash(strokeDash(element.borderStyle));

  if (element.shape === 'line') {
    drawLineLocal(
      page,
      element,
      0,
      element.height / 2,
      element.width,
      element.height / 2,
      element.stroke,
      Math.max(0.2, borderWidth),
      element.opacity,
      dash,
    );
  } else {
    const topLeft = localToPdf(element, 0, 0);
    let path = '';
    if (element.shape === 'ellipse') {
      const center = localToPdf(element, element.width / 2, element.height / 2);
      page.drawEllipse({
        x: center.x,
        y: center.y,
        xScale: (element.width / 2) * S,
        yScale: (element.height / 2) * S,
        rotate: degrees(-element.rotation),
        color: fill,
        borderColor: stroke,
        borderWidth: borderWidth > 0 ? borderWidth : undefined,
        borderDashArray: dash,
        opacity: element.opacity,
        borderOpacity: element.opacity,
      });
    } else {
      if (element.shape === 'triangle') {
        path = `M ${widthPt / 2} 0 L ${widthPt} ${heightPt} L 0 ${heightPt} Z`;
      } else {
        path = roundedRectPath(widthPt, heightPt, element.borderRadius * S);
      }
      if (path) {
        page.drawSvgPath(path, {
          x: topLeft.x,
          y: topLeft.y,
          scale: 1,
          rotate: degrees(-element.rotation),
          color: fill,
          opacity: element.opacity,
          borderColor: borderWidth > 0 ? stroke : undefined,
          borderWidth: borderWidth > 0 ? borderWidth : undefined,
          borderOpacity: element.opacity,
          borderDashArray: dash,
        });
      }
    }
  }

  if (element.placeholder === 'photo') {
    const cx = element.width / 2;
    const cy = element.height / 2 - 2;
    const k = Math.min(element.width, element.height) / 55;
    drawLineLocal(page, element, cx - 7 * k, cy + 5 * k, cx + 7 * k, cy + 5 * k, element.stroke, 0.45, element.opacity);
    drawLineLocal(page, element, cx + 7 * k, cy + 5 * k, cx + 7 * k, cy - 6 * k, element.stroke, 0.45, element.opacity);
    drawLineLocal(page, element, cx + 7 * k, cy - 6 * k, cx - 7 * k, cy - 6 * k, element.stroke, 0.45, element.opacity);
    drawLineLocal(page, element, cx - 7 * k, cy - 6 * k, cx - 7 * k, cy + 5 * k, element.stroke, 0.45, element.opacity);
    drawLineLocal(page, element, cx - 6 * k, cy + 4 * k, cx - 1.5 * k, cy - 1.5 * k, element.stroke, 0.45, element.opacity);
    drawLineLocal(page, element, cx - 1.5 * k, cy - 1.5 * k, cx + 3 * k, cy + 4 * k, element.stroke, 0.45, element.opacity);
  }
}

function drawPatternElement(page: PDFPage, element: PatternElement) {
  if (element.background && element.background !== 'transparent') {
    drawLocalRect(page, element, 0, 0, element.width, element.height, {
      fill: element.background,
      opacity: element.opacity,
    });
  }
  const strokeWidth = Math.max(0.15, element.strokeWidth);
  const color = element.color;
  const opacity = element.opacity;

  if (element.pattern === 'blank') {
    const dash = [2.2 / PT_TO_MM, 1.8 / PT_TO_MM];
    drawLineLocal(page, element, 0, 0, element.width, 0, color, strokeWidth, opacity, dash);
    drawLineLocal(page, element, element.width, 0, element.width, element.height, color, strokeWidth, opacity, dash);
    drawLineLocal(page, element, element.width, element.height, 0, element.height, color, strokeWidth, opacity, dash);
    drawLineLocal(page, element, 0, element.height, 0, 0, color, strokeWidth, opacity, dash);
    return;
  }

  if (element.pattern === 'single') {
    drawLineLocal(page, element, 0, element.height, element.width, element.height, color, strokeWidth, opacity);
    return;
  }

  if (element.pattern === 'grid') {
    const step = Math.max(2, element.gap);
    for (let x = 0; x <= element.width + 0.01; x += step) {
      drawLineLocal(page, element, x, 0, x, element.height, color, strokeWidth, opacity);
    }
    for (let y = 0; y <= element.height + 0.01; y += step) {
      drawLineLocal(page, element, 0, y, element.width, y, color, strokeWidth, opacity);
    }
    return;
  }

  if (element.pattern === 'fourline') {
    const spacing = Math.max(1.6, (element.gap - 4) / 3);
    const groupHeight = spacing * 3;
    for (let baseY = 0; baseY + groupHeight <= element.height + 0.01; baseY += element.gap) {
      for (let line = 0; line < 4; line += 1) {
        const y = baseY + line * spacing;
        drawLineLocal(page, element, 0, y, element.width, y, color, strokeWidth, opacity);
      }
    }
    return;
  }

  if (element.pattern === 'dashedmid') {
    const step = Math.max(4, element.gap);
    const dash = [2.4 / PT_TO_MM, 2.4 / PT_TO_MM];
    for (let baseY = step; baseY <= element.height + 0.01; baseY += step) {
      drawLineLocal(page, element, 0, baseY, element.width, baseY, color, strokeWidth, opacity);
      drawLineLocal(page, element, 0, baseY - step / 2, element.width, baseY - step / 2, color, strokeWidth, opacity, dash);
    }
    return;
  }

  const step = Math.max(3, element.gap);
  for (let y = step; y < element.height - 0.01; y += step) {
    drawLineLocal(page, element, 0, y, element.width, y, color, strokeWidth, opacity);
  }
}

function drawTableElement(page: PDFPage, element: TableElement, ctx: PdfContext) {
  const rows = Math.max(1, element.rows);
  const cols = Math.max(1, element.cols);
  const cellWidth = element.width / cols;
  const cellHeight = element.height / rows;
  const borderWidth = Math.max(0.2, element.strokeWidth);
  const padding = Math.max(0.4, element.cellPadding);
  const fontCache = new Map<string, PDFFont>();
  const getTableFont = (bold: boolean) => {
    const key = fontKey(element.fontFamily, bold, false);
    if (!fontCache.has(key)) {
      fontCache.set(key, getFont(ctx.fonts, { family: element.fontFamily, bold, italic: false }));
    }
    return fontCache.get(key)!;
  };

  if (element.header) {
    drawLocalRect(page, element, 0, 0, element.width, cellHeight, {
      fill: element.headerFill,
      opacity: element.opacity,
    });
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const value = element.cells[row]?.[col] ?? '';
      if (!value) continue;
      const isHeader = element.header && row === 0;
      const font = getTableFont(isHeader ? true : element.bold);
      const size = element.fontSize;
      const maxWidth = Math.max(2, (cellWidth - padding * 2) * S);
      const lines = wrapText(value, font, size, maxWidth);
      const lineHeight = size * 1.25;
      const contentHeight = cellHeight - padding * 2;
      let vOffset = padding;
      if (element.verticalAlign === 'middle') {
        vOffset = Math.max(padding, padding + (contentHeight - (lines.length * lineHeight) / S) / 2);
      } else if (element.verticalAlign === 'bottom') {
        vOffset = Math.max(padding, cellHeight - padding - (lines.length * lineHeight) / S);
      }
      lines.forEach((line, index) => {
        if (!line) return;
        const lineWidth = font.widthOfTextAtSize(line, size) / S;
        let xOffset = col * cellWidth + padding;
        if (element.align === 'center') xOffset = col * cellWidth + (cellWidth - lineWidth) / 2;
        else if (element.align === 'right') xOffset = col * cellWidth + cellWidth - padding - lineWidth;
        const baseline = row * cellHeight + vOffset + (index * lineHeight + size * 0.8) / S;
        const anchor = localToPdf(element, xOffset, baseline);
        page.drawText(line, {
          x: anchor.x,
          y: anchor.y,
          size,
          font,
          color: pdfColor(element.color) ?? rgb(0, 0, 0),
          opacity: element.opacity,
          rotate: degrees(-element.rotation),
        });
      });
    }
  }

  for (let row = 0; row <= rows; row += 1) {
    drawLineLocal(
      page,
      element,
      0,
      row * cellHeight,
      element.width,
      row * cellHeight,
      element.borderColor,
      borderWidth,
      element.opacity,
    );
  }
  for (let col = 0; col <= cols; col += 1) {
    drawLineLocal(
      page,
      element,
      col * cellWidth,
      0,
      col * cellWidth,
      element.height,
      element.borderColor,
      borderWidth,
      element.opacity,
    );
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Không tải được ảnh để xuất PDF'));
    image.src = src;
  });
}

async function renderImageFrame(element: ImageElement): Promise<Uint8Array> {
  const image = await loadImageElement(element.src);
  const targetDpi = 240;
  const widthPx = Math.max(80, Math.min(2200, Math.round((element.width / 25.4) * targetDpi)));
  const heightPx = Math.max(80, Math.min(2200, Math.round((element.height / 25.4) * targetDpi)));
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Không thể tạo ảnh cho PDF');
  context.clearRect(0, 0, widthPx, heightPx);

  const radiusPx = (element.borderRadius / element.width) * widthPx;
  if (radiusPx > 0.5) {
    context.save();
    context.beginPath();
    const r = Math.min(radiusPx, widthPx / 2, heightPx / 2);
    context.moveTo(r, 0);
    context.lineTo(widthPx - r, 0);
    context.quadraticCurveTo(widthPx, 0, widthPx, r);
    context.lineTo(widthPx, heightPx - r);
    context.quadraticCurveTo(widthPx, heightPx, widthPx - r, heightPx);
    context.lineTo(r, heightPx);
    context.quadraticCurveTo(0, heightPx, 0, heightPx - r);
    context.lineTo(0, r);
    context.quadraticCurveTo(0, 0, r, 0);
    context.closePath();
    context.clip();
  }

  if (element.fit === 'cover') {
    const scale = Math.max(widthPx / image.width, heightPx / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    context.drawImage(
      image,
      (widthPx - drawWidth) / 2,
      (heightPx - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
  } else {
    const scale = Math.min(widthPx / image.width, heightPx / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    context.drawImage(
      image,
      (widthPx - drawWidth) / 2,
      (heightPx - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
  }
  context.restore();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Không thể mã hóa ảnh cho PDF');
  return new Uint8Array(await blob.arrayBuffer());
}

async function drawImageElement(page: PDFPage, element: ImageElement, ctx: PdfContext) {
  if (!element.src) {
    const topLeft = localToPdf(element, 0, 0);
    page.drawSvgPath(roundedRectPath(element.width * S, element.height * S, element.borderRadius * S), {
      x: topLeft.x,
      y: topLeft.y,
      scale: 1,
      rotate: degrees(-element.rotation),
      color: rgb(0.98, 0.98, 0.99),
      opacity: element.opacity,
      borderColor: pdfColor(element.stroke),
      borderWidth: Math.max(0.5, element.strokeWidth),
      borderDashArray: pdfDash(strokeDash(element.borderStyle)),
      borderOpacity: element.opacity,
    });
    return;
  }
  const anchor = localToPdf(element, 0, element.height);
  const bytes = await renderImageFrame(element);
  const image = await ctx.pdf.embedPng(bytes);
  page.drawImage(image, {
    x: anchor.x,
    y: anchor.y,
    width: element.width * S,
    height: element.height * S,
    rotate: degrees(-element.rotation),
    opacity: element.opacity,
  });

  if (element.strokeWidth > 0) {
    const topLeft = localToPdf(element, 0, 0);
    page.drawSvgPath(roundedRectPath(element.width * S, element.height * S, element.borderRadius * S), {
      x: topLeft.x,
      y: topLeft.y,
      scale: 1,
      rotate: degrees(-element.rotation),
      borderColor: pdfColor(element.stroke),
      borderWidth: element.strokeWidth,
      borderDashArray: pdfDash(strokeDash(element.borderStyle)),
      borderOpacity: element.opacity,
    });
  }
}

async function drawElement(page: PDFPage, element: ExamElement, ctx: PdfContext) {
  switch (element.type) {
    case 'text':
      drawTextElement(page, element, ctx);
      break;
    case 'shape':
      drawShapeElement(page, element);
      break;
    case 'pattern':
      drawPatternElement(page, element);
      break;
    case 'table':
      drawTableElement(page, element, ctx);
      break;
    case 'image':
      await drawImageElement(page, element, ctx);
      break;
  }
}

export async function exportDocumentPdf(doc: ExamDocument): Promise<Uint8Array> {
  if (!doc.pages.length) throw new Error('Đề kiểm tra chưa có trang nào.');
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(doc.title);
  pdf.setAuthor('Đề Thi Studio');
  pdf.setCreator('Đề Thi Studio');
  pdf.setProducer('Đề Thi Studio · pdf-lib');
  pdf.setCreationDate(new Date());

  const fonts = await embedFonts(doc, pdf);
  const ctx: PdfContext = { pdf, fonts, images: new Map() };

  for (const pageModel of doc.pages) {
    const page = pdf.addPage([PAGE_W_PT, PAGE_H_PT]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: PAGE_W_PT,
      height: PAGE_H_PT,
      color: rgb(1, 1, 1),
    });
    const elements = doc.elements.filter((element) => element.pageId === pageModel.id);
    for (const element of elements) {
      // Elements keep their document order, which is also the visual z-order.
      await drawElement(page, element, ctx);
    }
  }

  const bytes = await pdf.save();
  const verification = await PDFDocument.load(bytes);
  const pages = verification.getPages();
  if (pages.length !== doc.pages.length) {
    throw new Error('Số trang PDF không khớp với tài liệu.');
  }
  pages.forEach((page) => {
    const { width, height } = page.getSize();
    if (Math.abs(width - PAGE_W_PT) > 1 || Math.abs(height - PAGE_H_PT) > 1) {
      throw new Error('Kích thước trang PDF không phải A4.');
    }
  });
  return bytes;
}


