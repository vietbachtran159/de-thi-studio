import type { ExamElement } from '../types';
import {
  makeEmptyImage,
  makePattern,
  makeShape,
  makeText,
  makeWordBox,
} from './elementFactory';

export function headerBlock(pageId: string, x: number, y: number): ExamElement[] {
  return [
    makeText(pageId, x + 3, y, 174, 6, 'Trường Tiểu học Trần Quốc Toản', 'Tên trường', {
      fontSize: 11.5,
      bold: true,
      color: '#111827',
    }),
    makeText(
      pageId,
      x,
      y + 7,
      180,
      6,
      'Họ và tên: ............................................................ Lớp: 1',
      'Họ tên học sinh',
      { fontSize: 10.5 },
    ),
    makeText(pageId, x + 105, y + 13.5, 75, 5.5, 'Ngày 7 tháng 1 năm 2026', 'Ngày kiểm tra', {
      fontSize: 9.5,
      italic: true,
      align: 'right',
    }),
    makeText(
      pageId,
      x,
      y + 20,
      180,
      7,
      'KIỂM TRA ĐỊNH KÌ HỌC KÌ I - NĂM HỌC 2025 - 2026',
      'Tiêu đề đề kiểm tra',
      { fontSize: 13, bold: true, align: 'center', verticalAlign: 'middle', color: '#111827' },
    ),
    makeText(pageId, x, y + 27.5, 180, 6.5, 'MÔN: TIẾNG VIỆT – LỚP 1', 'Môn – Lớp', {
      fontSize: 11.5,
      bold: true,
      align: 'center',
      verticalAlign: 'middle',
    }),
  ];
}

export function scoreTableBlock(pageId: string, x: number, y: number): ExamElement[] {
  const height = 22;
  const commentWidth = 96;
  const leftWidth = 36;
  const judgeWidth = 24;
  const divider = (dx: number, dy: number, width: number, gateHeight: number) =>
    makeShape(pageId, x + dx, y + dy, width, gateHeight, 'rect', 'Đường kẻ bảng điểm', {
      fill: '#334155',
      stroke: 'transparent',
      strokeWidth: 0,
    });
  return [
    makeShape(pageId, x, y, 180, height, 'rect', 'Nền bảng điểm', {
      fill: '#ffffff',
      stroke: '#334155',
      strokeWidth: 0.8,
    }),
    divider(0, 6, 180, 0.3),
    divider(leftWidth, 0, 0.3, height),
    divider(leftWidth + commentWidth, 0, 0.3, height),
    divider(leftWidth + commentWidth + judgeWidth, 0, 0.3, height),
    divider(12, 6, 0.3, height - 6),
    divider(24, 6, 0.3, height - 6),
    makeText(pageId, x, y, leftWidth, 6, 'Điểm', 'Tiêu đề Điểm', {
      fontSize: 9,
      bold: true,
      align: 'center',
      verticalAlign: 'middle',
    }),
    makeText(pageId, x + leftWidth, y, commentWidth, 6, 'Nhận xét của giáo viên', 'Tiêu đề nhận xét', {
      fontSize: 9,
      bold: true,
      align: 'center',
      verticalAlign: 'middle',
    }),
    makeText(
      pageId,
      x + leftWidth + commentWidth,
      y,
      judgeWidth,
      height,
      'GV chấm\nkí',
      'GV chấm kí',
      { fontSize: 8, align: 'center', verticalAlign: 'middle' },
    ),
    makeText(
      pageId,
      x + leftWidth + commentWidth + judgeWidth,
      y,
      180 - leftWidth - commentWidth - judgeWidth,
      height,
      'GV trông\nkí',
      'GV trông kí',
      { fontSize: 8, align: 'center', verticalAlign: 'middle' },
    ),
    makeText(pageId, x, y + 6, 12, height - 6, 'Đọc', 'Điểm đọc', {
      fontSize: 8.5,
      align: 'center',
      verticalAlign: 'middle',
    }),
    makeText(pageId, x + 12, y + 6, 12, height - 6, 'Viết', 'Điểm viết', {
      fontSize: 8.5,
      align: 'center',
      verticalAlign: 'middle',
    }),
    makeText(pageId, x + 24, y + 6, 12, height - 6, 'Chung', 'Điểm chung', {
      fontSize: 8,
      align: 'center',
      verticalAlign: 'middle',
    }),
    makePattern(pageId, x + leftWidth + 2, y + 8.5, commentWidth - 4, 11, 'ruled', 'Dòng nhận xét', {
      gap: 4.2,
      color: '#94a3b8',
      strokeWidth: 0.5,
    }),
  ];
}

export function matchImagesBlock(pageId: string, x: number, y: number): ExamElement[] {
  const frames = [
    { dx: 2, dy: 8 },
    { dx: 2, dy: 34 },
    { dx: 138, dy: 8 },
    { dx: 138, dy: 34 },
  ];
  const words = ['thuốc kẻ', 'quả dưa hấu', 'chơi bập bênh', 'rạp xiếc'];
  const boxes: ExamElement[] = [];
  words.forEach((word, index) => {
    boxes.push(
      ...makeWordBox(pageId, x + 56, y + 9.5 + index * 11, 68, 9.5, word, `Ô nối ${index + 1}`, {
        fontSize: 10.5,
      }),
    );
  });
  return [
    makeText(pageId, x, y, 180, 6, '1. Nối từ với hình thích hợp:', 'Đề bài nối hình', {
      fontSize: 11.5,
    }),
    ...frames.map((frame, index) =>
      makeEmptyImage(pageId, x + frame.dx, y + frame.dy, 40, 23, `Khung ảnh nối ${index + 1}`),
    ),
    ...boxes,
  ];
}

