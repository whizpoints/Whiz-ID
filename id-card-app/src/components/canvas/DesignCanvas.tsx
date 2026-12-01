import { Stage, Layer, Rect, Text, Transformer, Image as KonvaImage, Group, Line, Arrow, Path as KonvaPath } from 'react-konva';
import {
  useDesignStore,
  createUniqueId,
  type DesignNode,
  type ImageNode,
  type TextNode,
  type IconNode,
  type BarcodeNode,
  type ShapeNode,
  type LineNode,
} from '@/store/useDesignStore';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import type { KonvaEventObject } from 'konva/lib/Node';
import { Rulers, RULER_THICKNESS } from './Rulers';
import { detectFaceRegion, calculateIdCardCrop, type CropCoordinates } from '@/services/smartPhotoService';
import { renderBarcodePreviewCanvas } from '@/services/barcodeService';

const PIXELS_PER_MM = 4;
const MIN_SCALE = 0.1;
const MAX_SCALE = 10;

function computeCanvasAutoFitFontSize(node: TextNode): number {
  const baseSize = node.fontSize || 16;
  if (!node.autoFit || typeof document === 'undefined') return baseSize;
  const pad = node.padding ?? 4;
  const maxW = Math.max(8, node.width - pad * 2);
  const maxH = Math.max(8, node.height - pad * 2);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return baseSize;

  const fontStyle = (node.bold && node.italic ? 'bold italic' : node.bold ? 'bold' : node.italic ? 'italic' : '').trim();
  const fontFamily = node.fontFamily || 'Inter';
  const text = node.text || '';
  const shouldWrap = Boolean(node.wordWrap || text.includes('\n'));

  let size = baseSize;
  const minSize = 6;
  while (size > minSize) {
    ctx.font = `${fontStyle ? fontStyle + ' ' : ''}${size}px "${fontFamily}", Inter, sans-serif`;
    if (!shouldWrap) {
      if (ctx.measureText(text).width <= maxW && size * 1.2 <= maxH) break;
    } else {
      const words = text.split(/\s+/).filter(Boolean);
      let lineCount = 1;
      let current = words[0] || '';
      let maxLineW = ctx.measureText(current).width;
      for (let i = 1; i < words.length; i++) {
        const test = `${current} ${words[i]}`;
        const tw = ctx.measureText(test).width;
        if (tw <= maxW) {
          current = test;
          maxLineW = Math.max(maxLineW, tw);
        } else {
          lineCount += 1;
          current = words[i];
          maxLineW = Math.max(maxLineW, ctx.measureText(current).width);
        }
      }
      if (maxLineW <= maxW && lineCount * size * 1.2 <= maxH) break;
    }
    size -= 0.5;
  }
  return Math.max(minSize, size);
}

interface ImageNodeRendererProps {
  node: ImageNode;
  activeTool: string;
  onSelect: (id: string, additive?: boolean) => void;
  onDragMove: (e: KonvaEventObject<DragEvent>, node: DesignNode) => void;
  onDragEnd: (e: KonvaEventObject<DragEvent>, id: string) => void;
  onTransformEnd: (e: KonvaEventObject<Event>, id: string) => void;
}

