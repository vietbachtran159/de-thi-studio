import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Group, Layer, Line, Rect, Shape, Stage, Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import {
  Grid3X3,
  Magnet,
  Maximize,
  Minus,
  Plus,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import type { ExamDocument, ExamElement, SmartGuide, Viewport } from '../types';
import {
  PAGE_GAP_MM,
  PAGE_HEIGHT_MM,
  PAGE_WIDTH_MM,
  PX_PER_MM,
} from '../types';
import { PRESET_MAP } from '../data/presets';
import { useFontsReady } from '../hooks/useFontsReady';
import { ElementContent } from './ElementContent';
import {
  clamp,
  hasOverflow,
  overlaps,
  unionBounds,
} from '../utils';

const TOP_PAD_MM = 26;
const BOTTOM_PAD_MM = 34;
const PAGE_STEP_MM = PAGE_HEIGHT_MM + PAGE_GAP_MM;
const GRID_MM = 5;

type PositionUpdate = {
  id: string;
  pageId?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
};

interface CanvasAreaProps {
  doc: ExamDocument;
  selectedIds: string[];
  activePageId: string;
  zoom: number;
  showGrid: boolean;
  snapGrid: boolean;
  smartGuides: boolean;
  onZoomChange: (zoom: number) => void;
  onSelect: (ids: string[], pageId: string, mode: 'replace' | 'add' | 'toggle') => void;
  onFocusPage: (pageId: string) => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleGuides: () => void;
  onDropPreset: (presetId: string, pageId: string, x: number, y: number) => void;
  onPreviewUpdates: (updates: PositionUpdate[]) => void;
  onCommitUpdates: (baseDoc: ExamDocument, updates: PositionUpdate[]) => void;
  onEditElement: (element: ExamElement) => void;
}

interface DragState {
  baseDoc: ExamDocument;
  pageId: string;
  startPositions: Record<string, { x: number; y: number }>;
  activeId: string;
  startBounds: Viewport;
  pageIndex: number;
  moved: boolean;
  selectionIds: string[];
}

interface MarqueeState {
  pageId: string;
  pageIndex: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  additive: boolean;
}

export function CanvasArea({
  doc,
  selectedIds,
  activePageId,
  zoom,
  showGrid,
  snapGrid,
  smartGuides,
  onZoomChange,
  onSelect,
  onFocusPage,
  onToggleGrid,
  onToggleSnap,
  onToggleGuides,
  onDropPreset,
  onPreviewUpdates,
  onCommitUpdates,
  onEditElement,
}: CanvasAreaProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const overlayLayerRef = useRef<Konva.Layer | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const nodeRefs = useRef<Record<string, Konva.Group>>({});
  const dragRef = useRef<DragState | null>(null);
  const docRef = useRef(doc);
  const selectedRef = useRef(selectedIds);
  const [viewport, setViewport] = useState({ width: 900, height: 700 });
  const [guides, setGuides] = useState<SmartGuide | null>(null);
  const [marquee, setMarquee] = useState<MarqueeState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const autoFitted = useRef(false);
  const lastActivePage = useRef(activePageId);
  const [isDragOver, setIsDragOver] = useState(false);
  const fontsReady = useFontsReady();

  docRef.current = doc;
  selectedRef.current = selectedIds;
  marqueeRef.current = marquee;

  const scale = zoom * PX_PER_MM;
  const pagePixelWidth = PAGE_WIDTH_MM * scale;
  const stageWidth = Math.max(viewport.width, pagePixelWidth + 96);
  const stageHeight =
    (TOP_PAD_MM +
      doc.pages.length * PAGE_HEIGHT_MM +
      Math.max(0, doc.pages.length - 1) * PAGE_GAP_MM +
      BOTTOM_PAD_MM) *
    scale;
  const contentX = (stageWidth - pagePixelWidth) / 2;

  const elementsByPage = useMemo(() => {
    const map = new Map<string, ExamElement[]>();
    for (const page of doc.pages) map.set(page.id, []);
    for (const el of doc.elements) {
      map.get(el.pageId)?.push(el);
    }
    return map;
  }, [doc.elements, doc.pages]);

  const selectedElements = useMemo(
    () => doc.elements.filter((el) => selectedIds.includes(el.id)),
    [doc.elements, selectedIds],
  );

  const pageTop = useCallback((index: number) => TOP_PAD_MM + index * PAGE_STEP_MM, []);
  const pageIndexById = useCallback(
    (pageId: string) => Math.max(0, doc.pages.findIndex((page) => page.id === pageId)),
    [doc.pages],
  );

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const update = () => {
      setViewport({ width: node.clientWidth, height: node.clientHeight });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!autoFitted.current && viewport.width > 200) {
      autoFitted.current = true;
      const fitted = clamp((viewport.width - 64) / (PAGE_WIDTH_MM * PX_PER_MM), 0.35, 1.3);
      onZoomChange(Number(fitted.toFixed(2)));
    }
  }, [viewport.width, onZoomChange]);

  useEffect(() => {
    if (lastActivePage.current === activePageId) return;
    lastActivePage.current = activePageId;
    const container = scrollRef.current;
    if (!container) return;
    const index = pageIndexById(activePageId);
    const top = pageTop(index) * scale;
    const bottom = top + PAGE_HEIGHT_MM * scale;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;
    if (top < viewTop + 20 || bottom > viewBottom - 20) {
      container.scrollTo({
        top: Math.max(0, top - 36),
        behavior: 'smooth',
      });
    }
  }, [activePageId, pageIndexById, pageTop, scale]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handler = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      onZoomChange(Number(clamp(zoom * (direction > 0 ? 1.1 : 0.9), 0.3, 1.9).toFixed(2)));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [zoom, onZoomChange]);

  const syncTransformer = useCallback(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    const nodes = selectedRef.current
      .filter((id) => {
        const element = docRef.current.elements.find((item) => item.id === id);
        return element && !element.locked;
      })
      .map((id) => nodeRefs.current[id])
      .filter((node): node is Konva.Group => Boolean(node));
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, []);

  useEffect(() => {
    if (dragRef.current) return;
    syncTransformer();
  }, [doc.elements, selectedIds, zoom, syncTransformer]);

  useEffect(() => {
    if (fontsReady) stageRef.current?.batchDraw();
  }, [fontsReady]);

  const expandGroup = useCallback(
    (element: ExamElement): string[] => {
      if (!element.groupId) return [element.id];
      return docRef.current.elements
        .filter((el) => el.pageId === element.pageId && el.groupId === element.groupId)
        .map((el) => el.id);
    },
    [],
  );

  const handleElementPointerDown = useCallback(
    (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>, element: ExamElement) => {
      event.cancelBubble = true;
      if (event.evt instanceof MouseEvent && event.evt.button !== 0) return;
      const additive = Boolean((event.evt as MouseEvent).shiftKey);
      const ids = expandGroup(element);
      onSelect(ids, element.pageId, additive ? 'toggle' : 'replace');
    },
    [expandGroup, onSelect],
  );

  const beginDrag = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>, element: ExamElement) => {
      if (element.locked) return;
      if (dragRef.current) return;
      const currentNode = event.target as Konva.Group;
      const isAlreadySelected = selectedRef.current.includes(element.id);
      const ids = isAlreadySelected
        ? selectedRef.current.filter((id) => {
            const el = docRef.current.elements.find((item) => item.id === id);
            return el && el.pageId === element.pageId && !el.locked;
          })
        : expandGroup(element).filter((id) => {
            const el = docRef.current.elements.find((item) => item.id === id);
            return el && !el.locked;
          });

      if (!isAlreadySelected) {
        onSelect(expandGroup(element), element.pageId, 'replace');
      }

      const selected = docRef.current.elements.filter(
        (el) => ids.includes(el.id) && el.pageId === element.pageId && !el.locked,
      );
      const startPositions: Record<string, { x: number; y: number }> = {};
      selected.forEach((el) => {
        startPositions[el.id] = { x: el.x, y: el.y };
      });
      const bounds = unionBounds(selected);
      if (!bounds) return;
      const index = pageIndexById(element.pageId);
      dragRef.current = {
        baseDoc: docRef.current,
        pageId: element.pageId,
        startPositions,
        activeId: element.id,
        startBounds: bounds,
        pageIndex: index,
        moved: false,
        selectionIds: ids,
      };
      currentNode.moveToTop();
      // Transformer proxies drags of every selected node; detach it while we
      // move the selection ourselves so the nodes don't fight over positions.
      const tr = transformerRef.current;
      if (tr) {
        tr.nodes([]);
        tr.visible(false);
      }
    },
    [expandGroup, onSelect, pageIndexById],
  );

  const getSmartSnap = useCallback(
    (
      bounds: Viewport,
      pageId: string,
      selectedSet: Set<string>,
    ): { dx: number; dy: number; guides: SmartGuide | null } => {
      const threshold = Math.max(0.7, 8 / scale);
      const pageElements = elementsByPage.get(pageId) ?? [];
      const others = pageElements.filter((el) => !selectedSet.has(el.id));
      const xCandidates = [0, 15, PAGE_WIDTH_MM / 2, PAGE_WIDTH_MM - 15, PAGE_WIDTH_MM];
      const yCandidates = [0, 15, PAGE_HEIGHT_MM / 2, PAGE_HEIGHT_MM - 15, PAGE_HEIGHT_MM];
      others.forEach((el) => {
        xCandidates.push(el.x, el.x + el.width / 2, el.x + el.width);
        yCandidates.push(el.y, el.y + el.height / 2, el.y + el.height);
      });
      const boxX = [bounds.x, bounds.x + bounds.width / 2, bounds.x + bounds.width];
      const boxY = [bounds.y, bounds.y + bounds.height / 2, bounds.y + bounds.height];

      let bestX: { diff: number; guide: number } | null = null;
      let bestY: { diff: number; guide: number } | null = null;

      if (smartGuides) {
        for (const candidate of xCandidates) {
          for (const line of boxX) {
            const diff = candidate - line;
            if (Math.abs(diff) <= threshold && (!bestX || Math.abs(diff) < Math.abs(bestX.diff))) {
              bestX = { diff, guide: candidate };
            }
          }
        }
        for (const candidate of yCandidates) {
          for (const line of boxY) {
            const diff = candidate - line;
            if (Math.abs(diff) <= threshold && (!bestY || Math.abs(diff) < Math.abs(bestY.diff))) {
              bestY = { diff, guide: candidate };
            }
          }
        }
      }

      let dx = bestX?.diff ?? 0;
      let dy = bestY?.diff ?? 0;

      if (!bestX && snapGrid) {
        dx = Math.round(bounds.x / GRID_MM) * GRID_MM - bounds.x;
      }
      if (!bestY && snapGrid) {
        dy = Math.round(bounds.y / GRID_MM) * GRID_MM - bounds.y;
      }

      !bestX && snapGrid && Math.abs(dx) > 0.001
        ? (bestX = { diff: dx, guide: Math.round(bounds.x / GRID_MM) * GRID_MM })
        : null;

      const guideX = bestX && smartGuides ? bestX.guide : undefined;
      const guideY = bestY && smartGuides ? bestY.guide : undefined;
      return {
        dx,
        dy,
        guides:
          guideX !== undefined || guideY !== undefined
            ? { pageId, x: guideX, y: guideY }
            : null,
      };
    },
    [elementsByPage, scale, smartGuides, snapGrid],
  );

  const moveDrag = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (event.target.id() !== drag.activeId) return;
      const node = event.target as Konva.Group;
      const activeStart = drag.startPositions[drag.activeId];
      if (!activeStart) return;
      const rawDx = node.x() - activeStart.x;
      const rawDy = node.y() - activeStart.y;
      const bounds: Viewport = {
        ...drag.startBounds,
        x: drag.startBounds.x + rawDx,
        y: drag.startBounds.y + rawDy,
      };
      const selectedSet = new Set(drag.selectionIds);
      const snap = getSmartSnap(bounds, drag.pageId, selectedSet);
      const dx = rawDx + snap.dx;
      const dy = rawDy + snap.dy;

      Object.entries(drag.startPositions).forEach(([id, start]) => {
        const target = nodeRefs.current[id];
        if (target) target.position({ x: start.x + dx, y: start.y + dy });
      });
      drag.moved = drag.moved || Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001;
      setGuides(snap.guides);

      const updates: PositionUpdate[] = drag.selectionIds
        .filter((id) => drag.startPositions[id])
        .map((id) => ({
          id,
          x: Number((drag.startPositions[id].x + dx).toFixed(2)),
          y: Number((drag.startPositions[id].y + dy).toFixed(2)),
        }));
      onPreviewUpdates(updates);
    },
    [getSmartSnap, onPreviewUpdates],
  );

  const endDrag = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (event.target.id() !== drag.activeId) return;
      dragRef.current = null;
      setGuides(null);
      const tr = transformerRef.current;
      if (tr) {
        tr.visible(true);
        syncTransformer();
      }

      const activeNode = nodeRefs.current[drag.activeId];
      const activeStart = drag.startPositions[drag.activeId];
      if (!activeNode || !activeStart) return;
      const activeElement = drag.baseDoc.elements.find((el) => el.id === drag.activeId);
      if (!activeElement || !drag.moved) return;

      const centerWorldY =
        pageTop(drag.pageIndex) + activeNode.y() + activeElement.height / 2;
      let targetIndex = drag.pageIndex;
      let bestDistance = Number.POSITIVE_INFINITY;
      docRef.current.pages.forEach((_, index) => {
        const center = pageTop(index) + PAGE_HEIGHT_MM / 2;
        const distance = Math.abs(centerWorldY - center);
        if (distance < bestDistance) {
          bestDistance = distance;
          targetIndex = index;
        }
      });
      const targetPage = docRef.current.pages[targetIndex];
      const pageDelta = (targetIndex - drag.pageIndex) * PAGE_STEP_MM;

      const updates: PositionUpdate[] = drag.selectionIds
        .filter((id) => drag.startPositions[id])
        .map((id) => {
          const node = nodeRefs.current[id];
          const x = node ? node.x() : drag.startPositions[id].x;
          const y = node ? node.y() : drag.startPositions[id].y;
          return {
            id,
            pageId: targetPage.id,
            x: Number(x.toFixed(2)),
            y: Number((y - pageDelta).toFixed(2)),
          };
        });

      onCommitUpdates(drag.baseDoc, updates);
      if (targetPage.id !== drag.pageId) {
        onFocusPage(targetPage.id);
      }
    },
    [onCommitUpdates, onFocusPage, pageTop, syncTransformer],
  );

  const handleTransformEnd = useCallback(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    const nodes = tr.nodes() as Konva.Group[];
    if (!nodes.length) return;
    const base = docRef.current;
    const updates: PositionUpdate[] = [];
    nodes.forEach((node) => {
      const id = node.id();
      const baseEl = base.elements.find((el) => el.id === id);
      if (!baseEl) return;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      const width = Math.max(3, baseEl.width * scaleX);
      const height = Math.max(2, baseEl.height * scaleY);
      updates.push({
        id,
        x: Number(node.x().toFixed(2)),
        y: Number(node.y().toFixed(2)),
        width: Number(width.toFixed(2)),
        height: Number(height.toFixed(2)),
        rotation: Number(node.rotation().toFixed(2)),
      });
      node.scaleX(1);
      node.scaleY(1);
    });
    if (updates.length) onCommitUpdates(base, updates);
  }, [onCommitUpdates]);

  const handlePageMouseDown = useCallback(
    (
      event: Konva.KonvaEventObject<MouseEvent>,
      pageId: string,
      pageIndex: number,
      background: Konva.Rect,
    ) => {
      if (event.evt.button !== 0) return;
      if (event.target !== background) return;
      event.cancelBubble = true;
      const page = background.getParent();
      const pointer = page?.getRelativePointerPosition();
      if (!pointer) return;
      const additive = event.evt.shiftKey;
      onFocusPage(pageId);
      if (!additive) onSelect([], pageId, 'replace');
      const next: MarqueeState = {
        pageId,
        pageIndex,
        startX: pointer.x,
        startY: pointer.y,
        x: pointer.x,
        y: pointer.y,
        width: 0,
        height: 0,
        additive,
      };
      setMarquee(next);
      marqueeRef.current = next;
    },
    [onFocusPage, onSelect],
  );

  const handleStageMouseMove = useCallback(() => {
    const active = marqueeRef.current;
    const stage = stageRef.current;
    if (!active || !stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const x = (pointer.x - contentX) / scale;
    const y = pointer.y / scale - pageTop(active.pageIndex);
    const next: MarqueeState = {
      ...active,
      x,
      y,
      width: Math.abs(x - active.startX),
      height: Math.abs(y - active.startY),
    };
    setMarquee(next);
    marqueeRef.current = next;
  }, [contentX, scale, pageTop]);

  const handleStageMouseUp = useCallback(() => {
    const active = marqueeRef.current;
    if (!active) return;
    setMarquee(null);
    marqueeRef.current = null;
    const left = Math.min(active.startX, active.startX + (active.x - active.startX));
    const top = Math.min(active.startY, active.startY + (active.y - active.startY));
    const box = {
      x: Math.min(active.startX, active.x),
      y: Math.min(active.startY, active.y),
      width: Math.abs(active.width),
      height: Math.abs(active.height),
    };
    void left;
    void top;
    if (box.width < 1 && box.height < 1) return;
    const pageElements = elementsByPage.get(active.pageId) ?? [];
    const hitIds = new Set<string>();
    pageElements.forEach((el) => {
      if (overlaps(box, { x: el.x, y: el.y, width: el.width, height: el.height })) {
        expandGroup(el).forEach((id) => hitIds.add(id));
      }
    });
    if (!hitIds.size && !active.additive) {
      onSelect([], active.pageId, 'replace');
      return;
    }
    if (hitIds.size) {
      onSelect([...hitIds], active.pageId, active.additive ? 'add' : 'replace');
    }
  }, [elementsByPage, expandGroup, onSelect]);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragOver(false);
      const presetId = event.dataTransfer.getData('application/x-exam-preset');
      if (!presetId) return;
      const preset = PRESET_MAP.get(presetId);
      const stage = stageRef.current;
      if (!preset || !stage) return;
      const rect = stage.container().getBoundingClientRect();
      const x = (event.clientX - rect.left - contentX) / scale;
      const worldY = (event.clientY - rect.top) / scale;
      const rawIndex = Math.floor((worldY - TOP_PAD_MM) / PAGE_STEP_MM);
      let index = clamp(rawIndex, 0, doc.pages.length - 1);
      const localTop = pageTop(index);
      const localBottom = localTop + PAGE_HEIGHT_MM;
      if (worldY < localTop || worldY > localBottom) {
        const distances = doc.pages.map((_, i) => {
          const center = pageTop(i) + PAGE_HEIGHT_MM / 2;
          return Math.abs(center - worldY);
        });
        index = distances.indexOf(Math.min(...distances));
      }
      if (x < -10 || x > PAGE_WIDTH_MM + 10) return;
      const pageId = doc.pages[index]?.id;
      if (!pageId) return;
      onDropPreset(
        presetId,
        pageId,
        Number((x - preset.width / 2).toFixed(1)),
        Number((worldY - pageTop(index) - preset.height / 2).toFixed(1)),
      );
      onFocusPage(pageId);
    },
    [contentX, doc.pages, onDropPreset, onFocusPage, pageTop, scale],
  );

  const zoomBy = (factor: number) => {
    onZoomChange(Number(clamp(zoom * factor, 0.3, 1.9).toFixed(2)));
  };

  const fitPage = () => {
    const fitted = clamp((viewport.width - 64) / (PAGE_WIDTH_MM * PX_PER_MM), 0.3, 1.9);
    onZoomChange(Number(fitted.toFixed(2)));
  };

  const activePageIndex = pageIndexById(activePageId);
  const marqueePageIndex = marquee ? pageIndexById(marquee.pageId) : 0;

  return (
    <div className={`canvas-column${isDragOver ? ' is-dragover' : ''}`}>
      <div className="canvas-help">
        <Sparkles size={15} />
        <span>Kéo phần tử từ thư viện, thả trực tiếp lên giấy A4</span>
      </div>

      <div className="canvas-display-controls">
        <button
          type="button"
          className={`canvas-toggle${showGrid ? ' active' : ''}`}
          onClick={onToggleGrid}
          title="Hiện / ẩn lưới"
        >
          <Grid3X3 size={15} />
          <span>Lưới</span>
        </button>
        <button
          type="button"
          className={`canvas-toggle${snapGrid ? ' active' : ''}`}
          onClick={onToggleSnap}
          title="Bật / tắt hít lưới 5 mm"
        >
          <Magnet size={15} />
          <span>Hít lưới</span>
        </button>
        <button
          type="button"
          className={`canvas-toggle${smartGuides ? ' active' : ''}`}
          onClick={onToggleGuides}
          title="Bật / tắt gợi ý căn chỉnh"
        >
          <ScanLine size={15} />
          <span>Căn chỉnh</span>
        </button>
      </div>

      <div
        ref={scrollRef}
        className="canvas-scroll"
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
          if (!isDragOver) setIsDragOver(true);
        }}
        onDragLeave={(event) => {
          if (event.currentTarget === event.target) setIsDragOver(false);
        }}
        onDrop={handleDrop}
      >
        <div className="stage-shell" style={{ width: stageWidth, height: stageHeight }}>
          <Stage
            ref={stageRef}
            width={stageWidth}
            height={stageHeight}
            onMouseMove={handleStageMouseMove}
            onMouseUp={handleStageMouseUp}
            onMouseDown={(event) => {
              if (event.target === event.target.getStage()) {
                onSelect([], activePageId, 'replace');
              }
            }}
          >
            <Layer>
              <Group key={fontsReady ? 'content-fonts' : 'content-fallback'} x={contentX} scaleX={scale} scaleY={scale}>
                {doc.pages.map((page, index) => {
                  const top = pageTop(index);
                  const isActive = page.id === activePageId;
                  return (
                    <Group key={`bg-${page.id}`} y={top}>
                      <Rect
                        x={-1}
                        y={-1}
                        width={PAGE_WIDTH_MM + 2}
                        height={PAGE_HEIGHT_MM + 2}
                        fill="#ffffff"
                        stroke={isActive ? '#c7d2fe' : '#e2e8f0'}
                        strokeWidth={0.3}
                        shadowColor="#334155"
                        shadowBlur={isActive ? 22 : 12}
                        shadowOpacity={isActive ? 0.2 : 0.12}
                        shadowOffsetY={2}
                        cornerRadius={0.6}
                        name="page-bg"
                        onMouseDown={(event) =>
                          handlePageMouseDown(event, page.id, index, event.target as Konva.Rect)
                        }
                      />
                      {showGrid && (
                        <Shape
                          width={PAGE_WIDTH_MM}
                          height={PAGE_HEIGHT_MM}
                          listening={false}
                          sceneFunc={(ctx) => {
                            ctx.strokeStyle = 'rgba(99, 102, 241, 0.10)';
                            ctx.lineWidth = 0.12;
                            ctx.beginPath();
                            for (let x = GRID_MM; x < PAGE_WIDTH_MM; x += GRID_MM) {
                              ctx.moveTo(x, 0);
                              ctx.lineTo(x, PAGE_HEIGHT_MM);
                            }
                            for (let y = GRID_MM; y < PAGE_HEIGHT_MM; y += GRID_MM) {
                              ctx.moveTo(0, y);
                              ctx.lineTo(PAGE_WIDTH_MM, y);
                            }
                            ctx.stroke();
                          }}
                        />
                      )}
                    </Group>
                  );
                })}

                {doc.pages.map((page, index) => {
                  const pageElements = elementsByPage.get(page.id) ?? [];
                  return (
                    <Group key={`elements-${page.id}`} y={pageTop(index)}>
                      {pageElements.map((element) => (
                        <Group
                          key={element.id}
                          id={element.id}
                          x={element.x}
                          y={element.y}
                          rotation={element.rotation}
                          opacity={element.opacity}
                          draggable={!element.locked}
                          name="element-node"
                          onMouseDown={(event) => handleElementPointerDown(event, element)}
                          onDblClick={(event) => {
                            event.cancelBubble = true;
                            if (!element.locked) onEditElement(element);
                          }}
                          onDragStart={(event) => beginDrag(event, element)}
                          onDragMove={moveDrag}
                          onDragEnd={endDrag}
                          onMouseEnter={() => {
                            const container = stageRef.current?.container();
                            if (container) container.style.cursor = element.locked ? 'default' : 'move';
                          }}
                          onMouseLeave={() => {
                            const container = stageRef.current?.container();
                            if (container) container.style.cursor = 'default';
                          }}
                          ref={(node) => {
                            if (node) nodeRefs.current[element.id] = node;
                            else delete nodeRefs.current[element.id];
                          }}
                        >
                          <ElementContent element={element} />
                        </Group>
                      ))}
                    </Group>
                  );
                })}

                {doc.pages.map((page, index) => {
                  const pageElements = elementsByPage.get(page.id) ?? [];
                  const overflowCount = pageElements.filter(hasOverflow).length;
                  const isActive = page.id === activePageId;
                  return (
                    <Group key={`meta-${page.id}`} y={pageTop(index)}>
                      <Text
                        x={0}
                        y={PAGE_HEIGHT_MM + 9}
                        width={PAGE_WIDTH_MM}
                        text={page.title || `Trang ${index + 1}`}
                        fontSize={3.1}
                        fontFamily="Be Vietnam Pro"
                        fill={isActive ? '#4f46e5' : '#94a3b8'}
                        align="center"
                        listening={false}
                      />
                      {overflowCount > 0 && (
                        <Text
                          x={0}
                          y={-9}
                          width={PAGE_WIDTH_MM}
                          text={`${overflowCount} phần tử nằm ngoài vùng giấy`}
                          fontSize={2.7}
                          fontFamily="Be Vietnam Pro"
                          fill="#dc2626"
                          align="right"
                          listening={false}
                        />
                      )}
                    </Group>
                  );
                })}
              </Group>
            </Layer>

            <Layer ref={overlayLayerRef}>
              <Group x={contentX} scaleX={scale} scaleY={scale}>
                {guides && (
                  <>
                    {guides.x !== undefined && (
                      <Line
                        points={[
                          guides.x,
                          pageTop(pageIndexById(guides.pageId)),
                          guides.x,
                          pageTop(pageIndexById(guides.pageId)) + PAGE_HEIGHT_MM,
                        ]}
                        stroke="#ec4899"
                        strokeWidth={0.28}
                        dash={[2, 1.6]}
                        listening={false}
                      />
                    )}
                    {guides.y !== undefined && (
                      <Line
                        points={[
                          0,
                          pageTop(pageIndexById(guides.pageId)) + guides.y,
                          PAGE_WIDTH_MM,
                          pageTop(pageIndexById(guides.pageId)) + guides.y,
                        ]}
                        stroke="#ec4899"
                        strokeWidth={0.28}
                        dash={[2, 1.6]}
                        listening={false}
                      />
                    )}
                  </>
                )}
                {selectedElements
                  .filter((element) => element.locked)
                  .map((element) => (
                    <Rect
                      key={`locked-${element.id}`}
                      x={element.x}
                      y={element.y}
                      width={element.width}
                      height={element.height}
                      rotation={element.rotation}
                      offsetX={0}
                      offsetY={0}
                      stroke="#f59e0b"
                      strokeWidth={0.35}
                      dash={[2, 1.5]}
                      listening={false}
                    />
                  ))}
                {marquee && (
                  <Rect
                    x={Math.min(marquee.startX, marquee.x)}
                    y={pageTop(marqueePageIndex) + Math.min(marquee.startY, marquee.y)}
                    width={Math.abs(marquee.x - marquee.startX)}
                    height={Math.abs(marquee.y - marquee.startY)}
                    fill="rgba(79, 70, 229, 0.08)"
                    stroke="#6366f1"
                    strokeWidth={0.3}
                    dash={[2, 1.4]}
                    listening={false}
                  />
                )}
              </Group>
              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio={false}
                rotateAnchorOffset={22}
                anchorSize={9}
                anchorCornerRadius={5}
                anchorStroke="#4f46e5"
                anchorFill="#ffffff"
                anchorStrokeWidth={1.5}
                borderStroke="#4f46e5"
                borderStrokeWidth={1.4}
                borderDash={[4, 3]}
                padding={2}
                enabledAnchors={[
                  'top-left',
                  'top-center',
                  'top-right',
                  'middle-left',
                  'middle-right',
                  'bottom-left',
                  'bottom-center',
                  'bottom-right',
                ]}
                onTransformEnd={handleTransformEnd}
                onTransformStart={() => {
                  setGuides(null);
                }}
                boundBoxFunc={(oldBox, newBox) => {
                  if (newBox.width < 5 || newBox.height < 3) return oldBox;
                  return newBox;
                }}
              />
            </Layer>
          </Stage>
          {isDragOver && (
            <div className="drop-overlay">
              <div className="drop-overlay-card">
                <Plus size={20} />
                Thả để đặt vào trang
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="canvas-zoom">
        <button type="button" onClick={() => zoomBy(0.9)} title="Thu nhỏ">
          <Minus size={16} />
        </button>
        <button
          type="button"
          className="zoom-value"
          title="Đưa về 100%"
          onClick={() => onZoomChange(1)}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" onClick={() => zoomBy(1.1)} title="Phóng to">
          <Plus size={16} />
        </button>
        <span className="zoom-separator" />
        <button type="button" onClick={fitPage} title="Vừa khung">
          <Maximize size={16} />
        </button>
      </div>
    </div>
  );
}
