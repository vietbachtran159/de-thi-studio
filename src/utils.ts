import type {
  BorderStyle,
  ExamElement,
  FontFamily,
  TextStyle,
  Viewport,
} from './types';
import { PAGE_HEIGHT_MM, PAGE_WIDTH_MM, PT_TO_MM } from './types';

export function uid(prefix = 'el'): string {
  const value =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${value}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function isMac(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
}

export function modKey(): string {
  return isMac() ? '⌘' : 'Ctrl';
}

export function konvaFontStyle(style: Pick<TextStyle, 'bold' | 'italic'>): string {
  if (style.bold && style.italic) return 'bold italic';
  if (style.bold) return 'bold';
  if (style.italic) return 'italic';
  return 'normal';
}

export function elementInset(style: TextStyle): number {
  return Math.max(0, style.padding + style.margin);
}

export function strokeDash(borderStyle: BorderStyle): number[] | undefined {
  if (borderStyle === 'dashed') return [4, 3];
  if (borderStyle === 'dotted') return [1, 2];
  return undefined;
}

export function ptToMm(value: number): number {
  return value * PT_TO_MM;
}

export function hasOverflow(el: ExamElement): boolean {
  return (
    el.x < -0.01 ||
    el.y < -0.01 ||
    el.x + el.width > PAGE_WIDTH_MM + 0.01 ||
    el.y + el.height > PAGE_HEIGHT_MM + 0.01
  );
}

export function overflowAmount(el: ExamElement): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  return {
    left: Math.max(0, -el.x),
    top: Math.max(0, -el.y),
    right: Math.max(0, el.x + el.width - PAGE_WIDTH_MM),
    bottom: Math.max(0, el.y + el.height - PAGE_HEIGHT_MM),
  };
}

export function overlaps(a: Viewport, b: Viewport): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

export function elementBounds(el: ExamElement): Viewport {
  return { x: el.x, y: el.y, width: el.width, height: el.height };
}

export function unionBounds(elements: ExamElement[]): Viewport | null {
  if (!elements.length) return null;
  const minX = Math.min(...elements.map((el) => el.x));
  const minY = Math.min(...elements.map((el) => el.y));
  const maxX = Math.max(...elements.map((el) => el.x + el.width));
  const maxY = Math.max(...elements.map((el) => el.y + el.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function getElementTypeLabel(el: ExamElement): string {
  switch (el.type) {
    case 'text':
      return 'Văn bản';
    case 'shape':
      return el.shape === 'ellipse' ? 'Hình tròn' : el.shape === 'triangle' ? 'Hình tam giác' : el.shape === 'line' ? 'Đường kẻ' : 'Hình khối';
    case 'pattern':
      return 'Dòng kẻ';
    case 'image':
      return 'Hình ảnh';
    case 'table':
      return 'Bảng';
  }
}

export const FONT_STACKS: Record<FontFamily, string> = {
  'Be Vietnam Pro': 'Be Vietnam Pro, sans-serif',
  'Noto Sans': 'Noto Sans, sans-serif',
  'Noto Serif': 'Noto Serif, serif',
};

export const PDF_FONT_FILES: Record<FontFamily, Record<string, string>> = {
  'Be Vietnam Pro': {
    regular: '/fonts/BeVietnamPro-Regular.ttf',
    bold: '/fonts/BeVietnamPro-Bold.ttf',
    italic: '/fonts/BeVietnamPro-Italic.ttf',
    boldItalic: '/fonts/BeVietnamPro-BoldItalic.ttf',
  },
  'Noto Sans': {
    regular: '/fonts/NotoSans-Regular.ttf',
    bold: '/fonts/NotoSans-Bold.ttf',
    italic: '/fonts/NotoSans-Italic.ttf',
    boldItalic: '/fonts/NotoSans-BoldItalic.ttf',
  },
  'Noto Serif': {
    regular: '/fonts/NotoSerif-Regular.ttf',
    bold: '/fonts/NotoSerif-Bold.ttf',
    italic: '/fonts/NotoSerif-Italic.ttf',
    boldItalic: '/fonts/NotoSerif-BoldItalic.ttf',
  },
};

export function fontVariant(bold: boolean, italic: boolean): 'regular' | 'bold' | 'italic' | 'boldItalic' {
  if (bold && italic) return 'boldItalic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'regular';
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function safeFilename(value: string): string {
  return (
    value
      .normalize('NFC')
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'de-thi'
  );
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function normalizeImageFile(file: File): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file);
  if (file.type === 'image/png' || file.type === 'image/jpeg') {
    return shrinkImage(dataUrl, 1800);
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Không thể xử lý ảnh'));
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => reject(new Error('Tệp ảnh không hợp lệ'));
    image.src = dataUrl;
  });
}

async function shrinkImage(dataUrl: string, maxSize: number): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      if (Math.max(image.width, image.height) <= maxSize) {
        resolve(dataUrl);
        return;
      }
      const scale = maxSize / Math.max(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL(dataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg', 0.92));
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}
