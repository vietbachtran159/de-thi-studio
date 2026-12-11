import { useEffect, useState } from 'react';
import { Ellipse, Group, Image as KonvaImage, Line, Rect, Shape, Text } from 'react-konva';
import type Konva from 'konva';
import type {
  ExamElement,
  ImageElement,
  PatternElement,
  ShapeElement,
  TableElement,
  TextElement,
} from '../types';
import { PT_TO_MM } from '../types';
import { elementInset, konvaFontStyle, strokeDash } from '../utils';

const imageCache = new Map<string, HTMLImageElement>();
const imageWaiters = new Map<string, Promise<HTMLImageElement>>();

export function loadCanvasImage(src: string): Promise<HTMLImageElement> {
  if (imageCache.has(src)) return Promise.resolve(imageCache.get(src)!);
  if (imageWaiters.has(src)) return imageWaiters.get(src)!;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      imageWaiters.delete(src);
      resolve(img);
    };
    img.onerror = () => {
      imageWaiters.delete(src);
      reject(new Error('Không tải được ảnh'));
    };
    img.src = src;
  });
  imageWaiters.set(src, promise);
  return promise;
}

export function useCanvasImage(src: string | undefined): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(() => (src ? imageCache.get(src) ?? null : null));
  useEffect(() => {
    if (!src) {
      setImage(null);
      return;
    }
    let active = true;
    loadCanvasImage(src)
      .then((img) => {
        if (active) setImage(img);
      })
      .catch(() => {
        if (active) setImage(null);
      });
    return () => {
      active = false;
    };
  }, [src]);
  return image;
}

function HitArea({ width, height }: { width: number; height: number }) {
  return (
    <Rect
      x={0}
      y={0}
      width={Math.max(1, width)}
      height={Math.max(1, height)}
      fill="rgba(15, 23, 42, 0.001)"
    />
  );
}

function TextContent({ element }: { element: TextElement }) {
  const { style } = element;
  const inset = elementInset(style);
  const innerWidth = Math.max(1, element.width - inset * 2);
  const innerHeight = Math.max(1, element.height - inset * 2);

  return (
    <>
      <Text
        x={inset}
        y={inset}
        width={innerWidth}
        height={innerHeight}
        text={element.content}
        fontFamily={style.fontFamily}
        fontSize={style.fontSize * PT_TO_MM}
        fontStyle={konvaFontStyle(style)}
        fill={style.color}
        align={style.align === 'justify' ? 'justify' : style.align}
        verticalAlign={style.verticalAlign}
        lineHeight={style.lineHeight}
        wrap="word"
        letterSpacing={style.letterSpacing * PT_TO_MM}
        textDecoration={style.underline ? 'underline' : ''}
        listening={false}
      />
      <HitArea width={element.width} height={element.height} />
    </>
  );
}

function drawPhotoPlaceholder(ctx: Konva.Context, width: number, height: number, color: string) {
  const cx = width / 2;
  const cy = height / 2 - 2;
  const scale = Math.min(width, height) / 55;
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.45;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(cx - 7 * scale, cy + 5);
  ctx.lineTo(cx + 7 * scale, cy + 5);
  ctx.lineTo(cx + 7 * scale, cy - 6 * scale);
  ctx.lineTo(cx - 7 * scale, cy - 6 * scale);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 3.6 * scale, cy - 2.5 * scale, 1.3 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 6 * scale, cy + 4 * scale);
  ctx.lineTo(cx - 1.5 * scale, cy - 1.5 * scale);
  ctx.lineTo(cx + 3 * scale, cy + 4 * scale);
  ctx.stroke();
}

function ShapeContent({ element }: { element: ShapeElement }) {
  const { width, height } = element;
  const strokeWidth = Math.max(0.15, element.strokeWidth * PT_TO_MM);
  const dash = strokeDash(element.borderStyle);
  const noFill = element.fill === 'transparent' || element.fill === 'none';

  return (
    <>
      {element.shape === 'rect' && (
        <Rect
          width={width}
          height={height}
          fill={noFill ? undefined : element.fill}
          stroke={element.stroke}
          strokeWidth={strokeWidth}
          dash={dash}
          cornerRadius={element.borderRadius}
          listening={false}
        />
      )}
      {element.shape === 'ellipse' && (
        <Ellipse
          x={width / 2}
          y={height / 2}
          radiusX={width / 2}
          radiusY={height / 2}
          fill={noFill ? undefined : element.fill}
          stroke={element.stroke}
          strokeWidth={strokeWidth}
          dash={dash}
          listening={false}
        />
      )}
      {element.shape === 'triangle' && (
        <Line
          points={[width / 2, 0, width, height, 0, height]}
          closed
          fill={noFill ? undefined : element.fill}
          stroke={element.stroke}
          strokeWidth={strokeWidth}
          dash={dash}
          listening={false}
        />
      )}
      {element.shape === 'line' && (
        <Line
          points={[0, height / 2, width, height / 2]}
          stroke={element.stroke}
          strokeWidth={strokeWidth}
          dash={dash}
          listening={false}
        />
      )}
      {element.placeholder === 'photo' && (
        <Shape
          width={width}
          height={height}
          sceneFunc={(ctx) => drawPhotoPlaceholder(ctx, width, height, element.stroke)}
          listening={false}
        />
      )}
      <HitArea width={width} height={height} />
    </>
  );
}

