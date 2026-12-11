import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import type {
  ExamDocument,
  ExamElement,
  ImageElement,
  TableElement,
  TextElement,
  UIState,
} from './types';
import { PAGE_HEIGHT_MM, PAGE_WIDTH_MM } from './types';
import { createSampleDocument } from './data/sample';
import { PRESET_MAP, instantiatePreset } from './data/presets';
import { EXAM_TEMPLATES } from './data/templates';
import { useDocumentHistory } from './hooks/useDocumentHistory';
import {
  clamp,
  deepClone,
  downloadBlob,
  hasOverflow,
  normalizeImageFile,
  safeFilename,
  uid,
} from './utils';
import { Topbar } from './components/Topbar';
import { Sidebar } from './components/Sidebar';
import { CanvasArea } from './components/CanvasArea';
import { Inspector } from './components/Inspector';
import {
  ConfirmModal,
  ShortcutsModal,
  TableEditorModal,
  TemplateModal,
  TextEditorModal,
} from './components/EditorModals';

const STORAGE_KEY = 'de-thi-studio-document-v1';

function loadDocument(): ExamDocument {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as ExamDocument;
      if (
        parsed &&
        parsed.version === 1 &&
        Array.isArray(parsed.pages) &&
        parsed.pages.length &&
        Array.isArray(parsed.elements)
      ) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupted drafts and open the sample.
  }
  return createSampleDocument();
}

type PositionUpdate = {
  id: string;
  pageId?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
};

type ModalState =
  | { type: 'text'; elementId: string }
  | { type: 'table'; elementId: string }
  | { type: 'shortcuts' }
  | { type: 'template' }
  | { type: 'confirm'; title: string; message: string; confirmLabel: string; action: () => void }
  | null;

type ToastState = { message: string; kind: 'success' | 'error' | 'info' } | null;

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

function applyUpdates(doc: ExamDocument, updates: PositionUpdate[]): ExamDocument {
  if (!updates.length) return doc;
  const map = new Map(updates.map((update) => [update.id, update]));
  let changed = false;
  const elements = doc.elements.map((element) => {
    const update = map.get(element.id);
    if (!update) return element;
    changed = true;
    return {
      ...element,
      ...(update.pageId !== undefined ? { pageId: update.pageId } : {}),
      ...(update.x !== undefined ? { x: update.x } : {}),
      ...(update.y !== undefined ? { y: update.y } : {}),
      ...(update.width !== undefined ? { width: update.width } : {}),
      ...(update.height !== undefined ? { height: update.height } : {}),
      ...(update.rotation !== undefined ? { rotation: update.rotation } : {}),
    };
  });
  return changed ? { ...doc, elements } : doc;
}

function reorder(elements: ExamElement[], ids: string[], order: 'forward' | 'backward' | 'front' | 'back') {
  const selected = new Set(ids);
  const pageId = elements.find((element) => selected.has(element.id))?.pageId;
  if (!pageId) return elements;
  const pageElements = elements.filter((element) => element.pageId === pageId);
  const touched = pageElements.filter((element) => selected.has(element.id));
  const rest = pageElements.filter((element) => !selected.has(element.id));

  let nextPage: ExamElement[];
  if (order === 'front') nextPage = [...rest, ...touched];
  else if (order === 'back') nextPage = [...touched, ...rest];
  else if (order === 'forward') {
    nextPage = [...pageElements];
    for (let i = nextPage.length - 2; i >= 0; i -= 1) {
      if (selected.has(nextPage[i].id) && !selected.has(nextPage[i + 1].id)) {
        const temp = nextPage[i];
        nextPage[i] = nextPage[i + 1];
        nextPage[i + 1] = temp;
      }
    }
  } else {
    nextPage = [...pageElements];
    for (let i = 1; i < nextPage.length; i += 1) {
      if (selected.has(nextPage[i].id) && !selected.has(nextPage[i - 1].id)) {
        const temp = nextPage[i];
        nextPage[i] = nextPage[i - 1];
        nextPage[i - 1] = temp;
      }
    }
  }
  return [...elements.filter((element) => element.pageId !== pageId), ...nextPage];
}

