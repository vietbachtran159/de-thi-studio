export const PAGE_WIDTH_MM = 210;
export const PAGE_HEIGHT_MM = 297;
export const PAGE_GAP_MM = 26;
export const STAGE_MARGIN_MM = 18;
export const MM_TO_PT = 72 / 25.4;
export const PT_TO_MM = 25.4 / 72;
export const PX_PER_MM = 96 / 25.4;

export type FontFamily = 'Be Vietnam Pro' | 'Noto Sans' | 'Noto Serif';
export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type BorderStyle = 'solid' | 'dashed' | 'dotted';
export type ElementType = 'text' | 'shape' | 'image' | 'pattern' | 'table';

export interface Page {
  id: string;
  title: string;
}

export interface BaseElement {
  id: string;
  type: ElementType;
  pageId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  groupId?: string;
}

export interface TextStyle {
  fontFamily: FontFamily;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
  align: TextAlign;
  verticalAlign: VerticalAlign;
  lineHeight: number;
  letterSpacing: number;
  padding: number;
  margin: number;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  style: TextStyle;
}

export type ShapeKind = 'rect' | 'ellipse' | 'triangle' | 'line';

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  borderStyle: BorderStyle;
  borderRadius: number;
  placeholder?: 'photo' | 'none';
}

export type PatternKind = 'ruled' | 'grid' | 'fourline' | 'dashedmid' | 'blank' | 'single';

export interface PatternElement extends BaseElement {
  type: 'pattern';
  pattern: PatternKind;
  color: string;
  strokeWidth: number;
  gap: number;
  background: string;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  fit: 'contain' | 'cover';
  stroke: string;
  strokeWidth: number;
  borderStyle: BorderStyle;
  borderRadius: number;
}

export interface TableElement extends BaseElement {
  type: 'table';
  rows: number;
  cols: number;
  cells: string[][];
  header: boolean;
  fontFamily: FontFamily;
  fontSize: number;
  bold: boolean;
  color: string;
  borderColor: string;
  strokeWidth: number;
  headerFill: string;
  cellPadding: number;
  align: TextAlign;
  verticalAlign: VerticalAlign;
}

export type ExamElement =
  | TextElement
  | ShapeElement
  | PatternElement
  | ImageElement
  | TableElement;

export interface ExamDocument {
  version: 1;
  title: string;
  pages: Page[];
  elements: ExamElement[];
}

export interface UIState {
  activePageId: string;
  selectedIds: string[];
  zoom: number;
  showGrid: boolean;
  snapGrid: boolean;
  smartGuides: boolean;
  sidebarTab: 'library' | 'pages';
}

export interface Viewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SmartGuide {
  pageId: string;
  x?: number;
  y?: number;
}

export type PresetCategory = 'blocks' | 'text' | 'math' | 'vietnamese' | 'image' | 'lines' | 'table';
