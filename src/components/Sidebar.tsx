import { useMemo, useRef, useState } from 'react';
import { Group, Layer, Rect, Stage } from 'react-konva';
import {
  AlertTriangle,
  Blocks,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  Circle,
  Columns3,
  Copy,
  Divide,
  Equal,
  Grid3X3,
  Hash,
  Heading1,
  Image as ImageIcon,
  Link2,
  ListOrdered,
  MessageSquareText,
  MoreHorizontal,
  PenLine,
  Pilcrow,
  Plus,
  RectangleHorizontal,
  Rows3,
  Search,
  Shapes,
  SpellCheck,
  Square,
  SquareDashed,
  Table2,
  TextCursorInput,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type { ExamDocument, ExamElement, Page, PresetCategory } from '../types';
import { PAGE_HEIGHT_MM, PAGE_WIDTH_MM } from '../types';
import {
  CATEGORY_LABELS,
  PRESETS,
  type Preset,
  type PresetIcon,
} from '../data/presets';
import { ElementPreview } from './ElementContent';
import { useFontsReady } from '../hooks/useFontsReady';
import { hasOverflow } from '../utils';

const PRESET_ICONS: Record<PresetIcon, typeof Type> = {
  heading: Heading1,
  text: Type,
  paragraph: Pilcrow,
  blank: TextCursorInput,
  dots: MoreHorizontal,
  hash: Hash,
  plus: Plus,
  minus: MoreHorizontal,
  times: X,
  divide: Divide,
  compare: Equal,
  column: ListOrdered,
  story: BookOpen,
  numbers: Grid3X3,
  shapes: Shapes,
  book: BookOpen,
  question: MessageSquareText,
  spell: SpellCheck,
  handwriting: PenLine,
  fill: TextCursorInput,
  link: Link2,
  sentence: MessageSquareText,
  square: Square,
  circle: Circle,
  rect: RectangleHorizontal,
  image: ImageIcon,
  upload: Upload,
  ruled: Rows3,
  grid: Grid3X3,
  fourline: Columns3,
  dashmid: MoreHorizontal,
  blankArea: SquareDashed,
  table: Table2,
  answerTable: Table2,
  mathTable: Table2,
  matchTable: Table2,
};

const CATEGORY_ICONS: Record<PresetCategory, typeof Type> = {
  blocks: Blocks,
  text: Type,
  math: Calculator,
  vietnamese: BookOpen,
  image: ImageIcon,
  lines: Rows3,
  table: Table2,
};

function PageThumbnail({
  page,
  index,
  elements,
  active,
  onSelect,
}: {
  page: Page;
  index: number;
  elements: ExamElement[];
  active: boolean;
  onSelect: () => void;
}) {
  const width = 126;
  const scale = width / PAGE_WIDTH_MM;
  const height = PAGE_HEIGHT_MM * scale;
  const overflowCount = elements.filter(hasOverflow).length;

  return (
    <button
      type="button"
      className={`page-thumbnail${active ? ' is-active' : ''}`}
      onClick={onSelect}
      title={`Chuyển đến ${page.title || `trang ${index + 1}`}`}
    >
      <div className="thumbnail-canvas">
        <Stage width={width} height={height} listening={false} pixelRatio={2}>
          <Layer>
            <Rect width={width} height={height} fill="#ffffff" />
            <Group scaleX={scale} scaleY={scale}>
              {elements.map((element) => (
                <ElementPreview key={element.id} element={element} />
              ))}
            </Group>
          </Layer>
        </Stage>
        {overflowCount > 0 && (
          <span className="thumbnail-warning" title={`${overflowCount} phần tử tràn lề`}>
            <AlertTriangle size={11} />
            {overflowCount}
          </span>
        )}
        <span className="thumbnail-number">{index + 1}</span>
      </div>
      <div className="thumbnail-footer">
        <span>{page.title || `Trang ${index + 1}`}</span>
        <span>{elements.length} phần tử</span>
      </div>
    </button>
  );
}

interface SidebarProps {
  doc: ExamDocument;
  activePageId: string;
  tab: 'library' | 'pages';
  selectedCount: number;
  onTabChange: (tab: 'library' | 'pages') => void;
  onAddPreset: (presetId: string) => void;
  onUploadImage: (file: File) => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage: (pageId: string, direction: -1 | 1) => void;
  onPageBreak: () => void;
}

export function Sidebar({
  doc,
  activePageId,
  tab,
  selectedCount,
  onTabChange,
  onAddPreset,
  onUploadImage,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onPageBreak,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [closedCategories, setClosedCategories] = useState<Set<PresetCategory>>(new Set());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const fontsReady = useFontsReady();

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return PRESETS;
    return PRESETS.filter(
      (preset) =>
        preset.label.toLowerCase().includes(query) ||
        preset.hint.toLowerCase().includes(query) ||
        CATEGORY_LABELS[preset.category].title.toLowerCase().includes(query),
    );
  }, [search]);

  const grouped = useMemo(() => {
    const categories: PresetCategory[] = [
      'blocks',
      'text',
      'math',
      'vietnamese',
      'image',
      'lines',
      'table',
    ];
    return categories
      .map((category) => ({
        category,
        items: filtered.filter((preset) => preset.category === category),
      }))
      .filter((group) => group.items.length > 0);
  }, [filtered]);

  const activePage = doc.pages.find((page) => page.id === activePageId);
  const activeIndex = doc.pages.findIndex((page) => page.id === activePageId);
  const activeElements = doc.elements.filter((element) => element.pageId === activePageId);

  const toggleCategory = (category: PresetCategory) => {
    setClosedCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const handlePresetClick = (preset: Preset) => {
    if (preset.special === 'upload') {
      fileRef.current?.click();
      return;
    }
    onAddPreset(preset.id);
  };

  return (
    <aside className="sidebar-left">
      <div className="sidebar-tabs">
        <button
          type="button"
          className={tab === 'library' ? 'active' : ''}
          onClick={() => onTabChange('library')}
        >
          Thư viện
        </button>
        <button
          type="button"
          className={tab === 'pages' ? 'active' : ''}
          onClick={() => onTabChange('pages')}
        >
          Trang
          <span className="tab-count">{doc.pages.length}</span>
        </button>
      </div>

      {tab === 'library' ? (
        <div className="library-panel">
          <div className="library-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm tiêu đề, phép tính, bảng…"
              aria-label="Tìm kiếm phần tử"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} title="Xóa tìm kiếm">
                <X size={14} />
              </button>
            )}
          </div>
          <p className="library-hint">Kéo thẻ vào giấy hoặc nhấp để thêm vào giữa trang.</p>

          <div className="library-scroll">
            {grouped.map(({ category, items }) => {
              const CategoryIcon = CATEGORY_ICONS[category];
              const isClosed = closedCategories.has(category) && !search;
              return (
                <section className="library-category" key={category}>
                  <button
                    type="button"
                    className="category-header"
                    onClick={() => toggleCategory(category)}
                    aria-expanded={!isClosed}
                  >
                    <span className="category-icon">
                      <CategoryIcon size={16} />
                    </span>
                    <span className="category-titles">
                      <strong>{CATEGORY_LABELS[category].title}</strong>
                      <small>{CATEGORY_LABELS[category].subtitle}</small>
                    </span>
                    <span className="category-count">{items.length}</span>
                    {isClosed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                  </button>
                  {!isClosed && (
                    <div className="preset-grid">
                      {items.map((preset) => {
                        const Icon = PRESET_ICONS[preset.icon];
                        const isUpload = preset.special === 'upload';
                        return (
                          <button
                            type="button"
                            key={preset.id}
                            className={`preset-card${draggingId === preset.id ? ' is-dragging' : ''}${
                              isUpload ? ' upload-card' : ''
                            }`}
                            title={
                              isUpload
                                ? 'Chọn ảnh từ máy tính'
                                : `${preset.label} — kéo vào trang hoặc nhấp để thêm`
                            }
                            draggable={!isUpload}
                            onClick={() => handlePresetClick(preset)}
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = 'copy';
                              event.dataTransfer.setData('application/x-exam-preset', preset.id);
                              event.dataTransfer.setData('text/plain', preset.id);
                              setDraggingId(preset.id);
                            }}
                            onDragEnd={() => setDraggingId(null)}
                          >
                            <span className="preset-icon">
                              <Icon size={18} />
                            </span>
                            <span className="preset-label">{preset.label}</span>
                            <span className="preset-add">
                              <Plus size={12} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
            {!grouped.length && (
              <div className="empty-search">
                <Search size={20} />
                <strong>Không tìm thấy phần tử</strong>
                <span>Thử tìm “bảng”, “tập viết” hoặc “phép cộng”.</span>
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUploadImage(file);
              event.target.value = '';
            }}
          />
        </div>
      ) : (
        <div className="pages-panel">
          <div className="pages-topbar">
            <div>
              <strong>Quản lý trang</strong>
              <span>A4 · 210 × 297 mm</span>
            </div>
            <button type="button" className="icon-button filled" onClick={onAddPage} title="Thêm trang">
              <Plus size={16} />
            </button>
          </div>
          <div className="pages-scroll">
            {doc.pages.map((page, index) => (
              <PageThumbnail
                key={`${page.id}-${fontsReady ? 'ready' : 'loading'}`}
                page={page}
                index={index}
                elements={doc.elements.filter((element) => element.pageId === page.id)}
                active={page.id === activePageId}
                onSelect={() => onSelectPage(page.id)}
              />
            ))}
          </div>
          <div className="pages-actions">
            <div className="page-action-title">
              <span>
                Trang đang chọn: <strong>{activePage?.title || activeIndex + 1}</strong>
              </span>
              <span>{activeElements.length} phần tử</span>
            </div>
            <div className="page-action-grid">
              <button type="button" onClick={() => onDuplicatePage(activePageId)}>
                <Copy size={15} />
                Nhân bản
              </button>
              <button
                type="button"
                onClick={() => onMovePage(activePageId, -1)}
                disabled={activeIndex <= 0}
              >
                <ChevronUp size={15} />
                Lên
              </button>
              <button
                type="button"
                onClick={() => onMovePage(activePageId, 1)}
                disabled={activeIndex >= doc.pages.length - 1}
              >
                <ChevronDown size={15} />
                Xuống
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => onDeletePage(activePageId)}
                disabled={doc.pages.length <= 1}
              >
                <Trash2 size={15} />
                Xóa
              </button>
            </div>
            <button type="button" className="page-break-button" onClick={onPageBreak}>
              <Plus size={15} />
              Ngắt trang mới sau trang này
            </button>
            {selectedCount > 0 && (
              <p className="pages-selection-note">
                Đang chọn {selectedCount} phần tử. Dùng bảng thuộc tính để chuyển sang trang khác.
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
