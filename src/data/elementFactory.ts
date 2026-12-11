import type {
  FontFamily,
  ImageElement,
  PatternElement,
  ShapeElement,
  TableElement,
  TextElement,
  TextStyle,
} from '../types';
import { uid } from '../utils';

export const baseTextStyle: TextStyle = {
  fontFamily: 'Be Vietnam Pro',
  fontSize: 11,
  bold: false,
  italic: false,
  underline: false,
  color: '#1f2937',
  align: 'left',
  verticalAlign: 'top',
  lineHeight: 1.45,
  letterSpacing: 0,
  padding: 0,
  margin: 0,
};

export function elementBase(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
) {
  return {
    id: uid(),
    pageId,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    name,
  };
}

export function makeText(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  content: string,
  name: string,
  style: Partial<TextStyle> = {},
): TextElement {
  return {
    ...elementBase(pageId, x, y, width, height, name),
    type: 'text',
    content,
    style: { ...baseTextStyle, ...style },
  };
}

export function makePattern(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  kind: PatternElement['pattern'],
  name: string,
  overrides: Partial<PatternElement> = {},
): PatternElement {
  return {
    ...elementBase(pageId, x, y, width, height, name),
    type: 'pattern',
    pattern: kind,
    color: '#64748b',
    strokeWidth: 0.7,
    gap: 8,
    background: 'transparent',
    ...overrides,
  };
}

export function makeShape(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  kind: ShapeElement['shape'],
  name: string,
  overrides: Partial<ShapeElement> = {},
): ShapeElement {
  return {
    ...elementBase(pageId, x, y, width, height, name),
    type: 'shape',
    shape: kind,
    fill: 'transparent',
    stroke: '#64748b',
    strokeWidth: 1,
    borderStyle: 'solid',
    borderRadius: 0,
    ...overrides,
  };
}

export function makeTable(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  rows: number,
  cols: number,
  cells: string[][],
  name: string,
  overrides: Partial<TableElement> = {},
): TableElement {
  return {
    ...elementBase(pageId, x, y, width, height, name),
    type: 'table',
    rows,
    cols,
    cells,
    header: false,
    fontFamily: 'Be Vietnam Pro',
    fontSize: 10,
    bold: false,
    color: '#1f2937',
    borderColor: '#64748b',
    strokeWidth: 0.8,
    headerFill: '#f1f5f9',
    cellPadding: 1.5,
    align: 'left',
    verticalAlign: 'middle',
    ...overrides,
  };
}

export function makeEmptyImage(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
  overrides: Partial<ImageElement> = {},
): ImageElement {
  return {
    ...elementBase(pageId, x, y, width, height, name),
    type: 'image',
    src: '',
    fit: 'cover',
    stroke: '#64748b',
    strokeWidth: 0.8,
    borderStyle: 'solid',
    borderRadius: 0,
    ...overrides,
  };
}

export function makeWordBox(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  content: string,
  name: string,
  options: { fill?: string; stroke?: string; fontSize?: number } = {},
): [ShapeElement, TextElement] {
  const box = makeShape(pageId, x, y, width, height, 'rect', `${name} – khung`, {
    fill: options.fill ?? '#eaf6fc',
    stroke: options.stroke ?? '#5aa7c4',
    strokeWidth: 0.9,
    borderRadius: 2.4,
  });
  const label = makeText(pageId, x, y, width, height, content, name, {
    fontSize: options.fontSize ?? 10.5,
    align: 'center',
    verticalAlign: 'middle',
    color: '#0f172a',
  });
  return [box, label];
}

export function makeFontFamily(value: string): FontFamily {
  if (value === 'Noto Sans' || value === 'Noto Serif') return value;
  return 'Be Vietnam Pro';
}
