import type {
  ExamDocument,
  ExamElement,
  PatternElement,
  ShapeElement,
  TableElement,
  TextElement,
  TextStyle,
} from '../types';
import { uid } from '../utils';

const page1 = 'page_1';
const page2 = 'page_2';

const style: TextStyle = {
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

function base(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
): Omit<TextElement, 'type' | 'content' | 'style'> {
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

function text(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  content: string,
  name: string,
  overrides: Partial<TextStyle> = {},
): TextElement {
  return {
    ...base(pageId, x, y, width, height, name),
    type: 'text',
    content,
    style: { ...style, ...overrides },
  };
}

function rule(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
  overrides: Partial<PatternElement> = {},
): PatternElement {
  return {
    ...base(pageId, x, y, width, height, name),
    type: 'pattern',
    pattern: 'single',
    color: '#94a3b8',
    strokeWidth: 0.55,
    gap: 8,
    background: 'transparent',
    ...overrides,
  };
}

function lines(
  pageId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
  overrides: Partial<PatternElement> = {},
): PatternElement {
  return {
    ...base(pageId, x, y, width, height, name),
    type: 'pattern',
    pattern: 'ruled',
    color: '#cbd5e1',
    strokeWidth: 0.5,
    gap: 9,
    background: 'transparent',
    ...overrides,
  };
}

function shape(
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
    ...base(pageId, x, y, width, height, name),
    type: 'shape',
    shape: kind,
    fill: '#f8fafc',
    stroke: '#475569',
    strokeWidth: 1,
    borderStyle: 'solid',
    borderRadius: 0,
    ...overrides,
  };
}

function table(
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
    ...base(pageId, x, y, width, height, name),
    type: 'table',
    rows,
    cols,
    cells,
    header: false,
    fontFamily: 'Be Vietnam Pro',
    fontSize: 10.5,
    bold: false,
    color: '#1f2937',
    borderColor: '#475569',
    strokeWidth: 0.8,
    headerFill: '#f1f5f9',
    cellPadding: 1.8,
    align: 'center',
    verticalAlign: 'middle',
    ...overrides,
  };
}

