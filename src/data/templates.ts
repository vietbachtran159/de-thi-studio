import type { ExamDocument, ExamElement, Page } from '../types';
import { uid } from '../utils';
import { makeText } from './elementFactory';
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
import { createSampleDocument } from './sample';

export interface TemplatePayload {
  pages: Page[];
  elements: ExamElement[];
}

export interface ExamTemplateInfo {
  id: string;
  name: string;
  description: string;
  pageCount: number;
  highlights: string[];
  create: () => TemplatePayload;
}

function createVietnameseGrade1(): TemplatePayload {
  const page1 = uid('page');
  const page2 = uid('page');
  const elements: ExamElement[] = [];

  elements.push(...headerBlock(page1, 15, 12));
  elements.push(...scoreTableBlock(page1, 15, 47));
  elements.push(
    makeText(page1, 15, 72, 180, 6.5, 'I. KIỂM TRA ĐỌC', 'Tiêu đề phần đọc', {
      fontSize: 12.5,
      bold: true,
    }),
    makeText(
      page1,
      15,
      79,
      180,
      6,
      'A. Đọc thành tiếng: ......../7 điểm (Phiếu đọc riêng)',
      'Dòng điểm đọc thành tiếng',
      { fontSize: 11 },
    ),
    makeText(page1, 15, 86, 180, 6, 'B. Đọc hiểu: ......../3 điểm', 'Dòng điểm đọc hiểu', {
      fontSize: 11,
    }),
  );
  elements.push(...matchImagesBlock(page1, 15, 93));
  elements.push(...readFrameBlock(page1, 15, 156));
  elements.push(...connectBlock(page1, 15, 203));
  elements.push(
    makeText(
      page1,
      15,
      238,
      180,
      6,
      'b. Viết tiếp để tạo thành câu hoàn chỉnh:',
      'Đề bài viết tiếp câu',
      { fontSize: 11.5 },
    ),
  );
  elements.push(handwritingGrid(page1, 15, 245, 180, 41));

  elements.push(
    makeText(
      page2,
      15,
      13,
      180,
      6,
      'Họ và tên: ............................................................ Lớp: 1',
      'Họ tên học sinh',
      { fontSize: 10.5 },
    ),
    makeText(page2, 15, 20, 180, 6.5, 'II. KIỂM TRA VIẾT', 'Tiêu đề phần viết', {
      fontSize: 12.5,
      bold: true,
    }),
    makeText(page2, 15, 27, 180, 6, '1. Thực hiện bài tập:', 'Đề bài phần viết', {
      fontSize: 11.5,
    }),
  );
  elements.push(...fillFourBlock(page2, 15, 32));
  elements.push(...fillTwoBlock(page2, 15, 78));
  elements.push(...wordOrderBlock(page2, 15, 125));
  elements.push(
    makeText(page2, 15, 166, 180, 6, '3. Viết', 'Đề bài luyện viết', {
      fontSize: 12,
      bold: true,
    }),
    makeText(page2, 15, 173, 180, 6, '- Viết các vần: on, lêm, ếch, yêu', 'Dòng viết vần', {
      fontSize: 11.5,
    }),
  );
  elements.push(handwritingGrid(page2, 15, 180, 180, 14));
  elements.push(
    makeText(page2, 15, 198, 180, 6, '- Viết các từ: ngôi trường, bạn thân', 'Dòng viết từ', {
      fontSize: 11.5,
    }),
  );
  elements.push(handwritingGrid(page2, 15, 205, 180, 14));
  elements.push(
    makeText(
      page2,
      15,
      222,
      180,
      6,
      '- Viết câu: Tết đến, em cùng bố mẹ dọn dẹp nhà cửa.',
      'Dòng viết câu',
      { fontSize: 11.5 },
    ),
  );
  elements.push(handwritingGrid(page2, 15, 229, 180, 18));

  return {
    pages: [
      { id: page1, title: 'Tiếng Việt 1 · Trang 1' },
      { id: page2, title: 'Tiếng Việt 1 · Trang 2' },
    ],
    elements,
  };
}

function createMathGrade3(): TemplatePayload {
  const doc: ExamDocument = createSampleDocument();
  return { pages: doc.pages, elements: doc.elements };
}

export const EXAM_TEMPLATES: ExamTemplateInfo[] = [
  {
    id: 'vi1-hk1',
    name: 'Đề Tiếng Việt lớp 1 – Học kì I',
    description:
      'Bám theo mẫu đề chuẩn của trường tiểu học: bảng điểm, nối từ với hình, khung bài đọc và các bài tập điền từ, sắp xếp câu, luyện viết ô ly.',
    pageCount: 2,
    highlights: [
      'Khung ảnh chờ sẵn — nhấp đúp để đưa ảnh vào từng ô',
      'Chỉ cần thay chữ, tên trường và ngày kiểm tra',
      'Toàn bộ dòng kẻ, ô ly và bảng điểm đã canh sẵn trên A4',
    ],
    create: createVietnameseGrade1,
  },
  {
    id: 'math3-gk1',
    name: 'Đề Toán lớp 3 – Giữa học kì I',
    description:
      'Đề mẫu gồm 2 trang với câu hỏi trắc nghiệm, đặt tính, bài toán có lời văn, hình học và bảng số liền trước – liền sau.',
    pageCount: 2,
    highlights: [
      'Có sẵn khung đặt tính và dòng làm bài',
      'Chỉnh sửa trực tiếp từng câu hỏi bằng cách nhấp đúp',
      'Xuất PDF vector đúng A4',
    ],
    create: createMathGrade3,
  },
];
