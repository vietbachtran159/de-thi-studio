import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bold,
  CircleHelp,
  Copy,
  Group,
  ImageUp,
  Italic,
  Lock,
  Minus,
  Plus,
  SendToBack,
  BringToFront,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
  X,
} from 'lucide-react';
import type {
  ExamDocument,
  ExamElement,
  BorderStyle,
  FontFamily,
  Page,
  TableElement,
  TextAlign,
  VerticalAlign,
} from '../types';
import {
  clamp,
  elementInset,
  getElementTypeLabel,
  hasOverflow,
  overflowAmount,
  round,
} from '../utils';
import { FONT_STACKS } from '../utils';

type Updater = (element: ExamElement) => ExamElement;
type AlignKind = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';

interface InspectorProps {
  doc: ExamDocument;
  selectedElements: ExamElement[];
  activePageId: string;
  onUpdateElement: (id: string, updater: Updater) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onToggleLock: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onZOrder: (order: 'forward' | 'backward' | 'front' | 'back') => void;
  onAlign: (kind: AlignKind) => void;
  onMoveToPage: (pageId: string) => void;
  onClampToPage: () => void;
  onEditContent: (element: ExamElement) => void;
  onUploadImageFile: (file: File, elementId: string) => void;
  onShowShortcuts: () => void;
  onDeselect: () => void;
}

function NumericField({
  label,
  value,
  onChange,
  suffix,
  min,
  max,
  step = 1,
  precision = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
}) {
  const [draft, setDraft] = useState(String(round(value, precision)));
  useEffect(() => {
    setDraft(String(round(value, precision)));
  }, [value, precision]);

  const commit = () => {
    const numeric = Number(draft.replace(',', '.'));
    if (!Number.isFinite(numeric)) {
      setDraft(String(round(value, precision)));
      return;
    }
    let next = numeric;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    next = round(next, precision);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <label className="field">
      <span>{label}</span>
      <div className="numeric-wrap">
        <input
          type="number"
          value={draft}
          step={step}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }
          }}
        />
        {suffix && <em>{suffix}</em>}
      </div>
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
  allowTransparent,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  allowTransparent?: boolean;
}) {
  const transparent = !value || value === 'transparent' || value === 'none';
  const safeColor = transparent ? '#ffffff' : value;
  return (
    <label className="field color-field">
      <span>{label}</span>
      <div className="color-wrap">
        <input
          type="color"
          value={safeColor}
          onChange={(event) => onChange(event.target.value)}
          aria-label={label}
        />
        <span className="color-code">{transparent ? 'Trong suốt' : value.toUpperCase()}</span>
        {allowTransparent && (
          <button
            type="button"
            className={`transparent-toggle${transparent ? ' active' : ''}`}
            onClick={() => onChange(transparent ? '#ffffff' : 'transparent')}
            title="Nền trong suốt"
          >
            <X size={12} />
          </button>
        )}
      </div>
    </label>
  );
}

function FontSelect({
  value,
  onChange,
}: {
  value: FontFamily;
  onChange: (value: FontFamily) => void;
}) {
  return (
    <label className="field">
      <span>Font chữ</span>
      <select value={value} onChange={(event) => onChange(event.target.value as FontFamily)}>
        <option value="Be Vietnam Pro">Be Vietnam Pro</option>
        <option value="Noto Sans">Noto Sans</option>
        <option value="Noto Serif">Noto Serif</option>
      </select>
    </label>
  );
}

function AlignButtons({
  value,
  onChange,
}: {
  value: TextAlign;
  onChange: (value: TextAlign) => void;
}) {
  const items: Array<{ value: TextAlign; icon: typeof AlignLeft; label: string }> = [
    { value: 'left', icon: AlignLeft, label: 'Căn trái' },
    { value: 'center', icon: AlignCenter, label: 'Căn giữa' },
    { value: 'right', icon: AlignRight, label: 'Căn phải' },
    { value: 'justify', icon: AlignJustify, label: 'Căn đều' },
  ];
  return (
    <div className="field">
      <span>Căn ngang</span>
      <div className="segmented">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.value}
              className={value === item.value ? 'active' : ''}
              onClick={() => onChange(item.value)}
              title={item.label}
            >
              <Icon size={15} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ensureCells(cells: string[][], rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => cells[row]?.[col] ?? ''),
  );
}

