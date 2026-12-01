import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createIndexedDBStorage } from '@/services/idbStorage';
import { parseWidInput, resolveWidAssets } from '@/services/packageService';

export type NodeType = 'text' | 'image' | 'shape' | 'line' | 'barcode' | 'qr' | 'icon';
export type CardSide = 'front' | 'back';

let uniqueIdCounter = 0;
export function createUniqueId(prefix: string = 'node'): string {
  uniqueIdCounter += 1;
  return `${prefix}_${Date.now()}_${uniqueIdCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

export interface NodeBase {
  id: string;
  type: NodeType;
  label?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity?: number;
  locked?: boolean;
  hidden?: boolean;
}

export interface TextNode extends NodeBase {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  align: 'left' | 'center' | 'right' | 'justify';
  isDynamic?: boolean;
  boundColumn?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  cornerRadius?: number;
  padding?: number;
  autoFit?: boolean;
  wordWrap?: boolean;
}

export interface ImageNode extends NodeBase {
  type: 'image';
  src?: string;
  fit: 'fill' | 'contain' | 'cover';
  isDynamic?: boolean;
  boundColumn?: string;
  isPhotoPlaceholder?: boolean;
  cornerRadius?: number;
  borderColor?: string;
  borderWidth?: number;
  placeholderText?: string;
  placeholderTextColor?: string;
  placeholderBg?: string;
}

export interface ShapeNode extends NodeBase {
  type: 'shape';
  shapeType: 'rect' | 'circle' | 'ellipse' | 'polygon';
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
  sides?: number;
}

export interface LineNode extends NodeBase {
  type: 'line';
  points: number[];
  stroke: string;
  strokeWidth: number;
  lineCap?: 'butt' | 'round' | 'square';
  lineJoin?: 'miter' | 'round' | 'bevel';
  dash?: number[];
  arrowStart?: boolean;
  arrowEnd?: boolean;
}

export interface BarcodeNode extends NodeBase {
  type: 'barcode' | 'qr';
  format: 'code128' | 'qr';
  value: string;
  fill: string;
  backgroundColor?: string;
  showText?: boolean;
  fontSize?: number;
  padding?: number;
}

export interface IconNode extends NodeBase {
  type: 'icon';
  iconName: string;
  svgPath: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface CardBackground {
  type: 'solid' | 'gradient';
  color: string;
  gradientColor?: string;
  gradientDirection?: 'horizontal' | 'vertical' | 'diagonal';
}

export const DEFAULT_CARD_BACKGROUND: CardBackground = {
  type: 'solid',
  color: '#ffffff',
  gradientColor: '#f1f5f9',
  gradientDirection: 'vertical',
};

export interface Guideline {
  id: string;
  orientation: 'horizontal' | 'vertical';
  positionMm: number; // in mm from card top-left origin (0, 0)
}

export type DesignNode = TextNode | ImageNode | ShapeNode | LineNode | BarcodeNode | IconNode;

export type ToolType =
  | 'select'
  | 'text'
  | 'dynamic'
  | 'photo'
  | 'shape'
  | 'circle'
  | 'polygon'
  | 'arrow'
  | 'vertical_line'
  | 'barcode'
  | 'qr'
  | 'pan';

export interface SavedTemplate {
  id: string;
  name: string;
  nodes: DesignNode[];
  backNodes?: DesignNode[];
  frontBackground?: CardBackground;
  backBackground?: CardBackground;
  cardWidth: number;
  cardHeight: number;
  updatedAt: string;
}

const MAX_HISTORY_STEPS = 50;

function cloneNodes(nodes: DesignNode[]): DesignNode[] {
  return JSON.parse(JSON.stringify(nodes));
}

// Track rapid consecutive property edits to the same node so Undo steps coalesce cleanly
let lastUpdateCoalesce: { id: string; time: number } | null = null;

function syncActiveSide(
  state: { activeSide: CardSide; frontNodes: DesignNode[]; backNodes: DesignNode[] },
  nextNodes: DesignNode[]
): { nodes: DesignNode[]; frontNodes: DesignNode[]; backNodes: DesignNode[] } {
  return state.activeSide === 'front'
    ? { nodes: nextNodes, frontNodes: nextNodes, backNodes: state.backNodes }
    : { nodes: nextNodes, frontNodes: state.frontNodes, backNodes: nextNodes };
}

interface DesignState {
  templateName: string;
  savedTemplates: SavedTemplate[];
  activeSide: CardSide;
  nodes: DesignNode[];
  frontNodes: DesignNode[];
  backNodes: DesignNode[];
  frontBackground: CardBackground;
  backBackground: CardBackground;
  selectedNodeId: string | null;
  selectedNodeIds: string[];
  cardWidth: number; // in mm (CR80 standard 86mm)
  cardHeight: number; // in mm (CR80 standard 54mm)
  clipboardNode: DesignNode | null;
  clipboardNodes: DesignNode[];
  designRevision: number;
  cleanRevision: number;
  currentFilePath: string | null;
  isDirty: boolean;
  lastSavedAt: string | null;

  // Undo / Redo history stacks (per active side)
  historyPast: DesignNode[][];
  historyFuture: DesignNode[][];

  // View State (preserved across tab navigation)
  activeTool: ToolType;
  stageScale: number;
  stagePos: { x: number; y: number };

  // Guidelines & Rulers
  guidelines: Guideline[];
  showRulers: boolean;
  showGuides: boolean;
  snapToGuides: boolean;

  // Fit to Card and Zoom signals
  fitCardCounter: number;
  zoomAction: { type: 'in' | 'out'; id: number } | null;
  triggerFitCard: () => void;
  triggerZoom: (type: 'in' | 'out') => void;

  // Undo / Redo actions
  undo: () => boolean;
  redo: () => boolean;

  // Side & Background actions
  switchSide: (side: CardSide) => void;
  setCardBackground: (bg: Partial<CardBackground>, side?: CardSide) => void;

  // Actions
  setTemplateName: (name: string) => void;
  addNode: (node: DesignNode) => void;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
  deleteNode: (id: string) => void;
  deleteSelectedNodes: () => void;
  selectNode: (id: string | null, additive?: boolean) => void;
  selectNodes: (ids: string[]) => void;
  selectAllNodes: () => void;
  setCardDimensions: (width: number, height: number) => void;
  setActiveTool: (tool: ToolType) => void;
  setStageScale: (scale: number) => void;
  setStagePos: (pos: { x: number; y: number }) => void;
  clearNodes: () => void;

  // Guideline operations
  addGuideline: (orientation: 'horizontal' | 'vertical', positionMm: number) => string;
  updateGuideline: (id: string, positionMm: number) => void;
  removeGuideline: (id: string) => void;
  clearGuidelines: () => void;
  setShowRulers: (show: boolean) => void;
  setShowGuides: (show: boolean) => void;
  toggleRulers: () => void;
  toggleGuides: () => void;
  toggleSnapToGuides: () => void;

  // Alignment & Layer ordering & object operations
  alignNodes: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distributeNodes: (axis: 'horizontal' | 'vertical') => void;
  nudgeSelectedNodes: (dx: number, dy: number) => void;
  duplicateNode: (id: string) => string | null;
  duplicateSelectedNodes: () => string[];
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;

  // Clipboard
  copyNode: (id: string) => void;
  copySelectedNodes: () => void;
  cutNode: (id: string) => void;
  cutSelectedNodes: () => void;
  pasteNode: () => string | null;

  // Template Management & .wid format I/O
  setCurrentFilePath: (filePath: string | null) => void;
  markSaved: (filePath?: string | null) => void;
  saveTemplate: (name?: string) => SavedTemplate;
  loadTemplate: (id: string) => boolean;
  loadStarterTemplate: (template: SavedTemplate) => void;
  deleteTemplate: (id: string) => void;
  loadFromWid: (widJson: any, filePath?: string | null) => boolean;
  exportToWidJson: () => string;
}

export const useDesignStore = create<DesignState>()(
  persist(
    (set, get) => ({
      templateName: 'Untitled Template',
      savedTemplates: [],
      activeSide: 'front',
      nodes: [],
      frontNodes: [],
      backNodes: [],
      frontBackground: { ...DEFAULT_CARD_BACKGROUND },
      backBackground: { ...DEFAULT_CARD_BACKGROUND },
      selectedNodeId: null,
      selectedNodeIds: [],
      cardWidth: 86,
      cardHeight: 54,
      clipboardNode: null,
      clipboardNodes: [],
      designRevision: 1,
      cleanRevision: 1,
      currentFilePath: null,
      isDirty: false,
      lastSavedAt: null,

      historyPast: [],
      historyFuture: [],

      activeTool: 'select',
      stageScale: 0,
      stagePos: { x: 0, y: 0 },

      guidelines: [],
      showRulers: true,
      showGuides: true,
      snapToGuides: true,

      fitCardCounter: 0,
      zoomAction: null,
      triggerFitCard: () => set((state) => ({ fitCardCounter: state.fitCardCounter + 1 })),
      triggerZoom: (type) => set({ zoomAction: { type, id: Date.now() } }),

      undo: () => {
        const state = get();
        if (state.historyPast.length === 0) return false;
        const previous = state.historyPast[state.historyPast.length - 1];
        const newPast = state.historyPast.slice(0, -1);
        const newFuture = [cloneNodes(state.nodes), ...state.historyFuture].slice(0, MAX_HISTORY_STEPS);
        lastUpdateCoalesce = null;
        const restored = cloneNodes(previous);
        set({
          ...syncActiveSide(state, restored),
          historyPast: newPast,
          historyFuture: newFuture,
          selectedNodeId: null,
          selectedNodeIds: [],
          designRevision: state.designRevision + 1,
        });
        return true;
      },

      redo: () => {
        const state = get();
        if (state.historyFuture.length === 0) return false;
        const next = state.historyFuture[0];
        const newFuture = state.historyFuture.slice(1);
        const newPast = [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS);
        lastUpdateCoalesce = null;
        const restored = cloneNodes(next);
        set({
          ...syncActiveSide(state, restored),
          historyPast: newPast,
          historyFuture: newFuture,
          selectedNodeId: null,
          selectedNodeIds: [],
          designRevision: state.designRevision + 1,
        });
        return true;
      },

      switchSide: (side) => {
        const state = get();
        if (state.activeSide === side) return;
        lastUpdateCoalesce = null;
        const savedCurrent = cloneNodes(state.nodes);
        const nextFront = state.activeSide === 'front' ? savedCurrent : state.frontNodes;
        const nextBack = state.activeSide === 'back' ? savedCurrent : state.backNodes;
        const targetNodes = cloneNodes(side === 'front' ? nextFront : nextBack);
        const nextRev = state.designRevision + 1;
        set({
          activeSide: side,
          nodes: targetNodes,
          frontNodes: nextFront,
          backNodes: nextBack,
          selectedNodeId: null,
          selectedNodeIds: [],
          historyPast: [],
          historyFuture: [],
          designRevision: nextRev,
          ...(state.isDirty ? {} : { cleanRevision: nextRev }),
        });
      },

      setCardBackground: (bg, side) =>
        set((state) => {
          const targetSide = side || state.activeSide;
          return targetSide === 'front'
            ? {
                frontBackground: { ...state.frontBackground, ...bg },
                designRevision: state.designRevision + 1,
              }
            : {
                backBackground: { ...state.backBackground, ...bg },
                designRevision: state.designRevision + 1,
              };
        }),

      setTemplateName: (name) => set({ templateName: name }),

      addNode: (node) =>
        set((state) => {
          lastUpdateCoalesce = null;
          const nextNodes = [...state.nodes, node];
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            designRevision: state.designRevision + 1,
          };
        }),

      updateNode: (id, updates) =>
        set((state) => {
          const now = Date.now();
          const shouldCoalesce =
            lastUpdateCoalesce !== null &&
            lastUpdateCoalesce.id === id &&
            now - lastUpdateCoalesce.time < 500;
          lastUpdateCoalesce = { id, time: now };

          const nextNodes = state.nodes.map((n) => (n.id === id ? ({ ...n, ...updates } as DesignNode) : n));
          return {
            historyPast: shouldCoalesce
              ? state.historyPast
              : [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            designRevision: state.designRevision + 1,
          };
        }),

      deleteNode: (id) =>
        set((state) => {
          const target = state.nodes.find((n) => n.id === id);
          if (!target || target.locked) return state;
          lastUpdateCoalesce = null;
          const nextNodes = state.nodes.filter((n) => n.id !== id);
          const nextSelected = state.selectedNodeIds.filter((sid) => sid !== id);
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            selectedNodeIds: nextSelected,
            selectedNodeId: nextSelected[nextSelected.length - 1] ?? null,
            designRevision: state.designRevision + 1,
          };
        }),

      deleteSelectedNodes: () =>
        set((state) => {
          const idsToRemove = new Set(
            state.selectedNodeIds.filter((id) => {
              const n = state.nodes.find((node) => node.id === id);
              return n && !n.locked;
            })
          );
          if (idsToRemove.size === 0 && state.selectedNodeId) {
            const n = state.nodes.find((node) => node.id === state.selectedNodeId);
            if (n && !n.locked) idsToRemove.add(n.id);
          }
          if (idsToRemove.size === 0) return state;

          lastUpdateCoalesce = null;
          const nextNodes = state.nodes.filter((n) => !idsToRemove.has(n.id));
          const nextSelected = state.selectedNodeIds.filter((id) => !idsToRemove.has(id));
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            selectedNodeIds: nextSelected,
            selectedNodeId: nextSelected[nextSelected.length - 1] ?? null,
            designRevision: state.designRevision + 1,
          };
        }),

      selectNode: (id, additive = false) =>
        set((state) => {
          if (!id) {
            return { selectedNodeId: null, selectedNodeIds: [] };
          }
          if (!additive) {
            return { selectedNodeId: id, selectedNodeIds: [id] };
          }
          const exists = state.selectedNodeIds.includes(id);
          const nextIds = exists
            ? state.selectedNodeIds.filter((sid) => sid !== id)
            : [...state.selectedNodeIds, id];
          return {
            selectedNodeIds: nextIds,
            selectedNodeId: nextIds[nextIds.length - 1] ?? null,
          };
        }),

      selectNodes: (ids) =>
        set({
          selectedNodeIds: ids,
          selectedNodeId: ids[ids.length - 1] ?? null,
        }),

      selectAllNodes: () =>
        set((state) => {
          const ids = state.nodes.filter((n) => !n.hidden && !n.locked).map((n) => n.id);
          return {
            selectedNodeIds: ids,
            selectedNodeId: ids[ids.length - 1] ?? null,
          };
        }),

      setCardDimensions: (width, height) =>
        set((state) => ({
          cardWidth: Math.max(20, Math.min(300, width)),
          cardHeight: Math.max(20, Math.min(300, height)),
          designRevision: state.designRevision + 1,
        })),

      setActiveTool: (tool) => set({ activeTool: tool }),
      setStageScale: (scale) => set({ stageScale: scale }),
      setStagePos: (pos) => set({ stagePos: pos }),

      clearNodes: () =>
        set((state) => {
          lastUpdateCoalesce = null;
          const nextRev = state.designRevision + 1;
          return {
            historyPast:
              state.nodes.length > 0
                ? [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS)
                : state.historyPast,
            historyFuture: [],
            activeSide: 'front',
            nodes: [],
            frontNodes: [],
            backNodes: [],
            frontBackground: { ...DEFAULT_CARD_BACKGROUND },
            backBackground: { ...DEFAULT_CARD_BACKGROUND },
            selectedNodeId: null,
            selectedNodeIds: [],
            designRevision: nextRev,
            cleanRevision: nextRev,
            currentFilePath: null,
            isDirty: false,
          };
        }),

      addGuideline: (orientation, positionMm) => {
        const id = createUniqueId('guide');
        set((state) => ({
          guidelines: [...state.guidelines, { id, orientation, positionMm }],
        }));
        return id;
      },
      updateGuideline: (id, positionMm) =>
        set((state) => ({
          guidelines: state.guidelines.map((g) => (g.id === id ? { ...g, positionMm } : g)),
        })),
      removeGuideline: (id) =>
        set((state) => ({
          guidelines: state.guidelines.filter((g) => g.id !== id),
        })),
      clearGuidelines: () => set({ guidelines: [] }),
      setShowRulers: (show) => set({ showRulers: show }),
      setShowGuides: (show) => set({ showGuides: show }),
      toggleRulers: () => set((state) => ({ showRulers: !state.showRulers })),
      toggleGuides: () => set((state) => ({ showGuides: !state.showGuides })),
      toggleSnapToGuides: () => set((state) => ({ snapToGuides: !state.snapToGuides })),

      alignNodes: (alignment) =>
        set((state) => {
          const ids = state.selectedNodeIds.length > 0
            ? state.selectedNodeIds
            : state.selectedNodeId
            ? [state.selectedNodeId]
            : [];
          const targets = state.nodes.filter((n) => ids.includes(n.id) && !n.locked);
          if (targets.length === 0) return state;

          const cardPxW = state.cardWidth * 4;
          const cardPxH = state.cardHeight * 4;

          // When 1 node selected, align relative to card surface; when 2+, align relative to selection bounding box
          const minX = targets.length === 1 ? 0 : Math.min(...targets.map((n) => n.x));
          const minY = targets.length === 1 ? 0 : Math.min(...targets.map((n) => n.y));
          const maxX = targets.length === 1 ? cardPxW : Math.max(...targets.map((n) => n.x + n.width));
          const maxY = targets.length === 1 ? cardPxH : Math.max(...targets.map((n) => n.y + n.height));
          const centerX = (minX + maxX) / 2;
          const centerY = (minY + maxY) / 2;

          const targetSet = new Set(targets.map((t) => t.id));
          const nextNodes = state.nodes.map((n) => {
            if (!targetSet.has(n.id)) return n;
            switch (alignment) {
              case 'left': return { ...n, x: Math.round(minX) };
              case 'center': return { ...n, x: Math.round(centerX - n.width / 2) };
              case 'right': return { ...n, x: Math.round(maxX - n.width) };
              case 'top': return { ...n, y: Math.round(minY) };
              case 'middle': return { ...n, y: Math.round(centerY - n.height / 2) };
              case 'bottom': return { ...n, y: Math.round(maxY - n.height) };
              default: return n;
            }
          });

          lastUpdateCoalesce = null;
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            designRevision: state.designRevision + 1,
          };
        }),

      distributeNodes: (axis) =>
        set((state) => {
          const ids = state.selectedNodeIds;
          const targets = state.nodes.filter((n) => ids.includes(n.id) && !n.locked);
          if (targets.length < 3) return state;

          const sorted = [...targets].sort((a, b) => (axis === 'horizontal' ? a.x - b.x : a.y - b.y));
          const posMap = new Map<string, number>();

          if (axis === 'horizontal') {
            const totalW = sorted.reduce((acc, n) => acc + n.width, 0);
            const minX = sorted[0].x;
            const maxRight = Math.max(...sorted.map((n) => n.x + n.width));
            const gap = (maxRight - minX - totalW) / (sorted.length - 1);
            let curX = minX;
            for (const n of sorted) {
              posMap.set(n.id, Math.round(curX));
              curX += n.width + gap;
            }
          } else {
            const totalH = sorted.reduce((acc, n) => acc + n.height, 0);
            const minY = sorted[0].y;
            const maxBottom = Math.max(...sorted.map((n) => n.y + n.height));
            const gap = (maxBottom - minY - totalH) / (sorted.length - 1);
            let curY = minY;
            for (const n of sorted) {
              posMap.set(n.id, Math.round(curY));
              curY += n.height + gap;
            }
          }

          const nextNodes = state.nodes.map((n) => {
            const v = posMap.get(n.id);
            if (v === undefined) return n;
            return axis === 'horizontal' ? { ...n, x: v } : { ...n, y: v };
          });

          lastUpdateCoalesce = null;
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            designRevision: state.designRevision + 1,
          };
        }),

      nudgeSelectedNodes: (dx, dy) =>
        set((state) => {
          const ids = new Set(
            state.selectedNodeIds.length > 0
              ? state.selectedNodeIds
              : state.selectedNodeId
              ? [state.selectedNodeId]
              : []
          );
          if (ids.size === 0) return state;

          let changed = false;
          const nextNodes = state.nodes.map((n) => {
            if (!ids.has(n.id) || n.locked) return n;
            changed = true;
            return {
              ...n,
              x: Math.round((n.x + dx) * 10) / 10,
              y: Math.round((n.y + dy) * 10) / 10,
            };
          });
          if (!changed) return state;

          const now = Date.now();
          const coalesceKey = `nudge_${Array.from(ids).join(',')}`;
          const shouldCoalesce =
            lastUpdateCoalesce !== null &&
            lastUpdateCoalesce.id === coalesceKey &&
            now - lastUpdateCoalesce.time < 500;
          lastUpdateCoalesce = { id: coalesceKey, time: now };

          return {
            historyPast: shouldCoalesce
              ? state.historyPast
              : [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            designRevision: state.designRevision + 1,
          };
        }),

      duplicateNode: (id) => {
        const state = get();
        const target = state.nodes.find((n) => n.id === id);
        if (!target) return null;
        const newId = createUniqueId('node');
        const duplicate: DesignNode = {
          ...JSON.parse(JSON.stringify(target)),
          id: newId,
          locked: false,
          x: target.x + 10,
          y: target.y + 10,
        };
        lastUpdateCoalesce = null;
        const nextNodes = [...state.nodes, duplicate];
        set({
          historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
          historyFuture: [],
          ...syncActiveSide(state, nextNodes),
          selectedNodeId: newId,
          selectedNodeIds: [newId],
          designRevision: state.designRevision + 1,
        });
        return newId;
      },

      duplicateSelectedNodes: () => {
        const state = get();
        const ids = state.selectedNodeIds.length > 0
          ? state.selectedNodeIds
          : state.selectedNodeId
          ? [state.selectedNodeId]
          : [];
        const targets = state.nodes.filter((n) => ids.includes(n.id));
        if (targets.length === 0) return [];
        const created: DesignNode[] = targets.map((t) => ({
          ...JSON.parse(JSON.stringify(t)),
          id: createUniqueId('node'),
          locked: false,
          x: t.x + 10,
          y: t.y + 10,
        }));
        const createdIds = created.map((c) => c.id);
        lastUpdateCoalesce = null;
        const nextNodes = [...state.nodes, ...created];
        set({
          historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
          historyFuture: [],
          ...syncActiveSide(state, nextNodes),
          selectedNodeIds: createdIds,
          selectedNodeId: createdIds[createdIds.length - 1] ?? null,
          designRevision: state.designRevision + 1,
        });
        return createdIds;
      },

      bringForward: (id) => {
        set((state) => {
          const index = state.nodes.findIndex((n) => n.id === id);
          if (index < 0 || index === state.nodes.length - 1) return state;
          const newNodes = [...state.nodes];
          const temp = newNodes[index];
          newNodes[index] = newNodes[index + 1];
          newNodes[index + 1] = temp;
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, newNodes),
            designRevision: state.designRevision + 1,
          };
        });
      },

      sendBackward: (id) => {
        set((state) => {
          const index = state.nodes.findIndex((n) => n.id === id);
          if (index <= 0) return state;
          const newNodes = [...state.nodes];
          const temp = newNodes[index];
          newNodes[index] = newNodes[index - 1];
          newNodes[index - 1] = temp;
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, newNodes),
            designRevision: state.designRevision + 1,
          };
        });
      },

      bringToFront: (id) => {
        set((state) => {
          const node = state.nodes.find((n) => n.id === id);
          if (!node) return state;
          const newNodes = [...state.nodes.filter((n) => n.id !== id), node];
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, newNodes),
            designRevision: state.designRevision + 1,
          };
        });
      },

      sendToBack: (id) => {
        set((state) => {
          const node = state.nodes.find((n) => n.id === id);
          if (!node) return state;
          const newNodes = [node, ...state.nodes.filter((n) => n.id !== id)];
          return {
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, newNodes),
            designRevision: state.designRevision + 1,
          };
        });
      },

      copyNode: (id) => {
        const target = get().nodes.find((n) => n.id === id);
        if (target) {
          const cloned = JSON.parse(JSON.stringify(target));
          set({ clipboardNode: cloned, clipboardNodes: [cloned] });
        }
      },

      copySelectedNodes: () => {
        const state = get();
        const ids = state.selectedNodeIds.length > 0
          ? state.selectedNodeIds
          : state.selectedNodeId
          ? [state.selectedNodeId]
          : [];
        const targets = state.nodes.filter((n) => ids.includes(n.id));
        if (targets.length === 0) return;
        const cloned: DesignNode[] = JSON.parse(JSON.stringify(targets));
        set({ clipboardNodes: cloned, clipboardNode: cloned[0] });
      },

      cutNode: (id) => {
        const state = get();
        const target = state.nodes.find((n) => n.id === id);
        if (target && !target.locked) {
          lastUpdateCoalesce = null;
          const cloned = JSON.parse(JSON.stringify(target));
          const nextNodes = state.nodes.filter((n) => n.id !== id);
          const nextSelected = state.selectedNodeIds.filter((sid) => sid !== id);
          set({
            clipboardNode: cloned,
            clipboardNodes: [cloned],
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            ...syncActiveSide(state, nextNodes),
            selectedNodeIds: nextSelected,
            selectedNodeId: nextSelected[nextSelected.length - 1] ?? null,
            designRevision: state.designRevision + 1,
          });
        }
      },

      cutSelectedNodes: () => {
        const state = get();
        const ids = state.selectedNodeIds.length > 0
          ? state.selectedNodeIds
          : state.selectedNodeId
          ? [state.selectedNodeId]
          : [];
        const targets = state.nodes.filter((n) => ids.includes(n.id) && !n.locked);
        if (targets.length === 0) return;
        const cutIds = new Set(targets.map((t) => t.id));
        const cloned: DesignNode[] = JSON.parse(JSON.stringify(targets));
        lastUpdateCoalesce = null;
        const nextNodes = state.nodes.filter((n) => !cutIds.has(n.id));
        const nextSelected = state.selectedNodeIds.filter((sid) => !cutIds.has(sid));
        set({
          clipboardNodes: cloned,
          clipboardNode: cloned[0],
          historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
          historyFuture: [],
          ...syncActiveSide(state, nextNodes),
          selectedNodeIds: nextSelected,
          selectedNodeId: nextSelected[nextSelected.length - 1] ?? null,
          designRevision: state.designRevision + 1,
        });
      },

      pasteNode: () => {
        const state = get();
        const items = state.clipboardNodes.length > 0
          ? state.clipboardNodes
          : state.clipboardNode
          ? [state.clipboardNode]
          : [];
        if (items.length === 0) return null;

        const pasted: DesignNode[] = items.map((item) => ({
          ...JSON.parse(JSON.stringify(item)),
          id: createUniqueId('node'),
          locked: false,
          x: item.x + 15,
          y: item.y + 15,
        }));
        const pastedIds = pasted.map((p) => p.id);
        lastUpdateCoalesce = null;
        const nextNodes = [...state.nodes, ...pasted];
        set({
          historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
          historyFuture: [],
          ...syncActiveSide(state, nextNodes),
          selectedNodeIds: pastedIds,
          selectedNodeId: pastedIds[pastedIds.length - 1] ?? null,
          designRevision: state.designRevision + 1,
        });
        return pastedIds[pastedIds.length - 1] ?? null;
      },

      setCurrentFilePath: (filePath) => set({ currentFilePath: filePath }),

      markSaved: (filePath) =>
        set((state) => ({
          currentFilePath: filePath !== undefined ? filePath : state.currentFilePath,
          cleanRevision: state.designRevision,
          isDirty: false,
          lastSavedAt: new Date().toISOString(),
        })),

      saveTemplate: (name) => {
        const state = get();
        const templateName = name?.trim() || state.templateName || 'Untitled Template';
        const existingIndex = state.savedTemplates.findIndex((t) => t.name === templateName);
        const existingId = existingIndex >= 0 ? state.savedTemplates[existingIndex].id : createUniqueId('tpl');

        const currentFront = state.activeSide === 'front' ? state.nodes : state.frontNodes;
        const currentBack = state.activeSide === 'back' ? state.nodes : state.backNodes;

        const newTemplate: SavedTemplate = {
          id: existingId,
          name: templateName,
          nodes: cloneNodes(currentFront),
          backNodes: cloneNodes(currentBack),
          frontBackground: { ...state.frontBackground },
          backBackground: { ...state.backBackground },
          cardWidth: state.cardWidth,
          cardHeight: state.cardHeight,
          updatedAt: new Date().toISOString(),
        };

        let updatedTemplates: SavedTemplate[];
        if (existingIndex >= 0) {
          updatedTemplates = [...state.savedTemplates];
          updatedTemplates[existingIndex] = newTemplate;
        } else {
          updatedTemplates = [...state.savedTemplates, newTemplate];
        }

        set({
          templateName,
          savedTemplates: updatedTemplates,
          cleanRevision: state.designRevision,
          isDirty: false,
          lastSavedAt: new Date().toISOString(),
        });

        return newTemplate;
      },

      loadTemplate: (id) => {
        const state = get();
        const template = state.savedTemplates.find((t) => t.id === id || t.name === id);
        if (!template) return false;
        lastUpdateCoalesce = null;
        const front = cloneNodes(template.nodes || []);
        const back = cloneNodes(template.backNodes || []);
        const nextRev = state.designRevision + 1;
        set({
          historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
          historyFuture: [],
          templateName: template.name,
          activeSide: 'front',
          nodes: front,
          frontNodes: front,
          backNodes: back,
          frontBackground: template.frontBackground ? { ...template.frontBackground } : { ...DEFAULT_CARD_BACKGROUND },
          backBackground: template.backBackground ? { ...template.backBackground } : { ...DEFAULT_CARD_BACKGROUND },
          cardWidth: template.cardWidth || 86,
          cardHeight: template.cardHeight || 54,
          selectedNodeId: null,
          selectedNodeIds: [],
          designRevision: nextRev,
          cleanRevision: nextRev,
          currentFilePath: null,
          isDirty: false,
        });
        return true;
      },

      loadStarterTemplate: (template) => {
        const state = get();
        lastUpdateCoalesce = null;
        const front = cloneNodes(template.nodes || []);
        const back = cloneNodes(template.backNodes || []);
        const nextRev = state.designRevision + 1;
        set({
          historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
          historyFuture: [],
          templateName: template.name,
          activeSide: 'front',
          nodes: front,
          frontNodes: front,
          backNodes: back,
          frontBackground: template.frontBackground ? { ...template.frontBackground } : { ...DEFAULT_CARD_BACKGROUND },
          backBackground: template.backBackground ? { ...template.backBackground } : { ...DEFAULT_CARD_BACKGROUND },
          cardWidth: template.cardWidth || 86,
          cardHeight: template.cardHeight || 54,
          selectedNodeId: null,
          selectedNodeIds: [],
          designRevision: nextRev,
          cleanRevision: nextRev,
          currentFilePath: null,
          isDirty: false,
        });
      },

      deleteTemplate: (id) => {
        set((state) => ({
          savedTemplates: state.savedTemplates.filter((t) => t.id !== id && t.name !== id),
        }));
      },

      loadFromWid: (widInput, filePath) => {
        try {
          const data =
            typeof widInput === 'string' ||
            widInput instanceof Uint8Array ||
            widInput instanceof ArrayBuffer
              ? parseWidInput(widInput)
              : resolveWidAssets(widInput);
          if (!data || !Array.isArray(data.nodes)) {
            console.warn('Invalid .wid format: missing nodes array');
            return false;
          }
          const state = get();
          lastUpdateCoalesce = null;
          const front = cloneNodes(data.nodes || []);
          const back = Array.isArray(data.backNodes) ? cloneNodes(data.backNodes) : [];
          const nextRev = state.designRevision + 1;
          set({
            historyPast: [...state.historyPast, cloneNodes(state.nodes)].slice(-MAX_HISTORY_STEPS),
            historyFuture: [],
            templateName: data.templateName || data.name || 'Imported Template',
            activeSide: 'front',
            nodes: front,
            frontNodes: front,
            backNodes: back,
            frontBackground: data.frontBackground ? { ...data.frontBackground } : { ...DEFAULT_CARD_BACKGROUND },
            backBackground: data.backBackground ? { ...data.backBackground } : { ...DEFAULT_CARD_BACKGROUND },
            cardWidth: data.cardWidth || 86,
            cardHeight: data.cardHeight || 54,
            selectedNodeId: null,
            selectedNodeIds: [],
            designRevision: nextRev,
            cleanRevision: nextRev,
            currentFilePath: filePath !== undefined ? filePath : null,
            isDirty: false,
          });
          return true;
        } catch (e) {
          console.error('Failed to parse .wid JSON:', e);
          return false;
        }
      },

      exportToWidJson: () => {
        const state = get();
        const front = state.activeSide === 'front' ? state.nodes : state.frontNodes;
        const back = state.activeSide === 'back' ? state.nodes : state.backNodes;
        const widPayload = {
          app: 'WhizPoint ID',
          version: '2.0',
          type: 'layout',
          templateName: state.templateName,
          cardWidth: state.cardWidth,
          cardHeight: state.cardHeight,
          nodes: front,
          backNodes: back,
          frontBackground: state.frontBackground,
          backBackground: state.backBackground,
          exportedAt: new Date().toISOString(),
        };
        return JSON.stringify(widPayload, null, 2);
      },
    }),
    {
      name: 'whizpoint-design-storage',
      storage: createJSONStorage(() => createIndexedDBStorage('design-storage')),
      partialize: (state) => ({
        templateName: state.templateName,
        savedTemplates: state.savedTemplates,
        activeSide: state.activeSide,
        nodes: state.nodes,
        frontNodes: state.frontNodes,
        backNodes: state.backNodes,
        frontBackground: state.frontBackground,
        backBackground: state.backBackground,
        cardWidth: state.cardWidth,
        cardHeight: state.cardHeight,
        guidelines: state.guidelines,
        currentFilePath: state.currentFilePath,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (!state.frontNodes?.length && state.nodes?.length && state.activeSide !== 'back') {
          state.frontNodes = cloneNodes(state.nodes);
        }
        if (!state.frontBackground) state.frontBackground = { ...DEFAULT_CARD_BACKGROUND };
        if (!state.backBackground) state.backBackground = { ...DEFAULT_CARD_BACKGROUND };
        if (!state.selectedNodeIds) state.selectedNodeIds = [];
        state.isDirty = false;
        state.cleanRevision = state.designRevision;
      },
    }
  )
);

if (typeof window !== 'undefined') {
  useDesignStore.subscribe((state, prev) => {
    if (state.designRevision !== prev.designRevision && state.designRevision !== state.cleanRevision) {
      if (!state.isDirty) {
        useDesignStore.setState({ isDirty: true });
      }
      window.electronAPI?.setDocumentDirty?.(true);
    } else if (state.isDirty !== prev.isDirty) {
      window.electronAPI?.setDocumentDirty?.(state.isDirty);
    }
  });
}