function PatternContent({ element }: { element: PatternElement }) {
  const { width, height, pattern, color, background, gap } = element;
  const strokeWidth = Math.max(0.12, element.strokeWidth * PT_TO_MM);

  return (
    <>
      <Shape
        width={width}
        height={height}
        listening={false}
        sceneFunc={(ctx) => {
          if (background && background !== 'transparent') {
            ctx.fillStyle = background;
            ctx.fillRect(0, 0, width, height);
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = strokeWidth;
          ctx.lineCap = 'round';
          ctx.setLineDash([]);

          if (pattern === 'single') {
            ctx.beginPath();
            ctx.moveTo(0, height - strokeWidth / 2);
            ctx.lineTo(width, height - strokeWidth / 2);
            ctx.stroke();
            return;
          }

          if (pattern === 'blank') {
            ctx.setLineDash([2.2, 1.8]);
            ctx.strokeRect(strokeWidth / 2, strokeWidth / 2, width - strokeWidth, height - strokeWidth);
            ctx.setLineDash([]);
            return;
          }

          if (pattern === 'grid') {
            const step = Math.max(2, gap);
            ctx.beginPath();
            for (let x = 0; x <= width + 0.01; x += step) {
              ctx.moveTo(x, 0);
              ctx.lineTo(x, height);
            }
            for (let y = 0; y <= height + 0.01; y += step) {
              ctx.moveTo(0, y);
              ctx.lineTo(width, y);
            }
            ctx.stroke();
            return;
          }

          if (pattern === 'fourline') {
            const spacing = Math.max(1.6, (gap - 4) / 3);
            const groupHeight = spacing * 3;
            for (let baseY = 0; baseY + groupHeight <= height + 0.01; baseY += gap) {
              ctx.beginPath();
              for (let line = 0; line < 4; line += 1) {
                const y = baseY + line * spacing;
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
              }
              ctx.stroke();
            }
            return;
          }

          if (pattern === 'dashedmid') {
            const step = Math.max(4, gap);
            for (let baseY = step; baseY <= height + 0.01; baseY += step) {
              ctx.beginPath();
              ctx.setLineDash([]);
              ctx.moveTo(0, baseY);
              ctx.lineTo(width, baseY);
              ctx.stroke();
              ctx.beginPath();
              ctx.setLineDash([2.4, 2.4]);
              ctx.moveTo(0, baseY - step / 2);
              ctx.lineTo(width, baseY - step / 2);
              ctx.stroke();
            }
            ctx.setLineDash([]);
            return;
          }

          const step = Math.max(3, gap);
          for (let y = step; y < height - 0.01; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
          }
        }}
      />
      <HitArea width={width} height={height} />
    </>
  );
}

function TableContent({ element }: { element: TableElement }) {
  const { width, height, rows, cols, cells, header } = element;
  const safeRows = Math.max(1, rows);
  const safeCols = Math.max(1, cols);
  const cellWidth = width / safeCols;
  const cellHeight = height / safeRows;
  const strokeWidth = Math.max(0.15, element.strokeWidth * PT_TO_MM);
  const padding = Math.max(0.6, element.cellPadding);
  const fontStyle = element.bold ? 'bold' : 'normal';

  return (
    <>
      {header && (
        <Rect
          width={width}
          height={cellHeight}
          fill={element.headerFill}
          listening={false}
        />
      )}
      {Array.from({ length: safeRows }, (_, row) =>
        Array.from({ length: safeCols }, (_, col) => {
          const value = cells[row]?.[col] ?? '';
          if (!value) return null;
          return (
            <Text
              key={`${row}-${col}`}
              x={col * cellWidth + padding}
              y={row * cellHeight + padding}
              width={Math.max(1, cellWidth - padding * 2)}
              height={Math.max(1, cellHeight - padding * 2)}
              text={value}
              fontFamily={element.fontFamily}
              fontSize={element.fontSize * PT_TO_MM}
              fontStyle={header && row === 0 ? 'bold' : fontStyle}
              fill={element.color}
              align={element.align === 'justify' ? 'left' : element.align}
              verticalAlign={element.verticalAlign}
              wrap="word"
              lineHeight={1.25}
              listening={false}
            />
          );
        }),
      )}
      {Array.from({ length: safeRows + 1 }, (_, row) => (
        <Line
          key={`row-${row}`}
          points={[0, row * cellHeight, width, row * cellHeight]}
          stroke={element.borderColor}
          strokeWidth={strokeWidth}
          listening={false}
        />
      ))}
      {Array.from({ length: safeCols + 1 }, (_, col) => (
        <Line
          key={`col-${col}`}
          points={[col * cellWidth, 0, col * cellWidth, height]}
          stroke={element.borderColor}
          strokeWidth={strokeWidth}
          listening={false}
        />
      ))}
      <HitArea width={width} height={height} />
    </>
  );
}

function ImageContent({ element }: { element: ImageElement }) {
  const image = useCanvasImage(element.src);
  const strokeWidth = Math.max(0.1, element.strokeWidth * PT_TO_MM);
  const dash = strokeDash(element.borderStyle);

  let renderX = 0;
  let renderY = 0;
  let renderWidth = element.width;
  let renderHeight = element.height;
  let crop: { x: number; y: number; width: number; height: number } | undefined;

  if (image && element.fit === 'contain') {
    const ratio = Math.min(element.width / image.width, element.height / image.height);
    renderWidth = image.width * ratio;
    renderHeight = image.height * ratio;
    renderX = (element.width - renderWidth) / 2;
    renderY = (element.height - renderHeight) / 2;
  } else if (image && element.fit === 'cover') {
    const targetRatio = element.width / element.height;
    const imageRatio = image.width / image.height;
    if (imageRatio > targetRatio) {
      const cropWidth = image.height * targetRatio;
      crop = {
        x: (image.width - cropWidth) / 2,
        y: 0,
        width: cropWidth,
        height: image.height,
      };
    } else {
      const cropHeight = image.width / targetRatio;
      crop = {
        x: 0,
        y: (image.height - cropHeight) / 2,
        width: image.width,
        height: cropHeight,
      };
    }
  }

  return (
    <>
      {!image && <Rect width={element.width} height={element.height} fill="#f8fafc" listening={false} />}
      {!image && (
        <Shape
          width={element.width}
          height={element.height}
          sceneFunc={(ctx) => drawPhotoPlaceholder(ctx, element.width, element.height, '#94a3b8')}
          listening={false}
        />
      )}
      {!image && element.width > 24 && element.height > 16 && (
        <Text
          x={1}
          y={element.height / 2 + 3.2}
          width={element.width - 2}
          text="Nhấp đúp để chọn ảnh"
          fontFamily="Be Vietnam Pro"
          fontSize={Math.min(2.4, element.width / 18)}
          fill="#94a3b8"
          align="center"
          listening={false}
        />
      )}
      {image && (
        <KonvaImage
          image={image}
          x={renderX}
          y={renderY}
          width={renderWidth}
          height={renderHeight}
          crop={crop}
          cornerRadius={element.borderRadius}
          listening={false}
        />
      )}
      <Rect
        width={element.width}
        height={element.height}
        stroke={element.stroke}
        strokeWidth={strokeWidth}
        dash={dash}
        cornerRadius={element.borderRadius}
        listening={false}
      />
      <HitArea width={element.width} height={element.height} />
    </>
  );
}

export function ElementContent({ element }: { element: ExamElement }) {
  switch (element.type) {
    case 'text':
      return <TextContent element={element} />;
    case 'shape':
      return <ShapeContent element={element} />;
    case 'pattern':
      return <PatternContent element={element} />;
    case 'table':
      return <TableContent element={element} />;
    case 'image':
      return <ImageContent element={element} />;
    default:
      return null;
  }
}

export function ElementPreview({ element }: { element: ExamElement }) {
  return (
    <Group
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      opacity={element.opacity}
      listening={false}
    >
      <ElementContent element={element} />
    </Group>
  );
}

export const ELEMENT_CONTENT_MEMO = ElementContent;