export function fillFourBlock(pageId: string, x: number, y: number): ExamElement[] {
  const positions = [0, 46, 92, 138];
  const labels = ['bí ........... ô', 'con ........... é', 'nghĩ ........... ọi', 'lắng ........... e'];
  const elements: ExamElement[] = [
    makeText(pageId, x, y, 180, 6, 'a. Điền ng hoặc ngh:', 'Đề bài điền ng/ngh', {
      fontSize: 11.5,
    }),
  ];
  positions.forEach((dx, index) => {
    elements.push(makeEmptyImage(pageId, x + dx, y + 7, 40, 24, `Khung ảnh điền ${index + 1}`));
    elements.push(
      ...makeWordBox(pageId, x + dx - 1, y + 33, 42, 11, labels[index], `Ô điền ${index + 1}`, {
        fontSize: 9,
      }),
    );
  });
  return elements;
}

export function fillTwoBlock(pageId: string, x: number, y: number): ExamElement[] {
  return [
    makeText(
      pageId,
      x,
      y,
      180,
      8,
      'b. Điền từ có âm ch hoặc âm tr vào chỗ chấm để hoàn thành các câu sau:',
      'Đề bài điền ch/tr',
      { fontSize: 10 },
    ),
    makeEmptyImage(pageId, x + 38, y + 10, 40, 22, 'Khung ảnh điền ch/tr 1'),
    makeEmptyImage(pageId, x + 108, y + 10, 40, 22, 'Khung ảnh điền ch/tr 2'),
    makeText(pageId, x + 8, y + 34, 78, 8, 'Mẹ treo .................... .', 'Câu điền 1', {
      fontSize: 10.5,
      align: 'center',
      verticalAlign: 'middle',
    }),
    makeText(pageId, x + 98, y + 34, 80, 8, 'Quả .................... có vị chua.', 'Câu điền 2', {
      fontSize: 10.5,
      align: 'center',
      verticalAlign: 'middle',
    }),
  ];
}

export function readFrameBlock(
  pageId: string,
  x: number,
  y: number,
  content = {
    title: 'Đọc sách',
    text: 'Bố Hà mua cho bạn khá nhiều sách. Khi Hà chưa biết chữ, bố đọc cho bạn nghe. Nay đã biết chữ rồi, Hà tự đọc. Hà đọc những cuốn sách mỏng, có tranh. Tranh vẽ con thỏ, con cua, con ếch, ... Biết bao nhiêu điều mới lạ và bổ ích!',
  },
): ExamElement[] {
  return [
    makeShape(pageId, x, y, 180, 44, 'rect', 'Khung bài đọc', {
      fill: '#ffffff',
      stroke: '#334155',
      strokeWidth: 0.9,
      borderStyle: 'dashed',
      borderRadius: 3,
    }),
    makeText(pageId, x, y + 1.5, 180, 5.5, content.title, 'Tên bài đọc', {
      fontSize: 11,
      bold: true,
      align: 'center',
    }),
    makeText(pageId, x + 5, y + 8, 170, 32, content.text, 'Nội dung bài đọc', {
      fontSize: 10,
      lineHeight: 1.55,
    }),
  ];
}

export function connectBlock(pageId: string, x: number, y: number): ExamElement[] {
  return [
    makeText(pageId, x, y, 30, 5, 'a. Nối', 'Đề bài nối câu', {
      fontSize: 11,
      bold: true,
    }),
    ...makeWordBox(pageId, x + 8, y + 7.5, 66, 9.5, 'Khi Hà biết chữ', 'Ô nối trái 1', {
      fontSize: 10,
    }),
    ...makeWordBox(pageId, x + 8, y + 19.5, 66, 9.5, 'Khi Hà chưa biết chữ', 'Ô nối trái 2', {
      fontSize: 10,
    }),
    ...makeWordBox(pageId, x + 102, y + 7.5, 68, 9.5, 'bố đọc cho bạn nghe.', 'Ô nối phải 1', {
      fontSize: 10,
    }),
    ...makeWordBox(pageId, x + 102, y + 19.5, 68, 9.5, 'Hà tự đọc.', 'Ô nối phải 2', {
      fontSize: 10,
    }),
  ];
}

export function wordOrderBlock(pageId: string, x: number, y: number): ExamElement[] {
  return [
    makeText(
      pageId,
      x,
      y,
      180,
      5.5,
      '2. Sắp xếp các từ thành câu rồi viết lại câu:',
      'Đề bài sắp xếp từ',
      { fontSize: 11.5 },
    ),
    makeText(pageId, x, y + 6, 180, 6, 'về sinh/ giữ/ em/ lớp học', 'Các từ cần sắp xếp', {
      fontSize: 11.5,
      align: 'center',
    }),
    makePattern(pageId, x, y + 13, 180, 25, 'grid', 'Ô ly viết câu', {
      gap: 5,
      color: '#94a3b8',
      strokeWidth: 0.45,
    }),
  ];
}

export function handwritingGrid(
  pageId: string,
  x: number,
  y: number,
  width = 180,
  height = 25,
): ExamElement {
  return makePattern(pageId, x, y, width, height, 'grid', 'Vùng ô ly viết', {
    gap: 5,
    color: '#94a3b8',
    strokeWidth: 0.45,
  });
}