export function createSampleDocument(): ExamDocument {
  const elements: ExamElement[] = [
    text(page1, 15, 14, 105, 7, 'TRƯỜNG TIỂU HỌC HÒA BÌNH', 'Tên trường', {
      fontSize: 8.5,
      bold: true,
      color: '#334155',
    }),
    text(page1, 15, 21, 105, 6, 'TỔ KHỐI 3', 'Tổ chuyên môn', {
      fontSize: 8,
      color: '#64748b',
    }),
    text(page1, 120, 14, 75, 7, 'ĐỀ CHÍNH THỨC', 'Nhãn đề chính thức', {
      fontSize: 8.5,
      bold: true,
      align: 'right',
      color: '#b91c1c',
    }),
    rule(page1, 15, 28, 180, 4, 'Đường kẻ đầu đề', {
      color: '#334155',
      strokeWidth: 0.9,
    }),
    text(page1, 15, 37, 180, 12, 'ĐỀ KIỂM TRA GIỮA HỌC KỲ I', 'Tiêu đề đề kiểm tra', {
      fontSize: 18,
      bold: true,
      align: 'center',
      verticalAlign: 'middle',
      color: '#0f172a',
    }),
    text(page1, 15, 50, 180, 8, 'Môn: Toán – Lớp 3', 'Môn học', {
      fontSize: 12.5,
      bold: true,
      align: 'center',
    }),
    text(page1, 15, 59, 180, 7, 'Thời gian làm bài: 40 phút', 'Thời gian', {
      fontSize: 10,
      align: 'center',
      color: '#475569',
    }),
    text(page1, 15, 72, 124, 8, 'Họ và tên: ......................................... Lớp: 3A', 'Thông tin học sinh', {
      fontSize: 10.5,
    }),
    text(page1, 145, 72, 50, 8, 'Điểm: .................', 'Điểm', {
      fontSize: 10.5,
      align: 'right',
    }),
    rule(page1, 15, 83, 180, 3, 'Đường kẻ thông tin', {
      color: '#cbd5e1',
      strokeWidth: 0.6,
    }),
    text(page1, 15, 91, 180, 9, 'Câu 1. Khoanh vào chữ cái đặt trước kết quả đúng:', 'Câu 1', {
      fontSize: 11.5,
      bold: true,
    }),
    text(page1, 22, 102, 165, 8, 'a) 6 × 7 = ........          b) 36 : 4 = ........', 'Câu 1a', {
      fontSize: 11.5,
    }),
    text(page1, 22, 111, 165, 8, 'c) 8 × 9 = ........          d) 54 : 6 = ........', 'Câu 1b', {
      fontSize: 11.5,
    }),
    text(page1, 15, 123, 180, 9, 'Câu 2. Đặt tính rồi tính:', 'Câu 2', {
      fontSize: 11.5,
      bold: true,
    }),
    table(page1, 25, 134, 160, 31, 1, 3, [['', '', '']], 'Khung đặt tính', {
      borderColor: '#64748b',
      strokeWidth: 0.75,
    }),
    text(
      page1,
      15,
      172,
      180,
      25,
      'Câu 3. Một cửa hàng buổi sáng bán được 245 kg gạo, buổi chiều bán được ít hơn buổi sáng 68 kg gạo. Hỏi cả hai buổi cửa hàng bán được bao nhiêu ki-lô-gam gạo?',
      'Câu 3',
      { fontSize: 11.5, lineHeight: 1.55 },
    ),
    text(page1, 22, 199, 80, 8, 'Bài giải', 'Bài giải', {
      fontSize: 11,
      bold: true,
      italic: true,
    }),
    lines(page1, 22, 209, 168, 53, 'Dòng làm bài', {
      gap: 9,
      color: '#cbd5e1',
      strokeWidth: 0.5,
    }),
    text(page1, 15, 274, 180, 7, '------ HẾT ------', 'Chân trang 1', {
      fontSize: 10,
      align: 'center',
      color: '#64748b',
    }),

    text(page2, 15, 18, 180, 10, 'PHẦN II. TỰ LUẬN', 'Tiêu đề phần II', {
      fontSize: 13.5,
      bold: true,
      color: '#4338ca',
    }),
    text(page2, 15, 35, 180, 9, 'Câu 4. Viết tên mỗi hình sau:', 'Câu 4', {
      fontSize: 11.5,
      bold: true,
    }),
    shape(page2, 25, 50, 34, 29, 'rect', 'Hình vuông', {}),
    shape(page2, 78, 50, 34, 29, 'ellipse', 'Hình tròn', {}),
    shape(page2, 131, 50, 34, 29, 'triangle', 'Hình tam giác', { fill: '#eef2ff' }),
    text(page2, 20, 82, 44, 6, '.....................', 'Tên hình 1', {
      fontSize: 9,
      align: 'center',
      color: '#94a3b8',
    }),
    text(page2, 73, 82, 44, 6, '.....................', 'Tên hình 2', {
      fontSize: 9,
      align: 'center',
      color: '#94a3b8',
    }),
    text(page2, 126, 82, 44, 6, '.....................', 'Tên hình 3', {
      fontSize: 9,
      align: 'center',
      color: '#94a3b8',
    }),
    text(page2, 15, 103, 180, 9, 'Câu 5. Điền số thích hợp vào ô trống:', 'Câu 5', {
      fontSize: 11.5,
      bold: true,
    }),
    table(
      page2,
      35,
      116,
      140,
      52,
      4,
      3,
      [
        ['Số liền trước', 'Số đã cho', 'Số liền sau'],
        ['', '315', ''],
        ['', '420', ''],
        ['', '199', ''],
      ],
      'Bảng điền số',
      {
        header: true,
        fontSize: 10.5,
        strokeWidth: 0.8,
        borderColor: '#64748b',
      },
    ),
    text(
      page2,
      15,
      181,
      180,
      16,
      'Câu 6. Hãy vẽ thêm một hình tam giác vào khung bên dưới và tô màu em thích.',
      'Câu 6',
      { fontSize: 11.5, bold: true },
    ),
    {
      ...base(page2, 25, 201, 160, 64, 'Khung vẽ tự do'),
      type: 'pattern',
      pattern: 'blank',
      color: '#cbd5e1',
      strokeWidth: 0.6,
      gap: 8,
      background: 'transparent',
    } as PatternElement,
    text(page2, 15, 274, 180, 7, '------ HẾT ------', 'Chân trang 2', {
      fontSize: 10,
      align: 'center',
      color: '#64748b',
    }),
  ];

  return {
    version: 1,
    title: 'Đề kiểm tra giữa học kỳ I – Toán 3',
    pages: [
      { id: page1, title: 'Trang 1' },
      { id: page2, title: 'Trang 2' },
    ],
    elements,
  };
}
