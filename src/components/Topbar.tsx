import {
  AlertTriangle,
  Check,
  FileDown,
  FilePenLine,
  Keyboard,
  LayoutTemplate,
  Loader2,
  Redo2,
  Undo2,
} from 'lucide-react';
import type { ExamDocument } from '../types';

interface TopbarProps {
  doc: ExamDocument;
  activePageNumber: number;
  canUndo: boolean;
  canRedo: boolean;
  overflowCount: number;
  exporting: boolean;
  saved: boolean;
  onTitleChange: (title: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
  onShowShortcuts: () => void;
  onShowTemplates: () => void;
}

export function Topbar({
  doc,
  activePageNumber,
  canUndo,
  canRedo,
  overflowCount,
  exporting,
  saved,
  onTitleChange,
  onUndo,
  onRedo,
  onExport,
  onShowShortcuts,
  onShowTemplates,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">
          <FilePenLine size={21} />
        </div>
        <div className="brand-name">
          <strong>Đề Thi Studio</strong>
          <span>Thiết kế đề kiểm tra</span>
        </div>
      </div>

      <div className="document-title-wrap">
        <input
          className="document-title-input"
          value={doc.title}
          onChange={(event) => onTitleChange(event.target.value)}
          aria-label="Tên đề kiểm tra"
        />
        <div className="document-meta">
          <span className={`save-state${saved ? ' is-saved' : ''}`}>
            {saved ? <Check size={12} /> : null}
            {saved ? 'Đã lưu trên thiết bị' : 'Đang lưu…'}
          </span>
          <span>·</span>
          <span>Trang {activePageNumber}/{doc.pages.length}</span>
        </div>
      </div>

      <div className="topbar-actions">
        <div className="history-controls">
          <button type="button" onClick={onUndo} disabled={!canUndo} title="Hoàn tác (Ctrl/⌘ + Z)">
            <Undo2 size={17} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Làm lại (Ctrl/⌘ + Shift + Z)"
          >
            <Redo2 size={17} />
          </button>
        </div>
        {overflowCount > 0 && (
          <div className="overflow-chip" title="Một số phần tử đang nằm ngoài khổ giấy A4">
            <AlertTriangle size={14} />
            {overflowCount} tràn lề
          </div>
        )}
        <button
          type="button"
          className="template-button"
          onClick={onShowTemplates}
          title="Chèn mẫu đề có sẵn"
        >
          <LayoutTemplate size={16} />
          <span>Mẫu đề</span>
        </button>
        <button type="button" className="shortcut-button" onClick={onShowShortcuts} title="Phím tắt">
          <Keyboard size={17} />
        </button>
        <button
          type="button"
          className="export-button"
          onClick={onExport}
          disabled={exporting}
        >
          {exporting ? <Loader2 size={16} className="spin" /> : <FileDown size={16} />}
          {exporting ? 'Đang xuất…' : 'Xuất PDF'}
        </button>
      </div>
    </header>
  );
}