function ImageNodeRenderer({
  node,
  activeTool,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
}: ImageNodeRendererProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [smartCrop, setSmartCrop] = useState<CropCoordinates | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (!node.src) {
      Promise.resolve().then(() => {
        if (isMounted) {
          setImage(null);
          setSmartCrop(null);
        }
      });
      return () => {
        isMounted = false;
      };
    }

    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isMounted) {
        setImage(img);
      }
    };
    img.onerror = () => {
      if (isMounted) {
        setImage(null);
        setSmartCrop(null);
      }
    };
    img.src = node.src;

    return () => {
      isMounted = false;
    };
  }, [node.src]);

  // Compute smart head-and-shoulder ID crop offline
  useEffect(() => {
    let isMounted = true;
    if (!image || !image.naturalWidth || !image.naturalHeight) {
      Promise.resolve().then(() => {
        if (isMounted) setSmartCrop(null);
      });
      return () => {
        isMounted = false;
      };
    }

    // Compute synchronous upper portrait crop and refine via async face detector
    const initial = calculateIdCardCrop(
      image.naturalWidth,
      image.naturalHeight,
      node.width,
      node.height,
      null
    );
    Promise.resolve().then(() => {
      if (isMounted) setSmartCrop(initial);
    });

    // Asynchronously detect face region (Electron native / YCbCr skin cluster / smartcrop)
    detectFaceRegion(image, node.src).then((faceBox) => {
      if (isMounted && faceBox) {
        const refinedCrop = calculateIdCardCrop(
          image.naturalWidth,
          image.naturalHeight,
          node.width,
          node.height,
          faceBox
        );
        setSmartCrop(refinedCrop);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [image, node.width, node.height, node.src]);

  return (
    <Group
      key={node.id}
      id={node.id}
      x={node.x}
      y={node.y}
      width={node.width}
      height={node.height}
      rotation={node.rotation}
      opacity={node.opacity ?? 1}
      draggable={!node.locked && activeTool === 'select'}
      onClick={(e) => onSelect(node.id, e.evt.shiftKey)}
      onTap={() => onSelect(node.id)}
      onDragMove={(e) => onDragMove(e, node)}
      onDragEnd={(e) => onDragEnd(e, node.id)}
      onTransformEnd={(e) => onTransformEnd(e, node.id)}
    >
      {/* Background fill: Ensures transparent PNGs show the configured placeholder background color */}
      <Rect
        width={node.width}
        height={node.height}
        fill={node.placeholderBg || (node.isPhotoPlaceholder ? '#f8fafc' : 'transparent')}
        cornerRadius={node.cornerRadius || 0}
        listening={false}
      />

      {image ? (
        (() => {
          let imgX = 0;
          let imgY = 0;
          let imgW = node.width;
          let imgH = node.height;
          let cropProps: { x: number; y: number; width: number; height: number } | undefined = undefined;

          const effectiveFit = node.fit || (node.isPhotoPlaceholder ? 'cover' : 'contain');
          if (effectiveFit === 'contain' && image.naturalWidth > 0 && image.naturalHeight > 0) {
            const scale = Math.min(node.width / image.naturalWidth, node.height / image.naturalHeight);
            imgW = image.naturalWidth * scale;
            imgH = image.naturalHeight * scale;
            imgX = (node.width - imgW) / 2;
            imgY = (node.height - imgH) / 2;
          } else if (effectiveFit === 'fill') {
            imgW = node.width;
            imgH = node.height;
          } else {
            // Default: 'cover' / photo placeholder
            // Apply smart face-and-shoulder crop coordinates to prevent squashing or distortion
            if (smartCrop) {
              cropProps = {
                x: smartCrop.sx,
                y: smartCrop.sy,
                width: smartCrop.sWidth,
                height: smartCrop.sHeight,
              };
            }
          }

          return (
            <>
              <KonvaImage
                image={image}
                x={imgX}
                y={imgY}
                width={imgW}
                height={imgH}
                crop={cropProps}
                cornerRadius={node.cornerRadius || 0}
              />
              {Boolean(node.borderWidth && node.borderWidth > 0 && node.borderColor && node.borderColor !== 'transparent') && (
                <Rect
                  x={0}
                  y={0}
                  width={node.width}
                  height={node.height}
                  stroke={node.borderColor}
                  strokeWidth={node.borderWidth}
                  cornerRadius={node.cornerRadius || 0}
                  listening={false}
                />
              )}
            </>
          );
        })()
      ) : (
        <>
          <Rect
            width={node.width}
            height={node.height}
            fill={node.placeholderBg || '#f8fafc'}
            stroke={node.borderColor || '#cbd5e1'}
            strokeWidth={node.borderWidth ?? 1}
            cornerRadius={node.cornerRadius || 0}
            dash={node.borderWidth ? undefined : [4, 4]}
          />
          <Text
            width={node.width}
            height={node.height}
            text={node.placeholderText || (node.isPhotoPlaceholder ? 'PHOTO' : 'IMAGE')}
            fill={node.placeholderTextColor || '#94a3b8'}
            fontSize={14}
            fontStyle="bold"
            align="center"
            verticalAlign="middle"
          />
        </>
      )}
    </Group>
  );
}

interface BarcodeNodeRendererProps {
  node: BarcodeNode;
  activeTool: string;
  onSelect: (id: string, additive?: boolean) => void;
  onDragMove: (e: KonvaEventObject<DragEvent>, node: DesignNode) => void;
  onDragEnd: (e: KonvaEventObject<DragEvent>, id: string) => void;
  onTransformEnd: (e: KonvaEventObject<Event>, id: string) => void;
}

function BarcodeNodeRenderer({
  node,
  activeTool,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
}: BarcodeNodeRendererProps) {
  const previewCanvas = useMemo(
    () =>
      renderBarcodePreviewCanvas(node.width, node.height, {
        format: node.format || (node.type === 'qr' ? 'qr' : 'code128'),
        value: node.value || '{{ADM_NO}}',
        fill: node.fill || '#0f172a',
        backgroundColor: node.backgroundColor ?? '#ffffff',
        showText: node.showText ?? true,
        fontSize: node.fontSize ?? 8,
        padding: node.padding ?? 3,
      }),
    [
      node.width,
      node.height,
      node.format,
      node.type,
      node.value,
      node.fill,
      node.backgroundColor,
      node.showText,
      node.fontSize,
      node.padding,
    ]
  );

  return (
    <Group
      key={node.id}
      id={node.id}
      x={node.x}
      y={node.y}
      width={node.width}
      height={node.height}
      rotation={node.rotation}
      opacity={node.opacity ?? 1}
      draggable={!node.locked && activeTool === 'select'}
      onClick={(e) => onSelect(node.id, e.evt.shiftKey)}
      onTap={() => onSelect(node.id)}
      onDragMove={(e) => onDragMove(e, node)}
      onDragEnd={(e) => onDragEnd(e, node.id)}
      onTransformEnd={(e) => onTransformEnd(e, node.id)}
    >
      <Rect
        width={node.width}
        height={node.height}
        fill={node.backgroundColor && node.backgroundColor !== 'transparent' ? node.backgroundColor : 'rgba(255,255,255,0.01)'}
        stroke="#e2e8f0"
        strokeWidth={0.5}
      />
      {previewCanvas && (
        <KonvaImage
          image={previewCanvas}
          x={0}
          y={0}
          width={node.width}
          height={node.height}
          listening={false}
        />
      )}
    </Group>
  );
}

// Since we are unmounting, we need a global store to remember pan/zoom just for memory persistence.
// Alternatively, we use Zustand, but we MUST avoid dispatching in render.
export function DesignCanvas() {
  const cardWidth = useDesignStore((state) => state.cardWidth);
  const cardHeight = useDesignStore((state) => state.cardHeight);
  const activeTool = useDesignStore((state) => state.activeTool);
  const setActiveTool = useDesignStore((state) => state.setActiveTool);
  const nodes = useDesignStore((state) => state.nodes);
  const activeSide = useDesignStore((state) => state.activeSide);
  const frontBackground = useDesignStore((state) => state.frontBackground);
  const backBackground = useDesignStore((state) => state.backBackground);
  const selectedNodeId = useDesignStore((state) => state.selectedNodeId);
  const selectedNodeIds = useDesignStore((state) => state.selectedNodeIds);
  const selectNode = useDesignStore((state) => state.selectNode);
  const selectNodes = useDesignStore((state) => state.selectNodes);
  const addNode = useDesignStore((state) => state.addNode);
  const updateNode = useDesignStore((state) => state.updateNode);

  // Guidelines & Rulers
  const guidelines = useDesignStore((state) => state.guidelines);
  const showRulers = useDesignStore((state) => state.showRulers);
  const showGuides = useDesignStore((state) => state.showGuides);
  const snapToGuides = useDesignStore((state) => state.snapToGuides);
  const addGuideline = useDesignStore((state) => state.addGuideline);
  const updateGuideline = useDesignStore((state) => state.updateGuideline);
  const removeGuideline = useDesignStore((state) => state.removeGuideline);
  const fitCardCounter = useDesignStore((state) => state.fitCardCounter);
  const zoomAction = useDesignStore((state) => state.zoomAction);

  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredGuideId, setHoveredGuideId] = useState<string | null>(null);
  const [activeSnapLines, setActiveSnapLines] = useState<Array<{ orientation: 'horizontal' | 'vertical'; pos: number }>>([]);
  const [selectionBox, setSelectionBox] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [activeGuideDrag, setActiveGuideDrag] = useState<{
    orientation: 'horizontal' | 'vertical';
    posMm: number;
    screenX: number;
    screenY: number;
  } | null>(null);
  const [draggingExistingGuide, setDraggingExistingGuide] = useState<{
    orientation: 'horizontal' | 'vertical';
    posMm: number;
    screenX: number;
    screenY: number;
  } | null>(null);

  // In-place text editing on double-click or Enter
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Use local state for pan/zoom to prevent infinite react render cycles from store dispatching
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [localScale, setLocalScale] = useState(1);
  const [localPos, setLocalPos] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const trRef = useRef<any>(null);

  const cardPixelWidth = cardWidth * PIXELS_PER_MM;
  const cardPixelHeight = cardHeight * PIXELS_PER_MM;

  const rulerOffset = showRulers ? RULER_THICKNESS : 0;
  const stageWidth = Math.max(0, stageSize.width - rulerOffset);
  const stageHeight = Math.max(0, stageSize.height - rulerOffset);

  // ResizeObserver for reliable, immediate sizing of the canvas viewport
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 50 && rect.height > 50) {
        setStageSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    measure();

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 50 && height > 50) {
          setStageSize({
            width: Math.round(width),
            height: Math.round(height),
          });
        }
      }
    });

    observer.observe(container);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Handle Dragging new guideline from top or left ruler
  const handleStartDragGuideline = (
    orientation: 'horizontal' | 'vertical',
    clientPos: { clientX: number; clientY: number }
  ) => {
    const stageRect = stageContainerRef.current?.getBoundingClientRect();
    if (!stageRect) return;

    let initialMm = 0;
    if (orientation === 'horizontal') {
      const stageY = clientPos.clientY - stageRect.top;
      initialMm = Math.round(((stageY - localPos.y) / (PIXELS_PER_MM * localScale)) * 10) / 10;
    } else {
      const stageX = clientPos.clientX - stageRect.left;
      initialMm = Math.round(((stageX - localPos.x) / (PIXELS_PER_MM * localScale)) * 10) / 10;
    }

    setActiveGuideDrag({
      orientation,
      posMm: initialMm,
      screenX: clientPos.clientX,
      screenY: clientPos.clientY,
    });
  };

  useEffect(() => {
    if (!activeGuideDrag) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      const stageRect = stageContainerRef.current?.getBoundingClientRect();
      if (!stageRect) return;

      if (activeGuideDrag.orientation === 'horizontal') {
        const stageY = e.clientY - stageRect.top;
        const posMm = Math.round(((stageY - localPos.y) / (PIXELS_PER_MM * localScale)) * 10) / 10;
        setActiveGuideDrag((prev) =>
          prev ? { ...prev, posMm, screenX: e.clientX, screenY: e.clientY } : null
        );
      } else {
        const stageX = e.clientX - stageRect.left;
        const posMm = Math.round(((stageX - localPos.x) / (PIXELS_PER_MM * localScale)) * 10) / 10;
        setActiveGuideDrag((prev) =>
          prev ? { ...prev, posMm, screenX: e.clientX, screenY: e.clientY } : null
        );
      }
    };

    const handleWindowMouseUp = (e: MouseEvent) => {
      const stageRect = stageContainerRef.current?.getBoundingClientRect();
      if (stageRect) {
        if (activeGuideDrag.orientation === 'horizontal') {
          const stageY = e.clientY - stageRect.top;
          if (stageY > 0 && stageY <= stageRect.height) {
            const posMm = Math.round(((stageY - localPos.y) / (PIXELS_PER_MM * localScale)) * 10) / 10;
            addGuideline('horizontal', posMm);
          }
        } else {
          const stageX = e.clientX - stageRect.left;
          if (stageX > 0 && stageX <= stageRect.width) {
            const posMm = Math.round(((stageX - localPos.x) / (PIXELS_PER_MM * localScale)) * 10) / 10;
            addGuideline('vertical', posMm);
          }
        }
      }
      setActiveGuideDrag(null);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [activeGuideDrag, localPos.x, localPos.y, localScale, addGuideline]);

  // Function to center and scale the card perfectly within the viewport
  const fitToCard = useCallback(
    (containerW: number, containerH: number) => {
      const availW = containerW - (showRulers ? RULER_THICKNESS : 0);
      const availH = containerH - (showRulers ? RULER_THICKNESS : 0);
      if (availW < 100 || availH < 100) return;

      // Generous padding so card is beautifully centered in workspace with visible rulers
      const paddingX = Math.max(48, availW * 0.12);
      const paddingY = Math.max(36, availH * 0.12);

      const targetW = availW - paddingX * 2;
      const targetH = availH - paddingY * 2;

      const scaleX = targetW / cardPixelWidth;
      const scaleY = targetH / cardPixelHeight;
      // Clamp to natural viewing zoom range
      const newScale = Math.max(0.4, Math.min(3.5, Math.min(scaleX, scaleY)));

      const newPos = {
        x: Math.round((availW - cardPixelWidth * newScale) / 2),
        y: Math.round((availH - cardPixelHeight * newScale) / 2),
      };

      setLocalScale(newScale);
      setLocalPos(newPos);
      useDesignStore.setState({ stageScale: newScale, stagePos: newPos });
    },
    [showRulers, cardPixelWidth, cardPixelHeight]
  );

  // Initial layout calculation: runs as soon as container has valid dimensions
  const hasInitiallyFitted = useRef(false);
  useEffect(() => {
    if (stageSize.width > 200 && stageSize.height > 200 && !hasInitiallyFitted.current) {
      hasInitiallyFitted.current = true;
      const storedScale = useDesignStore.getState().stageScale;
      const storedPos = useDesignStore.getState().stagePos;

      Promise.resolve().then(() => {
        // If storedScale is 0 or corrupted/tiny (< 0.4 or > 8), fit to card automatically
        if (!storedScale || storedScale < 0.4 || storedScale > 8) {
          fitToCard(stageSize.width, stageSize.height);
        } else {
          setLocalScale(storedScale);
          setLocalPos(storedPos || { x: 0, y: 0 });
        }
      });
    }
  }, [stageSize.width, stageSize.height, fitToCard]);

  // React to Ribbon "Fit Card" clicks
  const lastFitCounter = useRef(fitCardCounter);
  useEffect(() => {
    if (fitCardCounter !== lastFitCounter.current) {
      lastFitCounter.current = fitCardCounter;
      if (stageSize.width > 100 && stageSize.height > 100) {
        Promise.resolve().then(() => {
          fitToCard(stageSize.width, stageSize.height);
        });
      }
    }
  }, [fitCardCounter, stageSize.width, stageSize.height, fitToCard]);

  // React to Ribbon "Zoom In" and "Zoom Out" clicks
  const lastZoomId = useRef(zoomAction?.id || 0);
  useEffect(() => {
    if (zoomAction && zoomAction.id !== lastZoomId.current) {
      lastZoomId.current = zoomAction.id;
      const factor = zoomAction.type === 'in' ? 1.2 : 1 / 1.2;
      const availW = Math.max(100, stageSize.width - (showRulers ? RULER_THICKNESS : 0));
      const availH = Math.max(100, stageSize.height - (showRulers ? RULER_THICKNESS : 0));
      const centerX = availW / 2;
      const centerY = availH / 2;

      setLocalScale((currScale) => {
        const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, currScale * factor));
        setLocalPos((currPos) => {
          const mousePointTo = {
            x: (centerX - currPos.x) / currScale,
            y: (centerY - currPos.y) / currScale,
          };
          const newPos = {
            x: Math.round(centerX - mousePointTo.x * newScale),
            y: Math.round(centerY - mousePointTo.y * newScale),
          };
          useDesignStore.setState({ stageScale: newScale, stagePos: newPos });
          return newPos;
        });
        return newScale;
      });
    }
  }, [zoomAction, stageSize.width, stageSize.height, showRulers]);

  useEffect(() => {
    if (!trRef.current || !stageRef.current) return;
    const ids = selectedNodeIds.length > 0 ? selectedNodeIds : selectedNodeId ? [selectedNodeId] : [];
    const konvaNodes: any[] = [];
    for (const id of ids) {
      const storeNode = nodes.find((n) => n.id === id);
      if (storeNode && !storeNode.locked && !storeNode.hidden) {
        const found = stageRef.current.findOne(`#${id}`);
        if (found) konvaNodes.push(found);
      }
    }
    trRef.current.nodes(konvaNodes);
    trRef.current.getLayer()?.batchDraw();
  }, [selectedNodeId, selectedNodeIds, nodes]);

  // Enter opens inline text editor for selected text node (other Studio shortcuts live in TemplateStudio.tsx)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Enter' && selectedNodeId) {
        const selectedNode = useDesignStore.getState().nodes.find((n) => n.id === selectedNodeId);
        if (selectedNode?.type === 'text' && !selectedNode.locked) {
          e.preventDefault();
          setEditingTextId(selectedNodeId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId]);

  // Sync back to store purely when user completes a gesture to avoid fast loops
  const syncToStore = (scale: number, pos: {x: number, y: number}) => {
      useDesignStore.setState({ stageScale: scale, stagePos: pos });
  };

  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;

    // If it's a pinch-to-zoom (ctrlKey) OR standard scrolling which user requested to act as zoom...
    // Actually the user says: "when I try to move with two fingers, it zooms but when I do a scroll by doing a left click and presssing it then moving cursor up or down, nothing works"
    // Trackpad scrolling sets deltaY.
    const scaleBy = 1.05;
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    let newScale = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, newScale));

    const newPos = {
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    };

    setLocalScale(newScale);
    setLocalPos(newPos);
    syncToStore(newScale, newPos);
  };

  const handleDragEnd = (e: KonvaEventObject<DragEvent>) => {
    const stage = e.target.getStage();
    if (stage && e.target === stage) {
      const newPos = { x: stage.x(), y: stage.y() };
      setLocalPos(newPos);
      syncToStore(localScale, newPos);
    }
  };

  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPos, setLastPanPos] = useState({ x: 0, y: 0 });

  const handleMouseDown = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    const evt = e.evt as MouseEvent;
    const isEmptyOrCard = e.target === e.target.getStage() || e.target.hasName('bg-rect');

    // Shift + Left-drag on empty canvas/card starts marquee multi-selection box
    if (evt.button === 0 && evt.shiftKey && activeTool === 'select' && isEmptyOrCard) {
      const stage = e.target.getStage();
      const ptr = stage?.getPointerPosition();
      if (stage && ptr) {
        const cx = (ptr.x - stage.x()) / stage.scaleX();
        const cy = (ptr.y - stage.y()) / stage.scaleY();
        setSelectionBox({ startX: cx, startY: cy, curX: cx, curY: cy });
        return;
      }
    }

    // Middle click, right click, or empty canvas click when panning/selecting
    const canLeftClickPan = activeTool === 'pan' || activeTool === 'select';
    if (evt.button === 1 || evt.button === 2 || (evt.button === 0 && e.target === e.target.getStage() && canLeftClickPan)) {
      setIsPanning(true);
      setLastPanPos({
        x: evt.clientX || (evt as any).touches?.[0]?.clientX || 0,
        y: evt.clientY || (evt as any).touches?.[0]?.clientY || 0
      });
      document.body.style.cursor = 'grabbing';
      if (evt.button === 2) {
        evt.preventDefault();
      }
    }
  };

  const handleMouseMove = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (selectionBox) {
      const stage = e.target.getStage();
      const ptr = stage?.getPointerPosition();
      if (stage && ptr) {
        const cx = (ptr.x - stage.x()) / stage.scaleX();
        const cy = (ptr.y - stage.y()) / stage.scaleY();
        setSelectionBox((prev) => (prev ? { ...prev, curX: cx, curY: cy } : null));
      }
      return;
    }

    if (!isPanning) return;
    const evt = e.evt as MouseEvent;
    const clientX = evt.clientX || (evt as any).touches?.[0]?.clientX || 0;
    const clientY = evt.clientY || (evt as any).touches?.[0]?.clientY || 0;

    const dx = clientX - lastPanPos.x;
    const dy = clientY - lastPanPos.y;

    const newPos = {
      x: (localPos?.x || 0) + dx,
      y: (localPos?.y || 0) + dy
    };

    setLocalPos(newPos);
    setLastPanPos({ x: clientX, y: clientY });
  };

  const handleMouseUp = () => {
    if (selectionBox) {
      const minX = Math.min(selectionBox.startX, selectionBox.curX);
      const maxX = Math.max(selectionBox.startX, selectionBox.curX);
      const minY = Math.min(selectionBox.startY, selectionBox.curY);
      const maxY = Math.max(selectionBox.startY, selectionBox.curY);
      if (maxX - minX > 4 || maxY - minY > 4) {
        const matched = nodes
          .filter((n) => !n.hidden && !n.locked && n.x < maxX && n.x + n.width > minX && n.y < maxY && n.y + n.height > minY)
          .map((n) => n.id);
        selectNodes(matched);
      }
      setSelectionBox(null);
      return;
    }

    if (isPanning) {
      setIsPanning(false);
      document.body.style.cursor = 'default';
      syncToStore(localScale, localPos);
    }
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (isPanning) {
        setIsPanning(false);
        document.body.style.cursor = 'default';
        syncToStore(localScale, localPos);
      }
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, [isPanning, localScale, localPos]);

  useEffect(() => {
    const preventContext = (e: MouseEvent) => {
      e.preventDefault();
    };
    const container = containerRef.current;
    if (container) {
      container.addEventListener('contextmenu', preventContext);
    }
    return () => {
      if (container) {
        container.removeEventListener('contextmenu', preventContext);
      }
    };
  }, []);

  const checkDeselect = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    const clickedOnEmpty = e.target === e.target.getStage() || e.target.hasName('bg-rect');
    if (clickedOnEmpty) {
      selectNode(null);
    }
  };

  const handleStageClick = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    const evt = e.evt as MouseEvent;
    if (evt.button === 1 || evt.button === 2) return; // Prevent creating nodes on right/middle click

    checkDeselect(e);

    if (activeTool !== 'select' && activeTool !== 'pan') {
      const stage = e.target.getStage();
      const pointer = stage?.getPointerPosition();
      if (!pointer || !stage) return;

      const scale = stage.scaleX();
      const x = (pointer.x - stage.x()) / scale;
      const y = (pointer.y - stage.y()) / scale;

      const id = createUniqueId('node');

      if (activeTool === 'text' || activeTool === 'dynamic') {
        addNode({
          id,
          type: 'text',
          x,
          y,
          width: 100,
          height: 30,
          rotation: 0,
          text: activeTool === 'dynamic' ? '{{Field}}' : 'New Text',
          fontSize: 16,
          fontFamily: 'Inter',
          fill: '#0f172a',
          align: 'left',
          isDynamic: activeTool === 'dynamic'
        });
      } else if (activeTool === 'photo') {
        addNode({
          id,
          type: 'image',
          x,
          y,
          width: 80,
          height: 100,
          rotation: 0,
          fit: 'cover',
          isPhotoPlaceholder: true,
          isDynamic: true,
        });
      } else if (activeTool === 'shape') {
        addNode({
          id,
          type: 'shape',
          shapeType: 'rect',
          x,
          y,
          width: 80,
          height: 100,
          rotation: 0,
          fill: '#3b82f6',
          stroke: '#1e293b',
          strokeWidth: 2,
          cornerRadius: 8
        });
      } else if (activeTool === 'circle') {
        addNode({
          id,
          type: 'shape',
          shapeType: 'circle',
          x,
          y,
          width: 60,
          height: 60,
          rotation: 0,
          fill: '#16a34a',
          stroke: '#14532d',
          strokeWidth: 2,
          cornerRadius: 30,
        });
      } else if (activeTool === 'polygon') {
        addNode({
          id,
          type: 'shape',
          shapeType: 'polygon',
          sides: 6,
          x,
          y,
          width: 64,
          height: 64,
          rotation: 0,
          fill: '#2563eb',
          stroke: '#1e3a8a',
          strokeWidth: 2,
        });
      } else if (activeTool === 'arrow') {
        addNode({
          id,
          type: 'line',
          x,
          y,
          width: 100,
          height: 0,
          rotation: 0,
          points: [0, 0, 100, 0],
          stroke: '#0f172a',
          strokeWidth: 2,
          arrowEnd: true,
        });
      } else if (activeTool === 'vertical_line') {
        addNode({
          id,
          type: 'line',
          x,
          y,
          width: 0,
          height: 30,
          rotation: 0,
          points: [0, 0, 0, 30],
          stroke: '#0f172a',
          strokeWidth: 2,
        });
      } else if (activeTool === 'barcode') {
        addNode({
          id,
          type: 'barcode',
          format: 'code128',
          value: '{{ADM_NO}}',
          x,
          y,
          width: 120,
          height: 38,
          rotation: 0,
          fill: '#0f172a',
          backgroundColor: '#ffffff',
          showText: true,
          fontSize: 8,
          padding: 3,
        });
      } else if (activeTool === 'qr') {
        addNode({
          id,
          type: 'qr',
          format: 'qr',
          value: '{{ADM_NO}}',
          x,
          y,
          width: 56,
          height: 56,
          rotation: 0,
          fill: '#0f172a',
          backgroundColor: '#ffffff',
          showText: false,
          padding: 3,
        });
      }

      setActiveTool('select');
      selectNode(id);
    }
  };

  const handleNodeDragMove = (e: KonvaEventObject<DragEvent>, nodeData: DesignNode) => {
    if (!snapToGuides) {
      if (activeSnapLines.length > 0) setActiveSnapLines([]);
      return;
    }

    const threshold = 5 / localScale;
    let x = e.target.x();
    let y = e.target.y();
    const w = nodeData.width || 0;
    const h = nodeData.height || 0;

    const vTargets = [
      0,
      cardPixelWidth / 2,
      cardPixelWidth,
      ...guidelines.filter((g) => g.orientation === 'vertical').map((g) => g.positionMm * PIXELS_PER_MM),
    ];
    const hTargets = [
      0,
      cardPixelHeight / 2,
      cardPixelHeight,
      ...guidelines.filter((g) => g.orientation === 'horizontal').map((g) => g.positionMm * PIXELS_PER_MM),
    ];

    const snaps: Array<{ orientation: 'horizontal' | 'vertical'; pos: number }> = [];

    // Check vertical edges/center (left, center, right)
    let bestVDist = threshold;
    let snappedX = x;
    let snapVPos: number | null = null;
    for (const targetX of vTargets) {
      for (const anchorOffset of [0, w / 2, w]) {
        const dist = Math.abs(x + anchorOffset - targetX);
        if (dist < bestVDist) {
          bestVDist = dist;
          snappedX = targetX - anchorOffset;
          snapVPos = targetX;
        }
      }
    }
    if (snapVPos !== null) {
      x = snappedX;
      e.target.x(x);
      snaps.push({ orientation: 'vertical', pos: snapVPos });
    }

    // Check horizontal edges/center (top, middle, bottom)
    let bestHDist = threshold;
    let snappedY = y;
    let snapHPos: number | null = null;
    for (const targetY of hTargets) {
      for (const anchorOffset of [0, h / 2, h]) {
        const dist = Math.abs(y + anchorOffset - targetY);
        if (dist < bestHDist) {
          bestHDist = dist;
          snappedY = targetY - anchorOffset;
          snapHPos = targetY;
        }
      }
    }
    if (snapHPos !== null) {
      y = snappedY;
      e.target.y(y);
      snaps.push({ orientation: 'horizontal', pos: snapHPos });
    }

    setActiveSnapLines(snaps);
  };

  const handleNodeDragEnd = (e: KonvaEventObject<DragEvent>, id: string) => {
    setActiveSnapLines([]);
    updateNode(id, {
      x: Math.round(e.target.x() * 10) / 10,
      y: Math.round(e.target.y() * 10) / 10,
    });
  };

  const handleTransformEnd = (_e: KonvaEventObject<Event>, id: string) => {
    const node = stageRef.current.findOne(`#${id}`);
    if (node) {
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scaleX(1);
      node.scaleY(1);

      const storeNode = nodes.find((n) => n.id === id);
      if (storeNode && storeNode.type === 'line') {
        const scaledPoints = storeNode.points.map((val, idx) =>
          idx % 2 === 0 ? Math.round(val * scaleX) : Math.round(val * scaleY)
        );
        const xs = scaledPoints.filter((_, i) => i % 2 === 0);
        const ys = scaledPoints.filter((_, i) => i % 2 === 1);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        updateNode(id, {
          x: node.x(),
          y: node.y(),
          points: scaledPoints,
          width: Math.max(1, maxX - minX),
          height: maxY - minY,
          rotation: node.rotation(),
        });
      } else {
        updateNode(id, {
          x: node.x(),
          y: node.y(),
          width: Math.max(5, node.width() * scaleX),
          height: Math.max(5, node.height() * scaleY),
          rotation: node.rotation(),
        });
      }
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith('image/')) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const dropClientX = e.clientX - rect.left;
    const dropClientY = e.clientY - rect.top;

    const canvasX = Math.round((dropClientX - (localPos?.x || 0)) / localScale);
    const canvasY = Math.round((dropClientY - (localPos?.y || 0)) / localScale);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      if (!dataUrl) return;

      const tempImg = new window.Image();
      tempImg.onload = () => {
        const aspect = tempImg.naturalWidth / (tempImg.naturalHeight || 1);
        const width = Math.min(120, Math.max(30, Math.round(tempImg.naturalWidth / 4)));
        const height = Math.round(width / aspect);

        const id = createUniqueId('img');
        addNode({
          id,
          type: 'image',
          x: Math.max(0, canvasX - Math.round(width / 2)),
          y: Math.max(0, canvasY - Math.round(height / 2)),
          width,
          height,
          rotation: 0,
          src: dataUrl,
          fit: 'contain',
          isPhotoPlaceholder: false,
          isDynamic: false,
        });
        selectNode(id);
      };
      tempImg.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const getCursor = () => {
    if (hoveredGuideId) {
      const guide = guidelines.find((g) => g.id === hoveredGuideId);
      if (guide?.orientation === 'horizontal') return 'cursor-ns-resize';
      if (guide?.orientation === 'vertical') return 'cursor-ew-resize';
    }
    if (isPanning) return 'cursor-grabbing';
    if (activeTool === 'pan') return 'cursor-grab active:cursor-grabbing';
    if (activeTool !== 'select') return 'cursor-crosshair';
    return 'cursor-default';
  };

  const editingTextNode = nodes.find((n) => n.id === editingTextId && n.type === 'text') as TextNode | undefined;

  if (stageSize.width === 0) {
     return <div className="flex-1 h-full bg-slate-100" ref={containerRef} />;
  }

  return (
    <div
      className={`flex-1 h-full bg-slate-100 relative overflow-hidden select-none ${getCursor()}`}
      ref={containerRef}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleFileDrop}
    >
      {/* CorelDraw-Style Rulers */}
      {showRulers && (
        <Rulers
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          localPos={localPos}
          localScale={localScale}
          cardWidthMm={cardWidth}
          cardHeightMm={cardHeight}
          mousePos={mousePos}
          onStartDragGuideline={handleStartDragGuideline}
        />
      )}

      {/* Floating tooltip badge when dragging a new guideline from ruler */}
      {activeGuideDrag && (
        <div className="fixed inset-0 pointer-events-none z-50">
          {activeGuideDrag.orientation === 'horizontal' ? (
            <div
              className="absolute left-0 right-0 border-b border-dashed border-sky-500"
              style={{ top: `${activeGuideDrag.screenY}px` }}
            >
              <div
                className="absolute bg-sky-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded shadow-md -translate-y-1/2 pointer-events-none"
                style={{ left: `${Math.max(40, activeGuideDrag.screenX + 12)}px` }}
              >
                Y: {activeGuideDrag.posMm.toFixed(1)} mm
              </div>
            </div>
          ) : (
            <div
              className="absolute top-0 bottom-0 border-r border-dashed border-sky-500"
              style={{ left: `${activeGuideDrag.screenX}px` }}
            >
              <div
                className="absolute bg-sky-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded shadow-md -translate-x-1/2 pointer-events-none"
                style={{ top: `${Math.max(40, activeGuideDrag.screenY + 12)}px` }}
              >
                X: {activeGuideDrag.posMm.toFixed(1)} mm
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating tooltip badge when moving an existing guideline */}
      {draggingExistingGuide && (
        <div className="fixed inset-0 pointer-events-none z-50">
          <div
            className="absolute bg-sky-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded shadow-md pointer-events-none"
            style={{
              left: `${draggingExistingGuide.screenX + 14}px`,
              top: `${draggingExistingGuide.screenY + 14}px`,
            }}
          >
            {draggingExistingGuide.orientation === 'horizontal'
              ? `Y: ${draggingExistingGuide.posMm.toFixed(1)} mm`
              : `X: ${draggingExistingGuide.posMm.toFixed(1)} mm`}
          </div>
        </div>
      )}

      {/* Stage Viewport Container */}
      <div
        ref={stageContainerRef}
        className="absolute overflow-hidden"
        style={{
          left: rulerOffset,
          top: rulerOffset,
          width: stageWidth,
          height: stageHeight,
        }}
        onMouseMove={(e) => {
          const rect = stageContainerRef.current?.getBoundingClientRect();
          if (rect) {
            setMousePos({
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            });
          }
        }}
        onMouseLeave={() => setMousePos(null)}
      >
        {/* Light Theme Drafting Grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #cbd5e1 1.2px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Direct In-Place Text Editor Overlay */}
        {editingTextNode && (
          <textarea
            autoFocus
            value={editingTextNode.text || ''}
            onChange={(e) => updateNode(editingTextNode.id, { text: e.target.value })}
            onBlur={() => setEditingTextId(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
                e.preventDefault();
                setEditingTextId(null);
              }
            }}
            style={{
              position: 'absolute',
              left: `${editingTextNode.x * localScale + (localPos?.x || 0)}px`,
              top: `${editingTextNode.y * localScale + (localPos?.y || 0)}px`,
              width: `${Math.max(editingTextNode.width * localScale, 140)}px`,
              minHeight: `${Math.max(editingTextNode.height * localScale, 36)}px`,
              transform: `rotate(${editingTextNode.rotation || 0}deg)`,
              transformOrigin: 'top left',
              fontSize: `${editingTextNode.fontSize * localScale}px`,
              fontFamily: editingTextNode.fontFamily || 'Inter',
              fontWeight: editingTextNode.bold ? 'bold' : 'normal',
              fontStyle: editingTextNode.italic ? 'italic' : 'normal',
              textDecoration: editingTextNode.underline ? 'underline' : 'none',
              color: editingTextNode.fill || '#0f172a',
              textAlign: (editingTextNode.align as any) || 'left',
              lineHeight: 1.25,
              padding: '4px 6px',
              margin: 0,
              background: 'rgba(255, 255, 255, 0.98)',
              border: '2px solid #2563eb',
              borderRadius: '4px',
              boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2), 0 8px 10px -6px rgba(0,0,0,0.1)',
              outline: 'none',
              zIndex: 100,
              resize: 'both',
            }}
          />
        )}

        <Stage
          ref={stageRef}
          width={stageWidth}
          height={stageHeight}
        onWheel={handleWheel}
        onClick={handleStageClick}
        onTap={handleStageClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={() => handleMouseUp()}
        onMouseLeave={() => handleMouseUp()}
        onTouchStart={handleMouseDown}
        onTouchMove={handleMouseMove}
        onTouchEnd={() => handleMouseUp()}
        scaleX={localScale}
        scaleY={localScale}
        x={localPos?.x || 0}
        y={localPos?.y || 0}
        draggable={activeTool === 'pan'}
        onDragEnd={handleDragEnd}
      >
        <Layer>
          {/* CR80 Card Elevation Shadow */}
          <Rect
            x={0}
            y={0}
            width={cardPixelWidth}
            height={cardPixelHeight}
            fill="#FFFFFF"
            shadowColor="#0f172a"
            shadowBlur={24 / localScale}
            shadowOffset={{ x: 0, y: 10 / localScale }}
            shadowOpacity={0.12}
            cornerRadius={10}
          />
          {/* Card Surface */}
          {(() => {
            const activeBg = activeSide === 'front' ? frontBackground : backBackground;
            const isGradient = activeBg?.type === 'gradient' && Boolean(activeBg.gradientColor);
            const gradStart = { x: 0, y: 0 };
            const gradEnd =
              activeBg?.gradientDirection === 'horizontal'
                ? { x: cardPixelWidth, y: 0 }
                : activeBg?.gradientDirection === 'diagonal'
                ? { x: cardPixelWidth, y: cardPixelHeight }
                : { x: 0, y: cardPixelHeight };
            return (
              <Rect
                name="bg-rect"
                x={0}
                y={0}
                width={cardPixelWidth}
                height={cardPixelHeight}
                fill={isGradient ? undefined : (activeBg?.color || '#FFFFFF')}
                fillLinearGradientStartPoint={isGradient ? gradStart : undefined}
                fillLinearGradientEndPoint={isGradient ? gradEnd : undefined}
                fillLinearGradientColorStops={
                  isGradient ? [0, activeBg.color || '#FFFFFF', 1, activeBg.gradientColor!] : undefined
                }
                stroke="#CBD5E1"
                strokeWidth={1 / localScale}
                cornerRadius={10}
              />
            );
          })()}

          {/* Render Nodes */}
          {nodes.map((node) => {
            if (node.hidden) return null;

            if (node.type === 'text') {
              const isEditing = editingTextId === node.id;
              const effectiveFontSize = computeCanvasAutoFitFontSize(node);
              const hasBg = Boolean(node.backgroundColor && node.backgroundColor !== 'transparent');
              const hasBorder = Boolean(node.borderWidth && node.borderWidth > 0 && node.borderColor && node.borderColor !== 'transparent');
              const hasBox = hasBg || hasBorder || Boolean(node.cornerRadius && node.cornerRadius > 0);

              if (hasBox) {
                return (
                  <Group
                    key={node.id}
                    id={node.id}
                    x={node.x}
                    y={node.y}
                    width={node.width}
                    height={node.height}
                    rotation={node.rotation}
                    opacity={isEditing ? 0 : (node.opacity ?? 1)}
                    draggable={!node.locked && activeTool === 'select' && !isEditing}
                    onClick={(e) => selectNode(node.id, e.evt.shiftKey)}
                    onDblClick={() => !node.locked && setEditingTextId(node.id)}
                    onTap={() => selectNode(node.id)}
                    onDblTap={() => !node.locked && setEditingTextId(node.id)}
                    onDragMove={(e) => handleNodeDragMove(e, node)}
                    onDragEnd={(e) => handleNodeDragEnd(e, node.id)}
                    onTransformEnd={(e) => handleTransformEnd(e, node.id)}
                  >
                    <Rect
                      width={node.width}
                      height={node.height}
                      fill={node.backgroundColor || 'transparent'}
                      stroke={node.borderColor || 'transparent'}
                      strokeWidth={node.borderWidth || 0}
                      cornerRadius={node.cornerRadius || 0}
                      listening={false}
                    />
                    <Text
                      width={node.width}
                      height={node.height}
                      text={node.text}
                      fontSize={effectiveFontSize}
                      fontFamily={node.fontFamily}
                      fill={node.fill}
                      align={node.align}
                      padding={node.padding ?? 4}
                      wrap={node.wordWrap ? 'word' : 'none'}
                      verticalAlign="middle"
                      fontStyle={
                        node.bold && node.italic
                          ? 'bold italic'
                          : node.bold
                          ? 'bold'
                          : node.italic
                          ? 'italic'
                          : 'normal'
                      }
                      textDecoration={node.underline ? 'underline' : ''}
                      stroke={node.stroke}
                      strokeWidth={node.strokeWidth || 0}
                      listening={false}
                    />
                  </Group>
                );
              }

              return (
                <Text
                  key={node.id}
                  id={node.id}
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rotation={node.rotation}
                  text={node.text}
                  fontSize={effectiveFontSize}
                  fontFamily={node.fontFamily}
                  fill={node.fill}
                  align={node.align}
                  padding={node.padding ?? 4}
                  wrap={node.wordWrap ? 'word' : 'none'}
                  verticalAlign="middle"
                  fontStyle={
                    node.bold && node.italic
                      ? 'bold italic'
                      : node.bold
                      ? 'bold'
                      : node.italic
                      ? 'italic'
                      : 'normal'
                  }
                  textDecoration={node.underline ? 'underline' : ''}
                  stroke={node.stroke}
                  strokeWidth={node.strokeWidth || 0}
                  opacity={isEditing ? 0 : (node.opacity ?? 1)}
                  draggable={!node.locked && activeTool === 'select' && !isEditing}
                  onClick={(e) => selectNode(node.id, e.evt.shiftKey)}
                  onDblClick={() => !node.locked && setEditingTextId(node.id)}
                  onTap={() => selectNode(node.id)}
                  onDblTap={() => !node.locked && setEditingTextId(node.id)}
                  onDragMove={(e) => handleNodeDragMove(e, node)}
                  onDragEnd={(e) => handleNodeDragEnd(e, node.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, node.id)}
                />
              );
            }
            if (node.type === 'image') {
              return (
                <ImageNodeRenderer
                  key={node.id}
                  node={node}
                  activeTool={activeTool}
                  onSelect={selectNode}
                  onDragMove={handleNodeDragMove}
                  onDragEnd={handleNodeDragEnd}
                  onTransformEnd={handleTransformEnd}
                />
              );
            }
            if (node.type === 'shape') {
              const shapeNode = node as ShapeNode;
              if (shapeNode.shapeType === 'polygon') {
                const sides = Math.max(3, Math.round(shapeNode.sides || 6));
                const rx = shapeNode.width / 2;
                const ry = shapeNode.height / 2;
                const polyPoints: number[] = [];
                for (let i = 0; i < sides; i++) {
                  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
                  polyPoints.push(rx + rx * Math.cos(angle), ry + ry * Math.sin(angle));
                }
                return (
                  <Line
                    key={shapeNode.id}
                    id={shapeNode.id}
                    x={shapeNode.x}
                    y={shapeNode.y}
                    width={shapeNode.width}
                    height={shapeNode.height}
                    rotation={shapeNode.rotation}
                    points={polyPoints}
                    closed
                    fill={shapeNode.fill}
                    stroke={shapeNode.stroke}
                    strokeWidth={shapeNode.strokeWidth}
                    opacity={shapeNode.opacity ?? 1}
                    draggable={!shapeNode.locked && activeTool === 'select'}
                    onClick={(e) => selectNode(shapeNode.id, e.evt.shiftKey)}
                    onTap={() => selectNode(shapeNode.id)}
                    onDragMove={(e) => handleNodeDragMove(e, shapeNode)}
                    onDragEnd={(e) => handleNodeDragEnd(e, shapeNode.id)}
                    onTransformEnd={(e) => handleTransformEnd(e, shapeNode.id)}
                  />
                );
              }
              const isCircle = shapeNode.shapeType === 'circle' || shapeNode.shapeType === 'ellipse';
              return (
                <Rect
                  key={shapeNode.id}
                  id={shapeNode.id}
                  x={shapeNode.x}
                  y={shapeNode.y}
                  width={shapeNode.width}
                  height={shapeNode.height}
                  rotation={shapeNode.rotation}
                  fill={shapeNode.fill}
                  stroke={shapeNode.stroke}
                  strokeWidth={shapeNode.strokeWidth}
                  cornerRadius={isCircle ? Math.min(shapeNode.width, shapeNode.height) / 2 : (shapeNode.cornerRadius || 0)}
                  opacity={shapeNode.opacity ?? 1}
                  draggable={!shapeNode.locked && activeTool === 'select'}
                  onClick={(e) => selectNode(shapeNode.id, e.evt.shiftKey)}
                  onTap={() => selectNode(shapeNode.id)}
                  onDragMove={(e) => handleNodeDragMove(e, shapeNode)}
                  onDragEnd={(e) => handleNodeDragEnd(e, shapeNode.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, shapeNode.id)}
                />
              );
            }
            if (node.type === 'line') {
              const lineNode = node as LineNode;
              if (lineNode.arrowStart || lineNode.arrowEnd) {
                return (
                  <Arrow
                    key={lineNode.id}
                    id={lineNode.id}
                    x={lineNode.x}
                    y={lineNode.y}
                    points={lineNode.points}
                    stroke={lineNode.stroke}
                    fill={lineNode.stroke}
                    strokeWidth={lineNode.strokeWidth}
                    pointerLength={Math.max(8, (lineNode.strokeWidth || 2) * 3)}
                    pointerWidth={Math.max(8, (lineNode.strokeWidth || 2) * 3)}
                    pointerAtBeginning={Boolean(lineNode.arrowStart)}
                    pointerAtEnding={Boolean(lineNode.arrowEnd)}
                    lineCap={lineNode.lineCap}
                    lineJoin={lineNode.lineJoin}
                    dash={lineNode.dash}
                    rotation={lineNode.rotation}
                    opacity={lineNode.opacity ?? 1}
                    hitStrokeWidth={Math.max(lineNode.strokeWidth, 10)}
                    draggable={!lineNode.locked && activeTool === 'select'}
                    onClick={(e) => selectNode(lineNode.id, e.evt.shiftKey)}
                    onTap={() => selectNode(lineNode.id)}
                    onDragMove={(e) => handleNodeDragMove(e, lineNode)}
                    onDragEnd={(e) => handleNodeDragEnd(e, lineNode.id)}
                    onTransformEnd={(e) => handleTransformEnd(e, lineNode.id)}
                  />
                );
              }
              return (
                <Line
                  key={lineNode.id}
                  id={lineNode.id}
                  x={lineNode.x}
                  y={lineNode.y}
                  points={lineNode.points}
                  stroke={lineNode.stroke}
                  strokeWidth={lineNode.strokeWidth}
                  lineCap={lineNode.lineCap}
                  lineJoin={lineNode.lineJoin}
                  dash={lineNode.dash}
                  rotation={lineNode.rotation}
                  opacity={lineNode.opacity ?? 1}
                  hitStrokeWidth={Math.max(lineNode.strokeWidth, 10)}
                  draggable={!lineNode.locked && activeTool === 'select'}
                  onClick={(e) => selectNode(lineNode.id, e.evt.shiftKey)}
                  onTap={() => selectNode(lineNode.id)}
                  onDragMove={(e) => handleNodeDragMove(e, lineNode)}
                  onDragEnd={(e) => handleNodeDragEnd(e, lineNode.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, lineNode.id)}
                />
              );
            }
            if (node.type === 'barcode' || node.type === 'qr') {
              return (
                <BarcodeNodeRenderer
                  key={node.id}
                  node={node as BarcodeNode}
                  activeTool={activeTool}
                  onSelect={selectNode}
                  onDragMove={handleNodeDragMove}
                  onDragEnd={handleNodeDragEnd}
                  onTransformEnd={handleTransformEnd}
                />
              );
            }
            if (node.type === 'icon') {
              const iconNode = node as IconNode;
              const iconScaleX = iconNode.width / (iconNode.viewBoxWidth || 24);
              const iconScaleY = iconNode.height / (iconNode.viewBoxHeight || 24);
              return (
                <Group
                  key={iconNode.id}
                  id={iconNode.id}
                  x={iconNode.x}
                  y={iconNode.y}
                  width={iconNode.width}
                  height={iconNode.height}
                  rotation={iconNode.rotation || 0}
                  opacity={iconNode.opacity ?? 1}
                  draggable={!iconNode.locked && activeTool === 'select'}
                  onClick={(e) => selectNode(iconNode.id, e.evt.shiftKey)}
                  onTap={() => selectNode(iconNode.id)}
                  onDragMove={(e) => handleNodeDragMove(e, iconNode)}
                  onDragEnd={(e) => handleNodeDragEnd(e, iconNode.id)}
                  onTransformEnd={(e) => handleTransformEnd(e, iconNode.id)}
                >
                  {/* Invisible Hit Area Box so clicks anywhere in the bounding box select & drag */}
                  <Rect
                    width={iconNode.width}
                    height={iconNode.height}
                    fill="rgba(0,0,0,0.001)"
                  />
                  {/* Scaled Vector Path */}
                  <KonvaPath
                    data={iconNode.svgPath}
                    fill={iconNode.fill || '#000000'}
                    stroke={iconNode.stroke}
                    strokeWidth={iconNode.strokeWidth || 0}
                    scaleX={iconScaleX}
                    scaleY={iconScaleY}
                    listening={false}
                  />
                </Group>
              );
            }
            return null;
          })}

          {/* CorelDraw-Style Interactive Guidelines */}
          {showGuides &&
            guidelines.map((guide) => {
              const isHoriz = guide.orientation === 'horizontal';
              const isHovered = hoveredGuideId === guide.id;
              const guidePx = guide.positionMm * PIXELS_PER_MM;

              return (
                <Line
                  key={guide.id}
                  id={guide.id}
                  points={
                    isHoriz
                      ? [-10000, guidePx, 10000, guidePx]
                      : [guidePx, -10000, guidePx, 10000]
                  }
                  stroke={isHovered ? '#2563eb' : '#0284c7'}
                  strokeWidth={1 / localScale}
                  dash={[4 / localScale, 4 / localScale]}
                  hitStrokeWidth={16 / localScale}
                  draggable={activeTool === 'select'}
                  dragBoundFunc={(pos) => {
                    if (isHoriz) {
                      return { x: localPos.x, y: pos.y };
                    } else {
                      return { x: pos.x, y: localPos.y };
                    }
                  }}
                  onMouseEnter={() => setHoveredGuideId(guide.id)}
                  onMouseLeave={() => setHoveredGuideId(null)}
                  onDragMove={(e) => {
                    const rect = stageContainerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    if (isHoriz) {
                      const newStageY = e.target.y();
                      const newPosMm = Math.round(((newStageY - localPos.y) / (PIXELS_PER_MM * localScale)) * 10) / 10;
                      setDraggingExistingGuide({
                        orientation: 'horizontal',
                        posMm: newPosMm,
                        screenX: rect.left + 50,
                        screenY: rect.top + newStageY,
                      });
                    } else {
                      const newStageX = e.target.x();
                      const newPosMm = Math.round(((newStageX - localPos.x) / (PIXELS_PER_MM * localScale)) * 10) / 10;
                      setDraggingExistingGuide({
                        orientation: 'vertical',
                        posMm: newPosMm,
                        screenX: rect.left + newStageX,
                        screenY: rect.top + 50,
                      });
                    }
                  }}
                  onDragEnd={(e) => {
                    if (isHoriz) {
                      const newStageY = e.target.y();
                      if (newStageY < 10) {
                        removeGuideline(guide.id);
                      } else {
                        const newPosMm = Math.round(((newStageY - localPos.y) / (PIXELS_PER_MM * localScale)) * 10) / 10;
                        updateGuideline(guide.id, newPosMm);
                      }
                    } else {
                      const newStageX = e.target.x();
                      if (newStageX < 10) {
                        removeGuideline(guide.id);
                      } else {
                        const newPosMm = Math.round(((newStageX - localPos.x) / (PIXELS_PER_MM * localScale)) * 10) / 10;
                        updateGuideline(guide.id, newPosMm);
                      }
                    }
                    setDraggingExistingGuide(null);
                  }}
                  onDblClick={() => removeGuideline(guide.id)}
                />
              );
            })}

          {/* Active Magnetic Snap Lines */}
          {activeSnapLines.map((line, i) => (
            <Line
              key={`snap_${i}`}
              points={
                line.orientation === 'horizontal'
                  ? [-10000, line.pos, 10000, line.pos]
                  : [line.pos, -10000, line.pos, 10000]
              }
              stroke="#ec4899"
              strokeWidth={1 / localScale}
              dash={[3 / localScale, 3 / localScale]}
              listening={false}
            />
          ))}

          {/* Shift+Drag Marquee Multi-Selection Box */}
          {selectionBox && (
            <Rect
              x={Math.min(selectionBox.startX, selectionBox.curX)}
              y={Math.min(selectionBox.startY, selectionBox.curY)}
              width={Math.abs(selectionBox.curX - selectionBox.startX)}
              height={Math.abs(selectionBox.curY - selectionBox.startY)}
              fill="rgba(37, 99, 235, 0.10)"
              stroke="#2563eb"
              strokeWidth={1 / localScale}
              dash={[4 / localScale, 4 / localScale]}
              listening={false}
            />
          )}

          {/* Transformer */}
          <Transformer
            ref={trRef}
            boundBoxFunc={(oldBox, newBox) => {
              const selectedNode = nodes.find((n) => n.id === selectedNodeId);
              if (selectedNode?.type === 'line') {
                if (Math.max(newBox.width, newBox.height) < 5) return oldBox;
                return newBox;
              }
              if (newBox.width < 5 || newBox.height < 5) return oldBox;
              return newBox;
            }}
            borderStroke="#2563eb"
            borderDash={[4, 4]}
            anchorStroke="#2563eb"
            anchorFill="#ffffff"
            anchorSize={8}
            anchorCornerRadius={2}
          />
        </Layer>
      </Stage>

      {nodes.length === 0 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-white/95 backdrop-blur border border-slate-200 px-3.5 py-2 rounded-full shadow-lg text-xs text-slate-600">
          <span>{activeSide === 'back' ? 'Back side is empty.' : 'Blank card canvas.'}</span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('studio-open'))}
            className="text-blue-600 hover:text-blue-700 font-semibold underline cursor-pointer"
          >
            Browse Starter Presets (Ctrl+O)
          </button>
        </div>
      )}
      </div>
    </div>
  );
}
