import type { ExamElement, FontFamily, PresetCategory } from '../types';
import { uid } from '../utils';
import {
  makeEmptyImage,
  makePattern as pattern,
  makeShape as shape,
  makeTable as table,
  makeText as text,
} from './elementFactory';
import {
  connectBlock,
  fillFourBlock,
  fillTwoBlock,
  handwritingGrid,
  headerBlock,
  matchImagesBlock,
  readFrameBlock,
  scoreTableBlock,
  wordOrderBlock,
} from './viBlocks';

export type PresetIcon =
  | 'heading'
  | 'text'
  | 'paragraph'
  | 'blank'
  | 'dots'
  | 'hash'
  | 'plus'
  | 'minus'
  | 'times'
  | 'divide'
  | 'compare'
  | 'column'
  | 'story'
  | 'numbers'
  | 'shapes'
  | 'book'
  | 'question'
  | 'spell'
  | 'handwriting'
  | 'fill'
  | 'link'
  | 'sentence'
  | 'square'
  | 'circle'
  | 'rect'
  | 'image'
  | 'upload'
  | 'ruled'
  | 'grid'
  | 'fourline'
  | 'dashmid'
  | 'blankArea'
  | 'table'
  | 'answerTable'
  | 'mathTable'
  | 'matchTable';

export interface Preset {
  id: string;
  label: string;
  hint: string;
  category: PresetCategory;
  icon: PresetIcon;
  width: number;
  height: number;
  special?: 'upload';
  build: (pageId: string, x: number, y: number, groupId?: string) => ExamElement[];
}

export const CATEGORY_LABELS: Record<PresetCategory, { title: string; subtitle: string }> = {
  blocks: { title: 'Khối mẫu đề', subtitle: 'Bố cục dựng sẵn – chỉ thay chữ' },
  text: { title: 'Văn bản', subtitle: 'Tiêu đề, câu hỏi, đoạn văn' },
  math: { title: 'Toán học', subtitle: 'Phép tính và bài toán' },
  vietnamese: { title: 'Tiếng Việt', subtitle: 'Đọc hiểu, chính tả, tập viết' },
  image: { title: 'Hình ảnh', subtitle: 'Khung ảnh và tệp từ máy tính' },
  lines: { title: 'Dòng kẻ', subtitle: 'Ô ly, dòng kẻ và vùng viết' },
  table: { title: 'Bảng', subtitle: 'Bảng tính và bảng điền đáp án' },
};

function blankTable(rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
}

function numberTable(rows: number, cols: number, start = 1): string[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => String(start + row * cols + col)),
  );
}

function grouped(elements: ExamElement[], groupId?: string): ExamElement[] {
  if (!groupId || elements.length < 2) return elements;
  return elements.map((el) => ({ ...el, groupId }));
}

function cleanPosition(value: number): number {
  return Math.round(value * 10) / 10;
}