function cloneSelection(
  source: ExamElement[],
  pageId: string,
  offset = 6,
): { elements: ExamElement[]; ids: string[] } {
  const groupMap = new Map<string, string>();
  const ids: string[] = [];
  const elements = source.map((element) => {
    const id = uid();
    ids.push(id);
    let groupId = element.groupId;
    if (groupId) {
      if (!groupMap.has(groupId)) groupMap.set(groupId, uid('grp'));
      groupId = groupMap.get(groupId);
    }
    return {
      ...deepClone(element),
      id,
      pageId,
      x: Number((element.x + offset).toFixed(2)),
      y: Number((element.y + offset).toFixed(2)),
      groupId,
    };
  });
  return { elements, ids };
}

async function imageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error('Tệp ảnh không hợp lệ'));
    image.src = dataUrl;
  });
}

export default function App() {
  const initialDoc = useMemo(loadDocument, []);
  const history = useDocumentHistory(initialDoc);
  const doc = history.doc;
  const [ui, setUi] = useState<UIState>(() => ({
    activePageId: initialDoc.pages[0]?.id ?? '',
    selectedIds: [],
    zoom: 0.8,
    showGrid: true,
    snapGrid: true,
    smartGuides: true,
    sidebarTab: 'library',
  }));
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [exporting, setExporting] = useState(false);
  const [saved, setSaved] = useState(true);
  const [replaceImageTarget, setReplaceImageTarget] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const clipboardRef = useRef<ExamElement[]>([]);
  const toastTimer = useRef<number | null>(null);
  const saveFailedRef = useRef(false);

  const selectedElements = useMemo(
    () => doc.elements.filter((element) => ui.selectedIds.includes(element.id)),
    [doc.elements, ui.selectedIds],
  );
  const overflowCount = useMemo(() => doc.elements.filter(hasOverflow).length, [doc.elements]);
  const activePageIndex = Math.max(0, doc.pages.findIndex((page) => page.id === ui.activePageId));

  const showToast = useCallback((message: string, kind: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, kind });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  useEffect(() => {
    setSaved(false);
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
        setSaved(true);
        saveFailedRef.current = false;
      } catch {
        setSaved(false);
        if (!saveFailedRef.current) {
          saveFailedRef.current = true;
          showToast(
            'Không thể lưu tự động: bộ nhớ trình duyệt đã đầy. Hãy xuất PDF để giữ bản sao.',
            'error',
          );
        }
      }
    }, 550);
    return () => window.clearTimeout(timer);
  }, [doc, showToast]);

  useEffect(() => {
    setUi((current) => {
      const validIds = current.selectedIds.filter((id) =>
        doc.elements.some((element) => element.id === id),
      );
      const activePageId = doc.pages.some((page) => page.id === current.activePageId)
        ? current.activePageId
        : (doc.pages[0]?.id ?? '');
      const idsChanged =
        validIds.length !== current.selectedIds.length ||
        validIds.some((id, index) => id !== current.selectedIds[index]);
      if (!idsChanged && activePageId === current.activePageId) return current;
      return { ...current, selectedIds: validIds, activePageId };
    });
  }, [doc.elements, doc.pages]);

  const setTitle = useCallback(
    (title: string) => {
      history.update((current) => ({ ...current, title }));
    },
    [history],
  );

  const handleSelect = useCallback(
    (ids: string[], pageId: string, mode: 'replace' | 'add' | 'toggle') => {
      setUi((current) => {
        const unique = uniqueIds(ids);
        let selectedIds = current.selectedIds;
        if (mode === 'replace') {
          selectedIds = unique;
        } else if (mode === 'add') {
          selectedIds = uniqueIds([...current.selectedIds, ...unique]);
        } else {
          const allSelected = unique.length > 0 && unique.every((id) => current.selectedIds.includes(id));
          selectedIds = allSelected
            ? current.selectedIds.filter((id) => !unique.includes(id))
            : uniqueIds([...current.selectedIds, ...unique]);
        }
        return {
          ...current,
          selectedIds,
          activePageId: pageId || current.activePageId,
        };
      });
    },
    [],
  );

  const selectIds = useCallback((ids: string[], pageId: string) => {
    setUi((current) => ({ ...current, selectedIds: ids, activePageId: pageId }));
  }, []);

  const focusPage = useCallback((pageId: string) => {
    setUi((current) => ({ ...current, activePageId: pageId }));
  }, []);

  const updateElement = useCallback(
    (id: string, updater: (element: ExamElement) => ExamElement) => {
      history.update((current) => ({
        ...current,
        elements: current.elements.map((element) => (element.id === id ? updater(element) : element)),
      }));
    },
    [history],
  );

  const addElement = useCallback(
    (pageId: string, x: number, y: number, presetId: string) => {
      const preset = PRESET_MAP.get(presetId);
      if (!preset) return;
      const safeX = clamp(x, -40, PAGE_WIDTH_MM + 20);
      const safeY = clamp(y, -40, PAGE_HEIGHT_MM + 20);
      const elements = instantiatePreset(presetId, pageId, safeX, safeY);
      if (!elements.length) return;
      history.update((current) => ({
        ...current,
        elements: [...current.elements, ...elements],
      }));
      selectIds(
        elements.map((element) => element.id),
        pageId,
      );
      setUi((current) => ({ ...current, sidebarTab: 'library' }));
    },
    [history, selectIds],
  );

  const addPresetToCenter = useCallback(
    (presetId: string) => {
      const preset = PRESET_MAP.get(presetId);
      if (!preset) return;
      const pageId = ui.activePageId || doc.pages[0]?.id;
      if (!pageId) return;
      const x = (PAGE_WIDTH_MM - preset.width) / 2;
      const y = Math.max(24, (PAGE_HEIGHT_MM - preset.height) / 2);
      addElement(pageId, x, y, presetId);
      showToast(`Đã thêm “${preset.label}”. Kéo để bố trí lại.`);
    },
    [addElement, doc.pages, showToast, ui.activePageId],
  );

  const handleDropPreset = useCallback(
    (presetId: string, pageId: string, x: number, y: number) => {
      addElement(pageId, x, y, presetId);
    },
    [addElement],
  );

  const previewUpdates = useCallback(
    (updates: PositionUpdate[]) => {
      history.preview((current) => applyUpdates(current, updates));
    },
    [history],
  );

  const commitUpdates = useCallback(
    (baseDoc: ExamDocument, updates: PositionUpdate[]) => {
      const final = applyUpdates(baseDoc, updates);
      history.commitWithBase(baseDoc, final);
    },
    [history],
  );

  const deleteSelection = useCallback(() => {
    if (!ui.selectedIds.length) return;
    const count = ui.selectedIds.length;
    history.update((current) => ({
      ...current,
      elements: current.elements.filter((element) => !ui.selectedIds.includes(element.id)),
    }));
    setUi((current) => ({ ...current, selectedIds: [] }));
    showToast(`Đã xóa ${count} phần tử.`);
  }, [history, showToast, ui.selectedIds]);

  const duplicateSelection = useCallback(() => {
    if (!selectedElements.length) return;
    const pageId = selectedElements[0].pageId;
    const clone = cloneSelection(selectedElements, pageId, 6);
    history.update((current) => ({
      ...current,
      elements: [...current.elements, ...clone.elements],
    }));
    selectIds(clone.ids, pageId);
    showToast(`Đã nhân bản ${clone.ids.length} phần tử.`);
  }, [history, selectIds, selectedElements, showToast]);

  const toggleLock = useCallback(() => {
    if (!selectedElements.length) return;
    const allLocked = selectedElements.every((element) => element.locked);
    history.update((current) => ({
      ...current,
      elements: current.elements.map((element) =>
        ui.selectedIds.includes(element.id) ? { ...element, locked: !allLocked } : element,
      ),
    }));
    showToast(allLocked ? 'Đã mở khóa phần tử.' : 'Đã khóa phần tử.');
  }, [history, selectedElements, showToast, ui.selectedIds]);

  const groupSelection = useCallback(() => {
    if (selectedElements.length < 2) return;
    const groupId = uid('grp');
    history.update((current) => ({
      ...current,
      elements: current.elements.map((element) =>
        ui.selectedIds.includes(element.id) ? { ...element, groupId } : element,
      ),
    }));
    showToast('Đã nhóm các phần tử.');
  }, [history, selectedElements.length, showToast, ui.selectedIds]);

  const ungroupSelection = useCallback(() => {
    const groupIds = new Set(
      selectedElements.map((element) => element.groupId).filter((value): value is string => Boolean(value)),
    );
    if (!groupIds.size) return;
    history.update((current) => ({
      ...current,
      elements: current.elements.map((element) =>
        element.groupId && groupIds.has(element.groupId)
          ? { ...element, groupId: undefined }
          : element,
      ),
    }));
    showToast('Đã bỏ nhóm.');
  }, [history, selectedElements, showToast]);

  const changeZOrder = useCallback(
    (order: 'forward' | 'backward' | 'front' | 'back') => {
      if (!ui.selectedIds.length) return;
      history.update((current) => ({
        ...current,
        elements: reorder(current.elements, ui.selectedIds, order),
      }));
    },
    [history, ui.selectedIds],
  );

  const alignSelection = useCallback(
    (kind: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') => {
      if (selectedElements.length < 2) return;
      const minX = Math.min(...selectedElements.map((element) => element.x));
      const minY = Math.min(...selectedElements.map((element) => element.y));
      const maxX = Math.max(...selectedElements.map((element) => element.x + element.width));
      const maxY = Math.max(...selectedElements.map((element) => element.y + element.height));
      const ids = new Set(ui.selectedIds);
      history.update((current) => ({
        ...current,
        elements: current.elements.map((element) => {
          if (!ids.has(element.id)) return element;
          if (kind === 'left') return { ...element, x: minX };
          if (kind === 'right') return { ...element, x: maxX - element.width };
          if (kind === 'hcenter') return { ...element, x: minX + (maxX - minX - element.width) / 2 };
          if (kind === 'top') return { ...element, y: minY };
          if (kind === 'bottom') return { ...element, y: maxY - element.height };
          return { ...element, y: minY + (maxY - minY - element.height) / 2 };
        }),
      }));
      showToast('Đã căn chỉnh các phần tử.');
    },
    [history, selectedElements, showToast, ui.selectedIds],
  );

  const moveSelectionToPage = useCallback(
    (pageId: string) => {
      if (!pageId || !ui.selectedIds.length) return;
      const ids = new Set(ui.selectedIds);
      history.update((current) => ({
        ...current,
        elements: current.elements.map((element) =>
          ids.has(element.id) ? { ...element, pageId } : element,
        ),
      }));
      focusPage(pageId);
      showToast('Đã chuyển phần tử sang trang mới.');
    },
    [focusPage, history, showToast, ui.selectedIds],
  );

  const clampSelection = useCallback(() => {
    if (!ui.selectedIds.length) return;
    const ids = new Set(ui.selectedIds);
    history.update((current) => ({
      ...current,
      elements: current.elements.map((element) => {
        if (!ids.has(element.id)) return element;
        const width = Math.min(element.width, PAGE_WIDTH_MM);
        const height = Math.min(element.height, PAGE_HEIGHT_MM);
        return {
          ...element,
          width,
          height,
          x: clamp(element.x, 0, PAGE_WIDTH_MM - width),
          y: clamp(element.y, 0, PAGE_HEIGHT_MM - height),
        };
      }),
    }));
    showToast('Đã đưa các phần tử vào trong trang A4.');
  }, [history, showToast, ui.selectedIds]);

  const addPage = useCallback(() => {
    const index = doc.pages.findIndex((page) => page.id === ui.activePageId);
    const newPage = { id: uid('page'), title: `Trang ${doc.pages.length + 1}` };
    history.update((current) => {
      const pages = [...current.pages];
      const insertAt = Math.max(0, index + 1);
      pages.splice(insertAt, 0, newPage);
      return { ...current, pages };
    });
    setUi((current) => ({ ...current, activePageId: newPage.id, selectedIds: [] }));
    showToast('Đã thêm trang A4 mới.');
  }, [doc.pages, history, showToast, ui.activePageId]);

  const duplicatePage = useCallback(
    (pageId: string) => {
      const index = doc.pages.findIndex((page) => page.id === pageId);
      if (index < 0) return;
      const sourceElements = doc.elements.filter((element) => element.pageId === pageId);
      const newPage = { id: uid('page'), title: `${doc.pages[index].title} (bản sao)` };
      const groupMap = new Map<string, string>();
      const clonedElements = sourceElements.map((element) => {
        let groupId = element.groupId;
        if (groupId) {
          if (!groupMap.has(groupId)) groupMap.set(groupId, uid('grp'));
          groupId = groupMap.get(groupId);
        }
        return { ...deepClone(element), id: uid(), pageId: newPage.id, groupId };
      });
      history.update((current) => {
        const pages = [...current.pages];
        pages.splice(index + 1, 0, newPage);
        return { ...current, pages, elements: [...current.elements, ...clonedElements] };
      });
      setUi((current) => ({ ...current, activePageId: newPage.id, selectedIds: [] }));
      showToast('Đã nhân bản trang.');
    },
    [doc.elements, doc.pages, history, showToast],
  );

  const deletePage = useCallback(
    (pageId: string) => {
      if (doc.pages.length <= 1) return;
      const page = doc.pages.find((item) => item.id === pageId);
      const count = doc.elements.filter((element) => element.pageId === pageId).length;
      setModal({
        type: 'confirm',
        title: 'Xóa trang?',
        message: `${page?.title ?? 'Trang'} và ${count} phần tử trên trang sẽ bị xóa. Bạn có thể hoàn tác bằng Ctrl/⌘ + Z.`,
        confirmLabel: 'Xóa trang',
        action: () => {
          const index = doc.pages.findIndex((item) => item.id === pageId);
          history.update((current) => ({
            ...current,
            pages: current.pages.filter((item) => item.id !== pageId),
            elements: current.elements.filter((element) => element.pageId !== pageId),
          }));
          const nextPage = doc.pages[index - 1] ?? doc.pages[index + 1] ?? doc.pages[0];
          setUi((current) => ({
            ...current,
            activePageId: nextPage?.id ?? '',
            selectedIds: [],
          }));
          showToast('Đã xóa trang.');
        },
      });
    },
    [doc.elements, doc.pages, history, showToast],
  );

  const movePage = useCallback(
    (pageId: string, direction: -1 | 1) => {
      const index = doc.pages.findIndex((page) => page.id === pageId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= doc.pages.length) return;
      history.update((current) => {
        const pages = [...current.pages];
        const [page] = pages.splice(index, 1);
        pages.splice(target, 0, page);
        return { ...current, pages };
      });
    },
    [doc.pages, history],
  );

  const selectAllOnPage = useCallback(() => {
    const ids = doc.elements
      .filter((element) => element.pageId === ui.activePageId)
      .map((element) => element.id);
    handleSelect(ids, ui.activePageId, 'replace');
  }, [doc.elements, handleSelect, ui.activePageId]);

  const insertTemplate = useCallback(
    (templateId: string) => {
      const template = EXAM_TEMPLATES.find((item) => item.id === templateId);
      if (!template) return;
      const created = template.create();
      const pageMap = new Map(created.pages.map((page) => [page.id, uid('page')]));
      const pages = created.pages.map((page) => ({ ...page, id: pageMap.get(page.id)! }));
      const elements = created.elements.map((element) => ({
        ...deepClone(element),
        pageId: pageMap.get(element.pageId) ?? element.pageId,
      }));
      const activeIndex = doc.pages.findIndex((page) => page.id === ui.activePageId);
      history.update((current) => {
        const nextPages = [...current.pages];
        nextPages.splice(Math.max(0, activeIndex + 1), 0, ...pages);
        return { ...current, pages: nextPages, elements: [...current.elements, ...elements] };
      });
      setUi((current) => ({
        ...current,
        activePageId: pages[0]?.id ?? current.activePageId,
        selectedIds: [],
      }));
      setModal(null);
      showToast(
        `Đã chèn “${template.name}” (${pages.length} trang). Nhấp đúp khung ảnh để tải ảnh.`,
      );
    },
    [doc.pages, history, showToast, ui.activePageId],
  );

  const nudgeSelection = useCallback(
    (dx: number, dy: number) => {
      const unlocked = selectedElements.filter((element) => !element.locked);
      if (!unlocked.length) return;
      const ids = new Set(unlocked.map((element) => element.id));
      history.update((current) => ({
        ...current,
        elements: current.elements.map((element) =>
          ids.has(element.id)
            ? { ...element, x: Number((element.x + dx).toFixed(2)), y: Number((element.y + dy).toFixed(2)) }
            : element,
        ),
      }));
    },
    [history, selectedElements],
  );

  const copySelection = useCallback(() => {
    if (!selectedElements.length) return;
    clipboardRef.current = selectedElements.map((element) => deepClone(element));
    showToast(`Đã sao chép ${selectedElements.length} phần tử.`);
  }, [selectedElements, showToast]);

  const pasteClipboard = useCallback(() => {
    if (!clipboardRef.current.length) return;
    const pageId = ui.activePageId || doc.pages[0]?.id;
    if (!pageId) return;
    const clone = cloneSelection(clipboardRef.current, pageId, 10);
    history.update((current) => ({
      ...current,
      elements: [...current.elements, ...clone.elements],
    }));
    selectIds(clone.ids, pageId);
    showToast('Đã dán phần tử.');
  }, [doc.pages, history, selectIds, showToast, ui.activePageId]);

  const openEdit = useCallback(
    (element: ExamElement) => {
      if (element.locked) return;
      if (element.type === 'text') {
        setModal({ type: 'text', elementId: element.id });
      } else if (element.type === 'table') {
        setModal({ type: 'table', elementId: element.id });
      } else if (element.type === 'image') {
        setReplaceImageTarget(element.id);
        window.setTimeout(() => imageInputRef.current?.click(), 0);
      } else {
        showToast('Dùng bảng thuộc tính bên phải để thay đổi kiểu hiển thị.', 'info');
      }
    },
    [showToast],
  );

  const handleUploadImage = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await normalizeImageFile(file);
        const selectedFrame =
          ui.selectedIds.length === 1
            ? doc.elements.find(
                (element) =>
                  element.id === ui.selectedIds[0] && element.type === 'image' && !element.src,
              )
            : undefined;
        if (selectedFrame) {
          updateElement(selectedFrame.id, (element) =>
            element.type === 'image' ? { ...element, src: dataUrl } : element,
          );
          showToast('Đã đưa ảnh vào khung đang chọn.');
          return;
        }
        const dims = await imageDimensions(dataUrl);
        const maxWidth = 100;
        const maxHeight = 80;
        const ratio = Math.min(maxWidth / dims.width, maxHeight / dims.height);
        const width = Math.max(20, dims.width * ratio);
        const height = Math.max(20, dims.height * ratio);
        const pageId = ui.activePageId || doc.pages[0]?.id;
        if (!pageId) return;
        const element: ImageElement = {
          id: uid(),
          type: 'image',
          pageId,
          name: file.name.replace(/\.[^.]+$/, '') || 'Hình ảnh',
          x: Number(((PAGE_WIDTH_MM - width) / 2).toFixed(2)),
          y: Number(((PAGE_HEIGHT_MM - height) / 2).toFixed(2)),
          width: Number(width.toFixed(2)),
          height: Number(height.toFixed(2)),
          rotation: 0,
          opacity: 1,
          locked: false,
          src: dataUrl,
          fit: 'contain',
          stroke: '#cbd5e1',
          strokeWidth: 0.5,
          borderStyle: 'solid',
          borderRadius: 2,
        };
        history.update((current) => ({ ...current, elements: [...current.elements, element] }));
        selectIds([element.id], pageId);
        showToast('Đã thêm ảnh vào trang.');
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Không thể thêm ảnh.', 'error');
      }
    },
    [doc.elements, doc.pages, history, selectIds, showToast, ui.activePageId, ui.selectedIds, updateElement],
  );

  const handleReplaceImage = useCallback(
    async (file: File, elementId: string) => {
      try {
        const dataUrl = await normalizeImageFile(file);
        updateElement(elementId, (element) =>
          element.type === 'image' ? { ...element, src: dataUrl } : element,
        );
        showToast('Đã thay ảnh.');
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Không thể thay ảnh.', 'error');
      }
    },
    [showToast, updateElement],
  );

  const handleExport = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      const { exportDocumentPdf } = await import('./pdf/exportPdf');
      const bytes = await exportDocumentPdf(doc);
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
      downloadBlob(blob, `${safeFilename(doc.title)}.pdf`);
      showToast(
        `Đã xuất PDF ${doc.pages.length} trang · ${Math.max(1, Math.round(bytes.byteLength / 1024))} KB.`,
      );
    } catch (error) {
      console.error(error);
      showToast(
        error instanceof Error ? `Xuất PDF thất bại: ${error.message}` : 'Xuất PDF thất bại.',
        'error',
      );
    } finally {
      setExporting(false);
    }
  }, [doc, exporting, showToast]);

  const saveNow = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
      setSaved(true);
      showToast('Đã lưu bản nháp trên thiết bị.');
    } catch {
      showToast('Không thể lưu: bộ nhớ trình duyệt đã đầy.', 'error');
    }
  }, [doc, showToast]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (modal) return;
      const mod = event.metaKey || event.ctrlKey;

      if (isEditing) {
        if (mod && event.key.toLowerCase() === 's') {
          event.preventDefault();
          saveNow();
        }
        return;
      }

      if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveNow();
        return;
      }
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) history.redo();
        else history.undo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        history.redo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (mod && event.key.toLowerCase() === 'c') {
        copySelection();
        return;
      }
      if (mod && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        pasteClipboard();
        return;
      }
      if (mod && event.key.toLowerCase() === 'g') {
        event.preventDefault();
        if (event.shiftKey) ungroupSelection();
        else groupSelection();
        return;
      }
      if (mod && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        selectAllOnPage();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (ui.selectedIds.length) {
          event.preventDefault();
          deleteSelection();
        }
        return;
      }
      if (event.key === 'Escape') {
        setUi((current) => ({ ...current, selectedIds: [] }));
        return;
      }
      if (event.key === '[' || event.key === ']') {
        if (ui.selectedIds.length) {
          event.preventDefault();
          changeZOrder(event.key === ']' ? 'forward' : 'backward');
        }
        return;
      }
      if (event.key.startsWith('Arrow')) {
        if (!selectedElements.length) return;
        event.preventDefault();
        const step = event.shiftKey ? 5 : 1;
        if (event.key === 'ArrowLeft') nudgeSelection(-step, 0);
        else if (event.key === 'ArrowRight') nudgeSelection(step, 0);
        else if (event.key === 'ArrowUp') nudgeSelection(0, -step);
        else if (event.key === 'ArrowDown') nudgeSelection(0, step);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    changeZOrder,
    copySelection,
    deleteSelection,
    duplicateSelection,
    groupSelection,
    history,
    modal,
    nudgeSelection,
    pasteClipboard,
    saveNow,
    selectAllOnPage,
    selectedElements.length,
    ui.selectedIds.length,
    ungroupSelection,
  ]);

  const modalElement = useMemo(() => {
    if (!modal || (modal.type !== 'text' && modal.type !== 'table')) return null;
    return doc.elements.find((element) => element.id === modal.elementId) ?? null;
  }, [doc.elements, modal]);

  return (
    <div className="app-shell">
      <Topbar
        doc={doc}
        activePageNumber={activePageIndex + 1}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        overflowCount={overflowCount}
        exporting={exporting}
        saved={saved}
        onTitleChange={setTitle}
        onUndo={history.undo}
        onRedo={history.redo}
        onExport={handleExport}
        onShowShortcuts={() => setModal({ type: 'shortcuts' })}
        onShowTemplates={() => setModal({ type: 'template' })}
      />

      <div className="workspace">
        <Sidebar
          doc={doc}
          activePageId={ui.activePageId}
          tab={ui.sidebarTab}
          selectedCount={selectedElements.length}
          onTabChange={(tab) => setUi((current) => ({ ...current, sidebarTab: tab }))}
          onAddPreset={addPresetToCenter}
          onUploadImage={handleUploadImage}
          onSelectPage={(pageId) => {
            focusPage(pageId);
            setUi((current) => ({ ...current, selectedIds: [] }));
          }}
          onAddPage={addPage}
          onDuplicatePage={duplicatePage}
          onDeletePage={deletePage}
          onMovePage={movePage}
          onPageBreak={addPage}
        />

        <main className="canvas-main">
          <CanvasArea
            doc={doc}
            selectedIds={ui.selectedIds}
            activePageId={ui.activePageId}
            zoom={ui.zoom}
            showGrid={ui.showGrid}
            snapGrid={ui.snapGrid}
            smartGuides={ui.smartGuides}
            onZoomChange={(zoom) => setUi((current) => ({ ...current, zoom }))}
            onSelect={handleSelect}
            onFocusPage={focusPage}
            onToggleGrid={() => setUi((current) => ({ ...current, showGrid: !current.showGrid }))}
            onToggleSnap={() => setUi((current) => ({ ...current, snapGrid: !current.snapGrid }))}
            onToggleGuides={() =>
              setUi((current) => ({ ...current, smartGuides: !current.smartGuides }))
            }
            onDropPreset={handleDropPreset}
            onPreviewUpdates={previewUpdates}
            onCommitUpdates={commitUpdates}
            onEditElement={openEdit}
          />
        </main>

        <Inspector
          doc={doc}
          selectedElements={selectedElements}
          activePageId={ui.activePageId}
          onUpdateElement={updateElement}
          onDelete={deleteSelection}
          onDuplicate={duplicateSelection}
          onToggleLock={toggleLock}
          onGroup={groupSelection}
          onUngroup={ungroupSelection}
          onZOrder={changeZOrder}
          onAlign={alignSelection}
          onMoveToPage={moveSelectionToPage}
          onClampToPage={clampSelection}
          onEditContent={openEdit}
          onUploadImageFile={handleReplaceImage}
          onShowShortcuts={() => setModal({ type: 'shortcuts' })}
          onDeselect={() => setUi((current) => ({ ...current, selectedIds: [] }))}
        />
      </div>

      {modal?.type === 'text' && modalElement?.type === 'text' && (
        <TextEditorModal
          element={modalElement as TextElement}
          onClose={() => setModal(null)}
          onSave={(content) => {
            updateElement(modalElement.id, (element) =>
              element.type === 'text' ? { ...element, content } : element,
            );
            setModal(null);
            showToast('Đã cập nhật nội dung.');
          }}
        />
      )}

      {modal?.type === 'table' && modalElement?.type === 'table' && (
        <TableEditorModal
          element={modalElement as TableElement}
          onClose={() => setModal(null)}
          onSave={(table) => {
            updateElement(modalElement.id, (element) =>
              element.type === 'table' ? { ...element, ...table } : element,
            );
            setModal(null);
            showToast('Đã cập nhật bảng.');
          }}
        />
      )}

      {modal?.type === 'shortcuts' && <ShortcutsModal onClose={() => setModal(null)} />}

      {modal?.type === 'template' && (
        <TemplateModal onClose={() => setModal(null)} onPick={insertTemplate} />
      )}

      {modal?.type === 'confirm' && (
        <ConfirmModal
          title={modal.title}
          message={modal.message}
          confirmLabel={modal.confirmLabel}
          onCancel={() => setModal(null)}
          onConfirm={() => {
            const action = modal.action;
            setModal(null);
            action();
          }}
        />
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file && replaceImageTarget) void handleReplaceImage(file, replaceImageTarget);
          event.target.value = '';
          setReplaceImageTarget(null);
        }}
      />

      {toast && (
        <div className={`toast toast-${toast.kind}`} role="status">
          {toast.kind === 'success' ? (
            <CheckCircle2 size={17} />
          ) : toast.kind === 'error' ? (
            <AlertCircle size={17} />
          ) : (
            <Info size={17} />
          )}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} title="Đóng">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
