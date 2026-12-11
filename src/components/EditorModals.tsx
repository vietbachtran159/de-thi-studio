import { useEffect, useRef, useState } from 'react';
import { FileText, Keyboard, LayoutTemplate, Minus, Plus, Table2, X } from 'lucide-react';
import type { TableElement, TextElement } from '../types';
import { EXAM_TEMPLATES } from '../data/templates';

function ModalFrame({
  children,
  onClose,
  width = '640px',
  label,
}: {
  children: React.ReactNode;
  onClose: () => void;
  width?: string;
  label: string;
}) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width }}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function TextEditorModal({
  element,
  onClose,
  onSave,
}: {
  element: TextElement;
  onClose: () => void;
  onSave: (content: string) => void;
}) {
  const [draft, setDraft] = useState(element.content);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      areaRef.current?.focus();
      areaRef.current?.select();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <ModalFrame onClose={onClose} label="Soạn nội dung văn bản" width="680px">
      <div className="modal-header">
        <div>
          <span className="eyebrow">Trình soạn nội dung</span>
          <h2>{element.name}</h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      <textarea
        ref={areaRef}
        className="modal-textarea"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            onSave(draft);
          }
        }}
        rows={8}
        placeholder="Nhập nội dung đoạn văn, câu hỏi…"
      />
      <div className="modal-tip">
        <Keyboard size={15} />
        <span>
          Ctrl/⌘ + Enter để lưu nhanh. Xuống dòng trong ô này sẽ được giữ nguyên khi xuất PDF.
        </span>
      </div>
      <div className="modal-footer">
        <button type="button" className="secondary-button" onClick={onClose}>
          Hủy
        </button>
        <button type="button" className="primary-button" onClick={() => onSave(draft)}>
          Lưu nội dung
        </button>
      </div>
    </ModalFrame>
  );
}

function resizeCells(cells: string[][], rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => cells[row]?.[col] ?? ''),
  );
}