export const PRESETS: Preset[] = [
  // ---------------------------- Khối mẫu đề ----------------------------
  {
    id: 'block-header',
    label: 'Đầu đề & thông tin',
    hint: 'Trường, họ tên, ngày thi, tên đề',
    category: 'blocks',
    icon: 'heading',
    width: 180,
    height: 34,
    build: (pageId, x, y, groupId) => grouped(headerBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-scoreboard',
    label: 'Bảng điểm – nhận xét',
    hint: 'Điểm đọc, viết, chung và lời phê',
    category: 'blocks',
    icon: 'table',
    width: 180,
    height: 22,
    build: (pageId, x, y, groupId) => grouped(scoreTableBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-match-images',
    label: 'Nối từ với hình',
    hint: '4 khung ảnh + 4 ô từ để nối',
    category: 'blocks',
    icon: 'link',
    width: 180,
    height: 60,
    build: (pageId, x, y, groupId) => grouped(matchImagesBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-fill-four',
    label: 'Điền từ dưới 4 hình',
    hint: '4 khung ảnh + 4 ô điền ng/ngh',
    category: 'blocks',
    icon: 'fill',
    width: 180,
    height: 44,
    build: (pageId, x, y, groupId) => grouped(fillFourBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-fill-two',
    label: 'Điền câu dưới 2 hình',
    hint: '2 khung ảnh + 2 câu chỗ chấm',
    category: 'blocks',
    icon: 'fill',
    width: 180,
    height: 44,
    build: (pageId, x, y, groupId) => grouped(fillTwoBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-read-frame',
    label: 'Khung bài đọc',
    hint: 'Khung nét đứt + tên bài + đoạn văn',
    category: 'blocks',
    icon: 'book',
    width: 180,
    height: 44,
    build: (pageId, x, y, groupId) => grouped(readFrameBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-connect',
    label: 'Nối câu hai cột',
    hint: '4 ô từ để nối trái – phải',
    category: 'blocks',
    icon: 'link',
    width: 180,
    height: 32,
    build: (pageId, x, y, groupId) => grouped(connectBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-word-order',
    label: 'Sắp xếp từ thành câu',
    hint: 'Các từ cho sẵn + ô ly viết',
    category: 'blocks',
    icon: 'sentence',
    width: 180,
    height: 38,
    build: (pageId, x, y, groupId) => grouped(wordOrderBlock(pageId, x, y), groupId),
  },
  {
    id: 'block-handwriting',
    label: 'Ô ly viết chữ',
    hint: 'Lưới ô ly 5 mm để luyện viết',
    category: 'blocks',
    icon: 'grid',
    width: 180,
    height: 25,
    build: (pageId, x, y, groupId) => grouped([handwritingGrid(pageId, x, y)], groupId),
  },

  // ---------------------------- Văn bản ----------------------------
  {
    id: 'text-title',
    label: 'Tiêu đề đề kiểm tra',
    hint: 'Tiêu đề lớn, căn giữa',
    category: 'text',
    icon: 'heading',
    width: 180,
    height: 14,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 180, 14, 'ĐỀ KIỂM TRA GIỮA HỌC KỲ I', 'Tiêu đề đề kiểm tra', {
            fontSize: 17,
            bold: true,
            align: 'center',
            verticalAlign: 'middle',
            color: '#111827',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'text-question',
    label: 'Nội dung câu hỏi',
    hint: 'Một dòng câu hỏi',
    category: 'text',
    icon: 'text',
    width: 180,
    height: 10,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 180, 10, 'Câu 1. Nội dung câu hỏi của bạn ở đây:', 'Nội dung câu hỏi', {
            fontSize: 11.5,
            bold: true,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'text-paragraph',
    label: 'Đoạn văn',
    hint: 'Đoạn văn nhiều dòng',
    category: 'text',
    icon: 'paragraph',
    width: 180,
    height: 28,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            28,
            'Nhập đoạn văn của bạn tại đây. Nhấn đúp chuột để chỉnh sửa nội dung, kéo các điểm điều khiển để thay đổi kích thước.',
            'Đoạn văn',
            { fontSize: 11 },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'text-blank',
    label: 'Chỗ trống điền đáp án',
    hint: 'Dòng chấm ngắn',
    category: 'text',
    icon: 'blank',
    width: 48,
    height: 8,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 48, 8, '.....................', 'Chỗ trống điền đáp án', {
            fontSize: 11,
            align: 'center',
            verticalAlign: 'middle',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'text-dots',
    label: 'Dòng chấm',
    hint: 'Dòng chấm viết câu trả lời',
    category: 'text',
    icon: 'dots',
    width: 180,
    height: 6,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            6,
            '……………………………………………………………………………………………',
            'Dòng chấm',
            { fontSize: 11, color: '#94a3b8', align: 'left' },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'text-question-number',
    label: 'Số thứ tự câu hỏi',
    hint: 'Nhãn Câu 1, Câu 2…',
    category: 'text',
    icon: 'hash',
    width: 26,
    height: 8,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 26, 8, 'Câu 1.', 'Số thứ tự câu hỏi', {
            fontSize: 11.5,
            bold: true,
            color: '#4338ca',
          }),
        ],
        groupId,
      ),
  },

  // ---------------------------- Toán học ----------------------------
  {
    id: 'math-add',
    label: 'Phép cộng',
    hint: 'Phép tính cộng',
    category: 'math',
    icon: 'plus',
    width: 70,
    height: 9,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 70, 9, '125 + 243 = ........', 'Phép cộng', {
            fontSize: 12,
            verticalAlign: 'middle',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-sub',
    label: 'Phép trừ',
    hint: 'Phép tính trừ',
    category: 'math',
    icon: 'minus',
    width: 70,
    height: 9,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 70, 9, '486 − 152 = ........', 'Phép trừ', {
            fontSize: 12,
            verticalAlign: 'middle',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-mul',
    label: 'Phép nhân',
    hint: 'Phép tính nhân',
    category: 'math',
    icon: 'times',
    width: 70,
    height: 9,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 70, 9, '24 × 3 = ........', 'Phép nhân', {
            fontSize: 12,
            verticalAlign: 'middle',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-div',
    label: 'Phép chia',
    hint: 'Phép tính chia',
    category: 'math',
    icon: 'divide',
    width: 70,
    height: 9,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 70, 9, '72 : 8 = ........', 'Phép chia', {
            fontSize: 12,
            verticalAlign: 'middle',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-compare',
    label: 'So sánh',
    hint: 'Điền dấu >, <, =',
    category: 'math',
    icon: 'compare',
    width: 80,
    height: 9,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 80, 9, '234 ..... 243', 'So sánh', {
            fontSize: 12,
            verticalAlign: 'middle',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-column',
    label: 'Đặt tính rồi tính',
    hint: 'Khung đặt tính 3 phép',
    category: 'math',
    icon: 'column',
    width: 180,
    height: 43,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 180, 8, 'Đặt tính rồi tính:', 'Đề bài đặt tính', {
            fontSize: 11,
            bold: true,
          }),
          table(pageId, x, y + 11, 180, 32, 2, 3, blankTable(2, 3), 'Khung đặt tính', {
            strokeWidth: 0.7,
            borderColor: '#cbd5e1',
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-word',
    label: 'Bài toán có lời văn',
    hint: 'Đề bài toán có lời văn',
    category: 'math',
    icon: 'story',
    width: 180,
    height: 30,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            30,
            'Một cửa hàng buổi sáng bán được 245 kg gạo, buổi chiều bán được ít hơn buổi sáng 68 kg gạo. Hỏi cả hai buổi cửa hàng bán được bao nhiêu ki-lô-gam gạo?',
            'Bài toán có lời văn',
            { fontSize: 11 },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'math-number-table',
    label: 'Bảng số',
    hint: 'Bảng số tự nhiên',
    category: 'math',
    icon: 'numbers',
    width: 120,
    height: 56,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(pageId, x, y, 120, 56, 4, 5, numberTable(4, 5), 'Bảng số', {
            align: 'center',
            fontSize: 11,
            strokeWidth: 0.7,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'math-geometry',
    label: 'Hình học',
    hint: 'Bộ hình cơ bản',
    category: 'math',
    icon: 'shapes',
    width: 112,
    height: 48,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          shape(pageId, x, y + 2, 28, 26, 'rect', 'Hình vuông', { stroke: '#475569' }),
          shape(pageId, x + 42, y + 2, 28, 26, 'ellipse', 'Hình tròn', { stroke: '#475569' }),
          shape(pageId, x + 84, y + 2, 28, 26, 'triangle', 'Hình tam giác', {
            stroke: '#475569',
            fill: '#f8fafc',
          }),
          text(pageId, x, y + 31, 28, 7, 'Hình vuông', 'Nhãn hình vuông', {
            fontSize: 8,
            align: 'center',
            color: '#64748b',
          }),
          text(pageId, x + 42, y + 31, 28, 7, 'Hình tròn', 'Nhãn hình tròn', {
            fontSize: 8,
            align: 'center',
            color: '#64748b',
          }),
          text(pageId, x + 84, y + 31, 28, 7, 'Hình tam giác', 'Nhãn tam giác', {
            fontSize: 8,
            align: 'center',
            color: '#64748b',
          }),
        ],
        groupId,
      ),
  },

  // ---------------------------- Tiếng Việt ----------------------------
  {
    id: 'vi-reading',
    label: 'Đoạn văn đọc hiểu',
    hint: 'Khung đoạn văn đọc hiểu',
    category: 'vietnamese',
    icon: 'book',
    width: 180,
    height: 50,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            50,
            'Buổi sớm, ông mặt trời thức dậy thật sớm. Những tia nắng đầu tiên nhảy múa trên mái nhà, trên vườn cây và cả trên cánh đồng lúa chín vàng. Cả làng quê như bừng tỉnh trong ánh nắng ấm áp.',
            'Đoạn văn đọc hiểu',
            { fontSize: 12, lineHeight: 1.6 },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'vi-reading-question',
    label: 'Câu hỏi đọc hiểu',
    hint: 'Câu hỏi + dòng trả lời',
    category: 'vietnamese',
    icon: 'question',
    width: 180,
    height: 27,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            9,
            'Câu 1. Buổi sớm, ông mặt trời thức dậy khi nào?',
            'Câu hỏi đọc hiểu',
            { fontSize: 11 },
          ),
          pattern(pageId, x + 6, y + 12, 174, 13, 'single', 'Dòng trả lời', {
            gap: 12,
            color: '#94a3b8',
            strokeWidth: 0.5,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'vi-spelling',
    label: 'Bài tập chính tả',
    hint: 'Nghe – viết chính tả',
    category: 'vietnamese',
    icon: 'spell',
    width: 180,
    height: 49,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            9,
            'Bài tập: Điền vào chỗ trống ch hay tr.',
            'Đề bài chính tả',
            { fontSize: 11, bold: true },
          ),
          text(pageId, x, y + 12, 180, 9, 'a) ...uyện kể    b) ...ăm sóc    c) ...ung thành', 'Nội dung chính tả', {
            fontSize: 11.5,
          }),
          pattern(pageId, x, y + 24, 180, 24, 'ruled', 'Dòng viết chính tả', {
            gap: 8,
            color: '#cbd5e1',
            strokeWidth: 0.5,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'vi-handwriting',
    label: 'Tập viết',
    hint: 'Dòng tập viết 4 ô ly',
    category: 'vietnamese',
    icon: 'handwriting',
    width: 180,
    height: 61,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 180, 8, 'Luyện viết: Em yêu trường em', 'Mẫu tập viết', {
            fontSize: 11.5,
            bold: true,
          }),
          pattern(pageId, x, y + 11, 180, 48, 'fourline', 'Dòng tập viết 4 ô ly', {
            color: '#94a3b8',
            strokeWidth: 0.55,
            gap: 12,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'vi-fill',
    label: 'Điền từ',
    hint: 'Câu có chỗ trống',
    category: 'vietnamese',
    icon: 'fill',
    width: 180,
    height: 12,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(
            pageId,
            x,
            y,
            180,
            12,
            'Chú mèo .................... bắt chuột rất giỏi.',
            'Điền từ',
            { fontSize: 11.5 },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'vi-connect',
    label: 'Nối từ',
    hint: 'Bảng nối từ với đường trống',
    category: 'vietnamese',
    icon: 'link',
    width: 170,
    height: 48,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(
            pageId,
            x,
            y,
            170,
            48,
            4,
            3,
            [
              ['Mèo', '', 'Con vật nuôi'],
              ['Cá', '', 'Sống dưới nước'],
              ['Chim', '', 'Bay trên trời'],
              ['', '', ''],
            ],
            'Bảng nối từ',
            { fontSize: 10.5 },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'vi-sentence',
    label: 'Đặt câu',
    hint: 'Đề bài + dòng viết',
    category: 'vietnamese',
    icon: 'sentence',
    width: 180,
    height: 41,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          text(pageId, x, y, 180, 8, 'Đặt một câu có hình ảnh so sánh.', 'Đề bài đặt câu', {
            fontSize: 11,
            bold: true,
          }),
          pattern(pageId, x, y + 12, 180, 28, 'ruled', 'Dòng viết câu', {
            gap: 8,
            color: '#cbd5e1',
            strokeWidth: 0.5,
          }),
        ],
        groupId,
      ),
  },

  // ---------------------------- Hình ảnh ----------------------------
  {
    id: 'image-square',
    label: 'Khung vuông',
    hint: 'Khung ảnh vuông – nhấp đúp để chọn ảnh',
    category: 'image',
    icon: 'square',
    width: 42,
    height: 42,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          makeEmptyImage(pageId, x, y, 42, 42, 'Khung ảnh vuông', {
            stroke: '#64748b',
            borderRadius: 1,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'image-circle',
    label: 'Khung tròn',
    hint: 'Khung ảnh tròn – nhấp đúp để chọn ảnh',
    category: 'image',
    icon: 'circle',
    width: 42,
    height: 42,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          makeEmptyImage(pageId, x, y, 42, 42, 'Khung ảnh tròn', {
            stroke: '#64748b',
            borderRadius: 21,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'image-rect',
    label: 'Khung chữ nhật',
    hint: 'Khung ảnh chữ nhật – nhấp đúp để chọn ảnh',
    category: 'image',
    icon: 'rect',
    width: 64,
    height: 42,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          makeEmptyImage(pageId, x, y, 64, 42, 'Khung ảnh chữ nhật', {
            stroke: '#64748b',
            borderRadius: 1,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'image-free',
    label: 'Khung ảnh tự do',
    hint: 'Kéo tự do, nhấp đúp để đưa ảnh vào khung',
    category: 'image',
    icon: 'image',
    width: 78,
    height: 58,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          makeEmptyImage(pageId, x, y, 78, 58, 'Khung ảnh tự do', {
            stroke: '#94a3b8',
            borderStyle: 'dashed',
            borderRadius: 2,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'image-upload',
    label: 'Tải ảnh từ máy tính',
    hint: 'PNG, JPG, WEBP',
    category: 'image',
    icon: 'upload',
    width: 80,
    height: 60,
    special: 'upload',
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          makeEmptyImage(pageId, x, y, 80, 60, 'Hình ảnh', {
            stroke: '#cbd5e1',
            strokeWidth: 0.5,
            borderRadius: 2,
          }),
        ],
        groupId,
      ),
  },

  // ---------------------------- Dòng kẻ ----------------------------
  {
    id: 'line-ruled',
    label: 'Dòng kẻ ngang',
    hint: 'Các dòng kẻ đều nhau',
    category: 'lines',
    icon: 'ruled',
    width: 180,
    height: 32,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          pattern(pageId, x, y, 180, 32, 'ruled', 'Dòng kẻ ngang', {
            gap: 8,
            color: '#64748b',
            strokeWidth: 0.6,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'line-grid',
    label: 'Dòng kẻ ô vuông',
    hint: 'Lưới ô vuông 5 mm',
    category: 'lines',
    icon: 'grid',
    width: 80,
    height: 50,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          pattern(pageId, x, y, 80, 50, 'grid', 'Dòng kẻ ô vuông', {
            gap: 5,
            color: '#94a3b8',
            strokeWidth: 0.45,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'line-fourline',
    label: 'Dòng tập viết 4 ô ly',
    hint: 'Nhóm 4 dòng tập viết',
    category: 'lines',
    icon: 'fourline',
    width: 180,
    height: 48,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          pattern(pageId, x, y, 180, 48, 'fourline', 'Dòng tập viết 4 ô ly', {
            color: '#94a3b8',
            strokeWidth: 0.55,
            gap: 12,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'line-dashedmid',
    label: 'Dòng kẻ có đường giữa nét đứt',
    hint: 'Dòng kẻ + nét đứt giữa',
    category: 'lines',
    icon: 'dashmid',
    width: 180,
    height: 30,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          pattern(pageId, x, y, 180, 30, 'dashedmid', 'Dòng kẻ nét đứt', {
            gap: 10,
            color: '#94a3b8',
            strokeWidth: 0.55,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'line-blank',
    label: 'Vùng viết tự do',
    hint: 'Khung viết không dòng kẻ',
    category: 'lines',
    icon: 'blankArea',
    width: 100,
    height: 45,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          pattern(pageId, x, y, 100, 45, 'blank', 'Vùng viết tự do', {
            color: '#cbd5e1',
            strokeWidth: 0.5,
            background: 'transparent',
          }),
        ],
        groupId,
      ),
  },

  // ---------------------------- Bảng ----------------------------
  {
    id: 'table-basic',
    label: 'Bảng cơ bản',
    hint: 'Bảng 4 hàng, 3 cột',
    category: 'table',
    icon: 'table',
    width: 150,
    height: 55,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(pageId, x, y, 150, 55, 4, 3, blankTable(4, 3), 'Bảng cơ bản', {
            header: true,
            strokeWidth: 0.8,
          }),
        ],
        groupId,
      ),
  },
  {
    id: 'table-answer',
    label: 'Bảng điền đáp án',
    hint: 'Lưới đáp án có số thứ tự',
    category: 'table',
    icon: 'answerTable',
    width: 150,
    height: 38,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(
            pageId,
            x,
            y,
            150,
            38,
            2,
            6,
            [
              ['Câu', '1', '2', '3', '4', '5'],
              ['Đáp án', '', '', '', '', ''],
            ],
            'Bảng điền đáp án',
            {
              align: 'center',
              fontSize: 10,
              header: true,
              strokeWidth: 0.8,
            },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'table-math',
    label: 'Bảng phép tính',
    hint: 'Phép tính + ô trả lời',
    category: 'table',
    icon: 'mathTable',
    width: 150,
    height: 40,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(
            pageId,
            x,
            y,
            150,
            40,
            2,
            3,
            [
              ['125 + 243', '486 − 152', '24 × 3'],
              ['', '', ''],
            ],
            'Bảng phép tính',
            {
              fontSize: 11,
              align: 'center',
              strokeWidth: 0.8,
            },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'table-matching',
    label: 'Bảng nối',
    hint: 'Bảng nối từ hai cột',
    category: 'table',
    icon: 'matchTable',
    width: 160,
    height: 48,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(
            pageId,
            x,
            y,
            160,
            48,
            4,
            3,
            [
              ['1. Con mèo', '', 'a. Hót líu lo'],
              ['2. Con chim', '', 'b. Bơi dưới ao'],
              ['3. Con cá', '', 'c. Bắt chuột'],
              ['', '', ''],
            ],
            'Bảng nối',
            { fontSize: 10.5, strokeWidth: 0.7 },
          ),
        ],
        groupId,
      ),
  },
  {
    id: 'table-blank',
    label: 'Bảng trống',
    hint: 'Bảng 5 hàng, 5 cột',
    category: 'table',
    icon: 'table',
    width: 150,
    height: 70,
    build: (pageId, x, y, groupId) =>
      grouped(
        [
          table(pageId, x, y, 150, 70, 5, 5, blankTable(5, 5), 'Bảng trống', {
            strokeWidth: 0.7,
          }),
        ],
        groupId,
      ),
  },
];

export const PRESET_MAP = new Map(PRESETS.map((preset) => [preset.id, preset]));

export function instantiatePreset(
  presetId: string,
  pageId: string,
  x: number,
  y: number,
): ExamElement[] {
  const preset = PRESET_MAP.get(presetId);
  if (!preset) return [];
  const groupId = preset.id === 'text-blank' ? undefined : uid('grp');
  const elements = preset.build(pageId, cleanPosition(x), cleanPosition(y), groupId);
  return elements;
}

export function makeFontFamily(value: string): FontFamily {
  if (value === 'Noto Sans' || value === 'Noto Serif') return value;
  return 'Be Vietnam Pro';
}