function Section({
  title,
  children,
  hint,
}: {
  title: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <section className="inspector-section">
      <div className="section-heading">
        <h3>{title}</h3>
        {hint && <span>{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function TextContentEditor({
  element,
  onUpdate,
}: {
  element: Extract<ExamElement, { type: 'text' }>;
  onUpdate: (updater: Updater) => void;
}) {
  const [draft, setDraft] = useState(element.content);
  useEffect(() => setDraft(element.content), [element.id, element.content]);
  return (
    <textarea
      className="content-textarea"
      value={draft}
      rows={4}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== element.content) {
          onUpdate((current) =>
            current.type === 'text' ? { ...current, content: draft } : current,
          );
        }
      }}
      placeholder="Nhập nội dung văn bản…"
    />
  );
}

export function Inspector({
  doc,
  selectedElements,
  activePageId,
  onUpdateElement,
  onDelete,
  onDuplicate,
  onToggleLock,
  onGroup,
  onUngroup,
  onZOrder,
  onAlign,
  onMoveToPage,
  onClampToPage,
  onEditContent,
  onUploadImageFile,
  onShowShortcuts,
  onDeselect,
}: InspectorProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [imageTarget, setImageTarget] = useState<string | null>(null);
  const single = selectedElements.length === 1 ? selectedElements[0] : null;
  const multiple = selectedElements.length > 1;
  const allLocked = selectedElements.length > 0 && selectedElements.every((el) => el.locked);
  const anyGrouped = selectedElements.some((el) => el.groupId);
  const activePage = doc.pages.find((page) => page.id === activePageId);
  const overflowElements = selectedElements.filter(hasOverflow);
  const commonPageId =
    selectedElements.length > 0 && selectedElements.every((el) => el.pageId === selectedElements[0].pageId)
      ? selectedElements[0].pageId
      : '';
  const totalOverflow = doc.elements.filter(hasOverflow).length;

  const update = (updater: Updater) => {
    if (!single) return;
    onUpdateElement(single.id, updater);
  };

  const requestImage = (id: string) => {
    setImageTarget(id);
    fileRef.current?.click();
  };

  if (!selectedElements.length) {
    return (
      <aside className="inspector">
        <div className="inspector-header">
          <div>
            <span className="eyebrow">Bảng điều khiển</span>
            <h2>Thuộc tính</h2>
          </div>
        </div>
        <div className="inspector-scroll">
          <div className="document-card">
            <span className="document-icon">A4</span>
            <div>
              <strong>{doc.title}</strong>
              <span>
                {doc.pages.length} trang · {doc.elements.length} phần tử
              </span>
            </div>
          </div>
          <div className="stat-grid">
            <div>
              <strong>{doc.pages.length}</strong>
              <span>Trang A4</span>
            </div>
            <div>
              <strong>{doc.elements.length}</strong>
              <span>Phần tử</span>
            </div>
            <div className={totalOverflow > 0 ? 'stat-warn' : ''}>
              <strong>{totalOverflow}</strong>
              <span>Tràn lề</span>
            </div>
          </div>

          <section className="inspector-section quick-start">
            <div className="section-heading">
              <h3>Bắt đầu nhanh</h3>
            </div>
            <ol>
              <li>Kéo một thẻ từ thư viện và thả lên trang A4.</li>
              <li>Kéo phần tử để di chuyển, kéo các chấm để đổi kích thước.</li>
              <li>Nhấn đúp để sửa chữ hoặc bảng; bảng thuộc tính nằm tại đây.</li>
              <li>Nhấn “Xuất PDF” để tải đề A4 dạng vector.</li>
            </ol>
          </section>

          <section className="inspector-section shortcut-box">
            <button type="button" onClick={onShowShortcuts}>
              <CircleHelp size={16} />
              <span>
                <strong>Phím tắt & thao tác nhanh</strong>
                <small>Nhân bản, nhóm, khóa, căn chỉnh…</small>
              </span>
            </button>
          </section>

          <div className="paper-note">
            <span>Khổ giấy</span>
            <strong>210 × 297 mm</strong>
            <small>PDF được xuất đúng kích thước thực tế, không chụp màn hình.</small>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <div>
          <span className="eyebrow">
            {multiple ? `${selectedElements.length} phần tử được chọn` : getElementTypeLabel(single!)}
          </span>
          <h2>{multiple ? 'Nhiều lựa chọn' : single!.name}</h2>
        </div>
        <button type="button" className="icon-button" onClick={onDeselect} title="Bỏ chọn">
          <X size={16} />
        </button>
      </div>

      <div className="selection-actions">
        <button type="button" onClick={onDuplicate} title="Nhân bản (Ctrl/⌘ + D)">
          <Copy size={15} />
          <span>Nhân bản</span>
        </button>
        <button type="button" onClick={onToggleLock} title={allLocked ? 'Mở khóa' : 'Khóa vị trí'}>
          {allLocked ? <Unlock size={15} /> : <Lock size={15} />}
          <span>{allLocked ? 'Mở khóa' : 'Khóa'}</span>
        </button>
        {multiple ? (
          <button type="button" onClick={onGroup} title="Nhóm (Ctrl/⌘ + G)">
            <Group size={15} />
            <span>Nhóm</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onUngroup}
            disabled={!single?.groupId}
            title="Bỏ nhóm (Ctrl/⌘ + Shift + G)"
          >
            <Ungroup size={15} />
            <span>Bỏ nhóm</span>
          </button>
        )}
        <button type="button" className="danger" onClick={onDelete} title="Xóa (Delete)">
          <Trash2 size={15} />
          <span>Xóa</span>
        </button>
      </div>

      <div className="layer-actions">
        <span>Lớp hiển thị</span>
        <div>
          <button type="button" onClick={() => onZOrder('front')} title="Đưa lên trên cùng">
            <BringToFront size={14} />
          </button>
          <button type="button" onClick={() => onZOrder('forward')} title="Đưa lên một lớp">
            <ArrowUp size={14} />
          </button>
          <button type="button" onClick={() => onZOrder('backward')} title="Đưa xuống một lớp">
            <ArrowDown size={14} />
          </button>
          <button type="button" onClick={() => onZOrder('back')} title="Đưa xuống dưới cùng">
            <SendToBack size={14} />
          </button>
        </div>
      </div>

      <div className="inspector-scroll">
        {overflowElements.length > 0 && (
          <div className="overflow-note">
            <AlertTriangle size={17} />
            <div>
              <strong>Phần tử nằm ngoài trang giấy</strong>
              <span>
                {single
                  ? `Lề trái ${round(overflowAmount(single).left, 1)} mm · phải ${round(
                      overflowAmount(single).right,
                      1,
                    )} mm · trên ${round(overflowAmount(single).top, 1)} mm · dưới ${round(
                      overflowAmount(single).bottom,
                      1,
                    )} mm.`
                  : 'Một số phần tử đang vượt khỏi vùng in A4.'}
              </span>
              <button type="button" onClick={onClampToPage}>
                Đưa vào trong trang
              </button>
            </div>
          </div>
        )}

        {single && (
          <>
            <Section title="Vị trí & kích thước">
              <div className="field-grid two">
                <NumericField
                  label="X"
                  value={single.x}
                  suffix="mm"
                  onChange={(value) => update((el) => ({ ...el, x: value }))}
                />
                <NumericField
                  label="Y"
                  value={single.y}
                  suffix="mm"
                  onChange={(value) => update((el) => ({ ...el, y: value }))}
                />
                <NumericField
                  label="Chiều rộng"
                  value={single.width}
                  suffix="mm"
                  min={3}
                  onChange={(value) => update((el) => ({ ...el, width: value }))}
                />
                <NumericField
                  label="Chiều cao"
                  value={single.height}
                  suffix="mm"
                  min={2}
                  onChange={(value) => update((el) => ({ ...el, height: value }))}
                />
                <NumericField
                  label="Xoay"
                  value={single.rotation}
                  suffix="°"
                  min={-180}
                  max={180}
                  onChange={(value) => update((el) => ({ ...el, rotation: value }))}
                />
              </div>
            </Section>

            <Section title="Trang chứa">
              <label className="field">
                <span>Chuyển sang trang</span>
                <select value={commonPageId} onChange={(event) => onMoveToPage(event.target.value)}>
                  {doc.pages.map((page, index) => (
                    <option key={page.id} value={page.id}>
                      {page.title || `Trang ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
              <p className="field-hint">Tọa độ giữ nguyên; cảnh báo sẽ hiện nếu vượt khổ giấy.</p>
            </Section>

            {single.type === 'text' && (
              <>
                <Section title="Nội dung">
                  <TextContentEditor element={single} onUpdate={update} />
                  <button
                    type="button"
                    className="inline-link-button"
                    onClick={() => onEditContent(single)}
                  >
                    Mở trình soạn nội dung lớn
                  </button>
                </Section>
                <Section title="Kiểu chữ">
                  <FontSelect
                    value={single.style.fontFamily}
                    onChange={(value) =>
                      update((el) =>
                        el.type === 'text'
                          ? { ...el, style: { ...el.style, fontFamily: value } }
                          : el,
                      )
                    }
                  />
                  <div className="field-grid two">
                    <NumericField
                      label="Cỡ chữ"
                      value={single.style.fontSize}
                      suffix="pt"
                      min={5}
                      max={72}
                      step={0.5}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'text'
                            ? { ...el, style: { ...el.style, fontSize: value } }
                            : el,
                        )
                      }
                    />
                    <NumericField
                      label="Giãn dòng"
                      value={single.style.lineHeight}
                      min={0.8}
                      max={3}
                      step={0.05}
                      precision={2}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'text'
                            ? { ...el, style: { ...el.style, lineHeight: value } }
                            : el,
                        )
                      }
                    />
                  </div>
                  <div className="text-style-row">
                    <div className="toolbar-toggle-group">
                      <button
                        type="button"
                        className={single.style.bold ? 'active' : ''}
                        onClick={() =>
                          update((el) =>
                            el.type === 'text'
                              ? { ...el, style: { ...el.style, bold: !el.style.bold } }
                              : el,
                          )
                        }
                        title="In đậm"
                      >
                        <Bold size={15} />
                      </button>
                      <button
                        type="button"
                        className={single.style.italic ? 'active' : ''}
                        onClick={() =>
                          update((el) =>
                            el.type === 'text'
                              ? { ...el, style: { ...el.style, italic: !el.style.italic } }
                              : el,
                          )
                        }
                        title="In nghiêng"
                      >
                        <Italic size={15} />
                      </button>
                      <button
                        type="button"
                        className={single.style.underline ? 'active' : ''}
                        onClick={() =>
                          update((el) =>
                            el.type === 'text'
                              ? { ...el, style: { ...el.style, underline: !el.style.underline } }
                              : el,
                          )
                        }
                        title="Gạch chân"
                      >
                        <Underline size={15} />
                      </button>
                    </div>
                    <ColorField
                      label="Màu chữ"
                      value={single.style.color}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'text'
                            ? { ...el, style: { ...el.style, color: value } }
                            : el,
                        )
                      }
                    />
                  </div>
                  <AlignButtons
                    value={single.style.align}
                    onChange={(value) =>
                      update((el) =>
                        el.type === 'text'
                          ? { ...el, style: { ...el.style, align: value } }
                          : el,
                      )
                    }
                  />
                  <label className="field">
                    <span>Căn dọc</span>
                    <select
                      value={single.style.verticalAlign}
                      onChange={(event) =>
                        update((el) =>
                          el.type === 'text'
                            ? {
                                ...el,
                                style: {
                                  ...el.style,
                                  verticalAlign: event.target.value as VerticalAlign,
                                },
                              }
                            : el,
                        )
                      }
                    >
                      <option value="top">Trên</option>
                      <option value="middle">Giữa</option>
                      <option value="bottom">Dưới</option>
                    </select>
                  </label>
                </Section>
                <Section title="Khoảng cách" hint="mm">
                  <div className="field-grid two">
                    <NumericField
                      label="Padding"
                      value={single.style.padding}
                      suffix="mm"
                      min={0}
                      max={30}
                      step={0.5}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'text'
                            ? { ...el, style: { ...el.style, padding: value } }
                            : el,
                        )
                      }
                    />
                    <NumericField
                      label="Margin"
                      value={single.style.margin}
                      suffix="mm"
                      min={0}
                      max={30}
                      step={0.5}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'text'
                            ? { ...el, style: { ...el.style, margin: value } }
                            : el,
                        )
                      }
                    />
                  </div>
                  <p className="field-hint">
                    Padding và margin cùng tạo khoảng lề bên trong khung văn bản.
                  </p>
                </Section>
              </>
            )}

            {single.type === 'shape' && (
              <>
                <Section title="Màu sắc & đường viền">
                  <label className="field">
                    <span>Kiểu hình</span>
                    <select
                      value={single.shape}
                      onChange={(event) =>
                        update((el) =>
                          el.type === 'shape'
                            ? { ...el, shape: event.target.value as typeof el.shape }
                            : el,
                        )
                      }
                    >
                      <option value="rect">Chữ nhật / vuông</option>
                      <option value="ellipse">Hình tròn / elip</option>
                      <option value="triangle">Tam giác</option>
                      <option value="line">Đường kẻ</option>
                    </select>
                  </label>
                  {single.shape !== 'line' && (
                    <ColorField
                      label="Màu nền"
                      value={single.fill}
                      allowTransparent
                      onChange={(value) => update((el) => (el.type === 'shape' ? { ...el, fill: value } : el))}
                    />
                  )}
                  <div className="field-grid two">
                    <ColorField
                      label="Màu viền"
                      value={single.stroke}
                      onChange={(value) =>
                        update((el) => (el.type === 'shape' ? { ...el, stroke: value } : el))
                      }
                    />
                    <NumericField
                      label="Độ dày"
                      value={single.strokeWidth}
                      suffix="pt"
                      min={0}
                      max={20}
                      step={0.25}
                      precision={2}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'shape' ? { ...el, strokeWidth: value } : el,
                        )
                      }
                    />
                  </div>
                  <label className="field">
                    <span>Kiểu viền</span>
                    <select
                      value={single.borderStyle}
                      onChange={(event) =>
                        update((el) =>
                          el.type === 'shape'
                            ? { ...el, borderStyle: event.target.value as BorderStyle }
                            : el,
                        )
                      }
                    >
                      <option value="solid">Nét liền</option>
                      <option value="dashed">Nét đứt</option>
                      <option value="dotted">Nét chấm</option>
                    </select>
                  </label>
                  <div className="field-grid two">
                    <NumericField
                      label="Bo góc"
                      value={single.borderRadius}
                      suffix="mm"
                      min={0}
                      max={30}
                      step={0.5}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'shape' ? { ...el, borderRadius: value } : el,
                        )
                      }
                    />
                  </div>
                </Section>
              </>
            )}

            {single.type === 'pattern' && (
              <Section title="Dòng kẻ">
                <label className="field">
                  <span>Kiểu dòng</span>
                  <select
                    value={single.pattern}
                    onChange={(event) =>
                      update((el) =>
                        el.type === 'pattern'
                          ? { ...el, pattern: event.target.value as typeof el.pattern }
                          : el,
                      )
                    }
                  >
                    <option value="ruled">Dòng kẻ ngang</option>
                    <option value="grid">Ô vuông</option>
                    <option value="fourline">4 ô ly tập viết</option>
                    <option value="dashedmid">Đường giữa nét đứt</option>
                    <option value="blank">Khung viết trống</option>
                    <option value="single">Một dòng kẻ</option>
                  </select>
                </label>
                <div className="field-grid two">
                  <NumericField
                    label={single.pattern === 'grid' ? 'Cạnh ô' : 'Khoảng cách'}
                    value={single.gap}
                    suffix="mm"
                    min={2}
                    max={40}
                    step={0.5}
                    onChange={(value) =>
                      update((el) => (el.type === 'pattern' ? { ...el, gap: value } : el))
                    }
                  />
                  <NumericField
                    label="Độ dày nét"
                    value={single.strokeWidth}
                    suffix="pt"
                    min={0.2}
                    max={6}
                    step={0.1}
                    precision={2}
                    onChange={(value) =>
                      update((el) =>
                        el.type === 'pattern' ? { ...el, strokeWidth: value } : el,
                      )
                    }
                  />
                </div>
                <ColorField
                  label="Màu dòng kẻ"
                  value={single.color}
                  onChange={(value) =>
                    update((el) => (el.type === 'pattern' ? { ...el, color: value } : el))
                  }
                />
                <ColorField
                  label="Màu nền"
                  value={single.background}
                  allowTransparent
                  onChange={(value) =>
                    update((el) => (el.type === 'pattern' ? { ...el, background: value } : el))
                  }
                />
              </Section>
            )}

            {single.type === 'image' && (
              <Section title="Hình ảnh">
                <button
                  type="button"
                  className="primary-outline-button"
                  onClick={() => requestImage(single.id)}
                >
                  <ImageUp size={16} />
                  {single.src ? 'Thay ảnh khác' : 'Chọn ảnh từ máy tính'}
                </button>
                {!single.src && (
                  <p className="field-hint">
                    Nhấp đúp khung trên trang để chọn ảnh, hoặc chọn khung rồi bấm thẻ “Tải ảnh
                    từ máy tính” trong thư viện.
                  </p>
                )}
                <label className="field">
                  <span>Cách lấp khung</span>
                  <select
                    value={single.fit}
                    onChange={(event) =>
                      update((el) =>
                        el.type === 'image'
                          ? { ...el, fit: event.target.value as 'contain' | 'cover' }
                          : el,
                      )
                    }
                  >
                    <option value="contain">Vừa khung, giữ tỷ lệ</option>
                    <option value="cover">Phủ kín khung</option>
                  </select>
                </label>
                <div className="field-grid two">
                  <ColorField
                    label="Màu viền"
                    value={single.stroke}
                    onChange={(value) =>
                      update((el) => (el.type === 'image' ? { ...el, stroke: value } : el))
                    }
                  />
                  <NumericField
                    label="Độ dày viền"
                    value={single.strokeWidth}
                    suffix="pt"
                    min={0}
                    max={20}
                    step={0.25}
                    precision={2}
                    onChange={(value) =>
                      update((el) => (el.type === 'image' ? { ...el, strokeWidth: value } : el))
                    }
                  />
                </div>
                <label className="field">
                  <span>Kiểu viền</span>
                  <select
                    value={single.borderStyle}
                    onChange={(event) =>
                      update((el) =>
                        el.type === 'image'
                          ? { ...el, borderStyle: event.target.value as BorderStyle }
                          : el,
                      )
                    }
                  >
                    <option value="solid">Nét liền</option>
                    <option value="dashed">Nét đứt</option>
                    <option value="dotted">Nét chấm</option>
                  </select>
                </label>
                <NumericField
                  label="Bo góc"
                  value={single.borderRadius}
                  suffix="mm"
                  min={0}
                  max={40}
                  step={0.5}
                  onChange={(value) =>
                    update((el) => (el.type === 'image' ? { ...el, borderRadius: value } : el))
                  }
                />
              </Section>
            )}

            {single.type === 'table' && (
              <>
                <Section title="Bảng" hint="Sửa trực tiếp">
                  <div className="table-size-row">
                    <div>
                      <span>Hàng</span>
                      <div className="stepper">
                        <button
                          type="button"
                          onClick={() => {
                            const rows = Math.max(1, single.rows - 1);
                            update((el) =>
                              el.type === 'table'
                                ? { ...el, rows, cells: ensureCells(el.cells, rows, el.cols) }
                                : el,
                            );
                          }}
                        >
                          <Minus size={13} />
                        </button>
                        <strong>{single.rows}</strong>
                        <button
                          type="button"
                          onClick={() => {
                            const rows = Math.min(20, single.rows + 1);
                            update((el) =>
                              el.type === 'table'
                                ? { ...el, rows, cells: ensureCells(el.cells, rows, el.cols) }
                                : el,
                            );
                          }}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                    <div>
                      <span>Cột</span>
                      <div className="stepper">
                        <button
                          type="button"
                          onClick={() => {
                            const cols = Math.max(1, single.cols - 1);
                            update((el) =>
                              el.type === 'table'
                                ? { ...el, cols, cells: ensureCells(el.cells, el.rows, cols) }
                                : el,
                            );
                          }}
                        >
                          <Minus size={13} />
                        </button>
                        <strong>{single.cols}</strong>
                        <button
                          type="button"
                          onClick={() => {
                            const cols = Math.min(12, single.cols + 1);
                            update((el) =>
                              el.type === 'table'
                                ? { ...el, cols, cells: ensureCells(el.cells, el.rows, cols) }
                                : el,
                            );
                          }}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="primary-outline-button"
                    onClick={() => onEditContent(single)}
                  >
                    Chỉnh nội dung từng ô
                  </button>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={single.header}
                      onChange={(event) =>
                        update((el) =>
                          el.type === 'table' ? { ...el, header: event.target.checked } : el,
                        )
                      }
                    />
                    <span>Hàng đầu tiên là tiêu đề</span>
                  </label>
                </Section>
                <Section title="Kiểu chữ & bảng">
                  <FontSelect
                    value={single.fontFamily}
                    onChange={(value) =>
                      update((el) =>
                        el.type === 'table' ? { ...el, fontFamily: value } : el,
                      )
                    }
                  />
                  <div className="field-grid two">
                    <NumericField
                      label="Cỡ chữ"
                      value={single.fontSize}
                      suffix="pt"
                      min={5}
                      max={40}
                      step={0.5}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'table' ? { ...el, fontSize: value } : el,
                        )
                      }
                    />
                    <NumericField
                      label="Đệm ô"
                      value={single.cellPadding}
                      suffix="mm"
                      min={0}
                      max={8}
                      step={0.25}
                      precision={2}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'table' ? { ...el, cellPadding: value } : el,
                        )
                      }
                    />
                  </div>
                  <div className="text-style-row">
                    <div className="toolbar-toggle-group">
                      <button
                        type="button"
                        className={single.bold ? 'active' : ''}
                        onClick={() =>
                          update((el) =>
                            el.type === 'table' ? { ...el, bold: !el.bold } : el,
                          )
                        }
                        title="In đậm"
                      >
                        <Bold size={15} />
                      </button>
                    </div>
                    <ColorField
                      label="Màu chữ"
                      value={single.color}
                      onChange={(value) =>
                        update((el) => (el.type === 'table' ? { ...el, color: value } : el))
                      }
                    />
                  </div>
                  <AlignButtons
                    value={single.align}
                    onChange={(value) =>
                      update((el) =>
                        el.type === 'table'
                          ? { ...el, align: value as TextAlign }
                          : el,
                      )
                    }
                  />
                  <div className="field-grid two">
                    <ColorField
                      label="Màu viền"
                      value={single.borderColor}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'table' ? { ...el, borderColor: value } : el,
                        )
                      }
                    />
                    <NumericField
                      label="Độ dày"
                      value={single.strokeWidth}
                      suffix="pt"
                      min={0.2}
                      max={8}
                      step={0.1}
                      precision={2}
                      onChange={(value) =>
                        update((el) =>
                          el.type === 'table' ? { ...el, strokeWidth: value } : el,
                        )
                      }
                    />
                  </div>
                  <ColorField
                    label="Nền hàng tiêu đề"
                    value={single.headerFill}
                    onChange={(value) =>
                      update((el) =>
                        el.type === 'table' ? { ...el, headerFill: value } : el,
                      )
                    }
                  />
                  <label className="field">
                    <span>Căn dọc ô</span>
                    <select
                      value={single.verticalAlign}
                      onChange={(event) =>
                        update((el) =>
                          el.type === 'table'
                            ? { ...el, verticalAlign: event.target.value as VerticalAlign }
                            : el,
                        )
                      }
                    >
                      <option value="top">Trên</option>
                      <option value="middle">Giữa</option>
                      <option value="bottom">Dưới</option>
                    </select>
                  </label>
                </Section>
              </>
            )}

            <Section title="Hiển thị">
              <label className="field range-field">
                <span>
                  Độ trong suốt <em>{Math.round(single.opacity * 100)}%</em>
                </span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(single.opacity * 100)}
                  onChange={(event) =>
                    update((el) => ({ ...el, opacity: Number(event.target.value) / 100 }))
                  }
                />
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={single.locked}
                  onChange={() =>
                    update((el) => ({ ...el, locked: !el.locked }))
                  }
                />
                <span>Khóa phần tử (không kéo, không xoay)</span>
              </label>
            </Section>
          </>
        )}

        {multiple && (
          <>
            <Section title="Căn chỉnh các phần tử">
              <div className="align-grid">
                <button type="button" onClick={() => onAlign('left')} title="Căn trái">
                  <AlignLeft size={16} />
                  Trái
                </button>
                <button type="button" onClick={() => onAlign('hcenter')} title="Căn giữa ngang">
                  <AlignCenter size={16} />
                  Giữa
                </button>
                <button type="button" onClick={() => onAlign('right')} title="Căn phải">
                  <AlignRight size={16} />
                  Phải
                </button>
                <button type="button" onClick={() => onAlign('top')} title="Căn trên">
                  <ArrowUp size={16} />
                  Trên
                </button>
                <button type="button" onClick={() => onAlign('vcenter')} title="Căn giữa dọc">
                  <AlignCenter size={16} />
                  Giữa dọc
                </button>
                <button type="button" onClick={() => onAlign('bottom')} title="Căn dưới">
                  <ArrowDown size={16} />
                  Dưới
                </button>
              </div>
            </Section>
            <Section title="Trang chứa">
              <label className="field">
                <span>Chuyển tất cả sang trang</span>
                <select value="" onChange={(event) => onMoveToPage(event.target.value)}>
                  <option value="">Chọn trang đích…</option>
                  {doc.pages.map((page, index) => (
                    <option key={page.id} value={page.id}>
                      {page.title || `Trang ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            </Section>
            <Section title="Hiển thị">
              <label className="field range-field">
                <span>
                  Độ trong suốt{' '}
                  <em>{Math.round((selectedElements[0].opacity ?? 1) * 100)}%</em>
                </span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(selectedElements[0].opacity * 100)}
                  onChange={(event) => {
                    const opacity = Number(event.target.value) / 100;
                    selectedElements.forEach((el) =>
                      onUpdateElement(el.id, (current) => ({ ...current, opacity })),
                    );
                  }}
                />
              </label>
              {anyGrouped && (
                <button type="button" className="primary-outline-button" onClick={onUngroup}>
                  <Ungroup size={16} />
                  Bỏ nhóm các phần tử đã chọn
                </button>
              )}
            </Section>
          </>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file && imageTarget) onUploadImageFile(file, imageTarget);
          event.target.value = '';
          setImageTarget(null);
        }}
      />
    </aside>
  );
}