export function TableEditorModal({
  element,
  onClose,
  onSave,
}: {
  element: TableElement;
  onClose: () => void;
  onSave: (table: Pick<TableElement, 'rows' | 'cols' | 'cells' | 'header'>) => void;
}) {
  const [rows, setRows] = useState(element.rows);
  const [cols, setCols] = useState(element.cols);
  const [cells, setCells] = useState<string[][]>(() => resizeCells(element.cells, element.rows, element.cols));
  const [header, setHeader] = useState(element.header);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const updateCell = (row: number, col: number, value: string) => {
    setCells((current) => current.map((line, r) => (r === row ? line.map((cell, c) => (c === col ? value : cell)) : line)));
  };

  const changeRows = (next: number) => {
    const safe = Math.max(1, Math.min(20, next));
    setRows(safe);
    setCells((current) => resizeCells(current, safe, cols));
  };

  const changeCols = (next: number) => {
    const safe = Math.max(1, Math.min(12, next));
    setCols(safe);
    setCells((current) => resizeCells(current, rows, safe));
  };

  return (
    <ModalFrame onClose={onClose} label="Chỉnh nội dung bảng" width="820px">
      <div className="modal-header">
        <div>
          <span className="eyebrow">Trình sửa bảng</span>
          <h2>
            <Table2 size={18} /> {element.name}
          </h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose}>
          <X size={17} />
        </button>
      </div>

      <div className="table-editor-toolbar">
        <div className="table-stepper">
          <span>Hàng</span>
          <button type="button" onClick={() => changeRows(rows - 1)}>
            <Minus size={14} />
          </button>
          <strong>{rows}</strong>
          <button type="button" onClick={() => changeRows(rows + 1)}>
            <Plus size={14} />
          </button>
        </div>
        <div className="table-stepper">
          <span>Cột</span>
          <button type="button" onClick={() => changeCols(cols - 1)}>
            <Minus size={14} />
          </button>
          <strong>{cols}</strong>
          <button type="button" onClick={() => changeCols(cols + 1)}>
            <Plus size={14} />
          </button>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={header} onChange={(event) => setHeader(event.target.checked)} />
          <span>Hàng đầu là tiêu đề</span>
        </label>
      </div>

      <div
        ref={gridRef}
        className="table-editor-grid"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(88px, 1fr))` }}
      >
        {Array.from({ length: rows }, (_, row) =>
          Array.from({ length: cols }, (_, col) => {
            const isHeader = header && row === 0;
            return (
              <input
                key={`${row}-${col}`}
                className={isHeader ? 'header-cell' : ''}
                value={cells[row]?.[col] ?? ''}
                onChange={(event) => updateCell(row, col, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    const next = event.currentTarget.parentElement?.querySelectorAll('input')[
                      row * cols + col + 1
                    ] as HTMLInputElement | undefined;
                    next?.focus();
                  }
                }}
                placeholder={`Ô ${row + 1}·${col + 1}`}
                aria-label={`Hàng ${row + 1}, cột ${col + 1}`}
              />
            );
          }),
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="secondary-button" onClick={onClose}>
          Hủy
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => onSave({ rows, cols, cells, header })}
        >
          Lưu bảng
        </button>
      </div>
    </ModalFrame>
  );
}

const shortcutGroups: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: 'Chỉnh sửa',
    items: [
      ['Ctrl/⌘ + Z', 'Hoàn tác'],
      ['Ctrl/⌘ + Shift + Z', 'Làm lại'],
      ['Ctrl/⌘ + D', 'Nhân bản phần tử'],
      ['Delete / Backspace', 'Xóa phần tử'],
      ['Ctrl/⌘ + G', 'Nhóm phần tử'],
      ['Ctrl/⌘ + Shift + G', 'Bỏ nhóm'],
      ['Ctrl/⌘ + A', 'Chọn tất cả trên trang'],
      ['Esc', 'Bỏ chọn'],
    ],
  },
  {
    title: 'Di chuyển & kích thước',
    items: [
      ['Phím mũi tên', 'Dịch 1 mm'],
      ['Shift + mũi tên', 'Dịch 5 mm'],
      ['Ctrl/⌘ + cuộn chuột', 'Thu phóng canvas'],
      ['Shift + kéo', 'Kéo vùng chọn nhiều phần tử'],
      ['Kéo ngoài trang', 'Chuyển phần tử sang trang gần nhất'],
    ],
  },
  {
    title: 'Soạn đề',
    items: [
      ['Nhấp đúp văn bản', 'Mở trình soạn nội dung'],
      ['Nhấp đúp bảng', 'Sửa nội dung từng ô'],
      ['Kéo thả', 'Đặt phần tử tự do trên giấy A4'],
      ['Ctrl/⌘ + S', 'Lưu bản nháp ngay'],
    ],
  },
];

export function TemplateModal({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (templateId: string) => void;
}) {
  return (
    <ModalFrame onClose={onClose} label="Mẫu đề có sẵn" width="820px">
      <div className="modal-header">
        <div>
          <span className="eyebrow">Thư viện mẫu</span>
          <h2>
            <LayoutTemplate size={18} /> Mẫu đề có sẵn
          </h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      <p className="template-intro">
        Chèn nguyên bộ trang A4 đã dựng sẵn vào đề hiện tại, sau đó chỉ cần nhấp đúp để thay
        chữ, tên trường và tải ảnh vào các khung có sẵn.
      </p>
      <div className="template-grid">
        {EXAM_TEMPLATES.map((template) => (
          <article className="template-card" key={template.id}>
            <div className="template-card-top">
              <span className="template-icon">
                <FileText size={19} />
              </span>
              <span className="template-pages">{template.pageCount} trang A4</span>
            </div>
            <h3>{template.name}</h3>
            <p>{template.description}</p>
            <ul>
              {template.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <button
              type="button"
              className="primary-button template-insert"
              onClick={() => onPick(template.id)}
            >
              Chèn vào đề
            </button>
          </article>
        ))}
      </div>
      <div className="modal-footer">
        <span className="modal-footnote">
          Mẫu được thêm thành trang mới và có thể hoàn tác bằng Ctrl/⌘ + Z.
        </span>
      </div>
    </ModalFrame>
  );
}

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalFrame onClose={onClose} label="Phím tắt" width="760px">
      <div className="modal-header">
        <div>
          <span className="eyebrow">Hướng dẫn nhanh</span>
          <h2>Phím tắt & thao tác</h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      <div className="shortcut-groups">
        {shortcutGroups.map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            {group.items.map(([keys, description]) => (
              <div className="shortcut-row" key={keys}>
                <kbd>{keys}</kbd>
                <span>{description}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="modal-footer">
        <span className="modal-footnote">Mọi thay đổi được lưu tự động trên thiết bị này.</span>
        <button type="button" className="primary-button" onClick={onClose}>
          Đã hiểu
        </button>
      </div>
    </ModalFrame>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ModalFrame onClose={onCancel} label={title} width="430px">
      <div className="modal-header">
        <div>
          <span className="eyebrow">Xác nhận</span>
          <h2>{title}</h2>
        </div>
        <button type="button" className="icon-button" onClick={onCancel}>
          <X size={17} />
        </button>
      </div>
      <p className="confirm-message">{message}</p>
      <div className="modal-footer">
        <button type="button" className="secondary-button" onClick={onCancel}>
          Hủy
        </button>
        <button type="button" className="danger-button" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </ModalFrame>
  );
}
