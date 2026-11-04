import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type NodeType = 'text' | 'image' | 'shape' | 'line' | 'barcode' | 'qr' | 'icon';

export interface NodeBase {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity?: number;
  locked?: boolean;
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
}

export interface LineNode extends NodeBase {
  type: 'line';
  points: number[];
  stroke: string;
  strokeWidth: number;
  lineCap?: 'butt' | 'round' | 'square';
  lineJoin?: 'miter' | 'round' | 'bevel';
  dash?: number[];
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

export interface Guideline {
  id: string;
  orientation: 'horizontal' | 'vertical';
  positionMm: number; // in mm from card top-left origin (0, 0)
}

export type DesignNode = TextNode | ImageNode | ShapeNode | LineNode | IconNode;

export type ToolType = 'select' | 'text' | 'dynamic' | 'photo' | 'shape' | 'circle' | 'arrow' | 'vertical_line' | 'barcode' | 'pan';

export interface SavedTemplate {
  id: string;
  name: string;
  nodes: DesignNode[];
  cardWidth: number;
  cardHeight: number;
  updatedAt: string;
}

interface DesignState {
  templateName: string;
  savedTemplates: SavedTemplate[];
  nodes: DesignNode[];
  selectedNodeId: string | null;
  cardWidth: number; // in mm (CR80 standard 86mm)
  cardHeight: number; // in mm (CR80 standard 54mm)
  clipboardNode: DesignNode | null;

  // View State (preserved across tab navigation)
  activeTool: ToolType;
  stageScale: number;
  stagePos: { x: number; y: number };

  // Guidelines & Rulers
  guidelines: Guideline[];
  showRulers: boolean;
  showGuides: boolean;

  // Fit to Card and Zoom signals
  fitCardCounter: number;
  zoomAction: { type: 'in' | 'out'; id: number } | null;
  triggerFitCard: () => void;
  triggerZoom: (type: 'in' | 'out') => void;

  // Actions
  setTemplateName: (name: string) => void;
  addNode: (node: DesignNode) => void;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
  deleteNode: (id: string) => void;
  selectNode: (id: string | null) => void;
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

  // Layer ordering & object operations
  duplicateNode: (id: string) => string | null;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;

  // Clipboard
  copyNode: (id: string) => void;
  cutNode: (id: string) => void;
  pasteNode: () => string | null;

  // Template Management & .wid format I/O
  saveTemplate: (name?: string) => SavedTemplate;
  loadTemplate: (id: string) => boolean;
  deleteTemplate: (id: string) => void;
  loadFromWid: (widJson: any) => boolean;
  exportToWidJson: () => string;
}

export const useDesignStore = create<DesignState>()(
  persist(
    (set, get) => ({
      templateName: 'Untitled Template',
      savedTemplates: [],
      nodes: [],
      selectedNodeId: null,
      cardWidth: 86, // FSD CR80 standard 86mm
      cardHeight: 54, // FSD CR80 standard 54mm
      clipboardNode: null,

      activeTool: 'select',
      stageScale: 0,
      stagePos: { x: 0, y: 0 },

      guidelines: [],
      showRulers: true,
      showGuides: true,

      fitCardCounter: 0,
      zoomAction: null,
      triggerFitCard: () => set((state) => ({ fitCardCounter: state.fitCardCounter + 1 })),
      triggerZoom: (type) => set({ zoomAction: { type, id: Date.now() } }),

      setTemplateName: (name) => set({ templateName: name }),
      addNode: (node) => set((state) => ({ nodes: [...state.nodes, node] })),
      updateNode: (id, updates) =>
        set((state) => ({
          nodes: state.nodes.map((n) => (n.id === id ? ({ ...n, ...updates } as DesignNode) : n)),
        })),
      deleteNode: (id) =>
        set((state) => ({
          nodes: state.nodes.filter((n) => n.id !== id),
          selectedNodeId: state.selectedNodeId === id ? null : state.selectedNodeId,
        })),
      selectNode: (id) => set({ selectedNodeId: id }),
      setCardDimensions: (width, height) => set({ cardWidth: width, cardHeight: height }),
      setActiveTool: (tool) => set({ activeTool: tool }),
      setStageScale: (scale) => set({ stageScale: scale }),
      setStagePos: (pos) => set({ stagePos: pos }),
      clearNodes: () => set({ nodes: [], selectedNodeId: null }),

      addGuideline: (orientation, positionMm) => {
        const id = `guide_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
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

      duplicateNode: (id) => {
        const state = get();
        const target = state.nodes.find((n) => n.id === id);
        if (!target) return null;
        const newId = `node_${Date.now()}`;
        const duplicate: DesignNode = {
          ...JSON.parse(JSON.stringify(target)),
          id: newId,
          x: target.x + 10,
          y: target.y + 10,
        };
        set((s) => ({
          nodes: [...s.nodes, duplicate],
          selectedNodeId: newId,
        }));
        return newId;
      },

      bringForward: (id) => {
        set((state) => {
          const index = state.nodes.findIndex((n) => n.id === id);
          if (index < 0 || index === state.nodes.length - 1) return state;
          const newNodes = [...state.nodes];
          const temp = newNodes[index];
          newNodes[index] = newNodes[index + 1];
          newNodes[index + 1] = temp;
          return { nodes: newNodes };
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
          return { nodes: newNodes };
        });
      },

      bringToFront: (id) => {
        set((state) => {
          const node = state.nodes.find((n) => n.id === id);
          if (!node) return state;
          return { nodes: [...state.nodes.filter((n) => n.id !== id), node] };
        });
      },

      sendToBack: (id) => {
        set((state) => {
          const node = state.nodes.find((n) => n.id === id);
          if (!node) return state;
          return { nodes: [node, ...state.nodes.filter((n) => n.id !== id)] };
        });
      },

      copyNode: (id) => {
        const target = get().nodes.find((n) => n.id === id);
        if (target) {
          set({ clipboardNode: JSON.parse(JSON.stringify(target)) });
        }
      },

      cutNode: (id) => {
        const target = get().nodes.find((n) => n.id === id);
        if (target) {
          set({
            clipboardNode: JSON.parse(JSON.stringify(target)),
            nodes: get().nodes.filter((n) => n.id !== id),
            selectedNodeId: null,
          });
        }
      },

      pasteNode: () => {
        const clip = get().clipboardNode;
        if (!clip) return null;
        const newId = `node_${Date.now()}`;
        const pasted: DesignNode = {
          ...JSON.parse(JSON.stringify(clip)),
          id: newId,
          x: clip.x + 15,
          y: clip.y + 15,
        };
        set((s) => ({
          nodes: [...s.nodes, pasted],
          selectedNodeId: newId,
        }));
        return newId;
      },

      saveTemplate: (name) => {
        const state = get();
        const templateName = name || state.templateName || 'Untitled Template';
        const id = `tpl_${Date.now()}`;
        const newTemplate: SavedTemplate = {
          id,
          name: templateName,
          nodes: JSON.parse(JSON.stringify(state.nodes)),
          cardWidth: state.cardWidth,
          cardHeight: state.cardHeight,
          updatedAt: new Date().toISOString(),
        };

        const existingIndex = state.savedTemplates.findIndex((t) => t.name === templateName);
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
        });

        return newTemplate;
      },

      loadTemplate: (id) => {
        const template = get().savedTemplates.find((t) => t.id === id || t.name === id);
        if (!template) return false;
        set({
          templateName: template.name,
          nodes: JSON.parse(JSON.stringify(template.nodes)),
          cardWidth: template.cardWidth || 86,
          cardHeight: template.cardHeight || 54,
          selectedNodeId: null,
        });
        return true;
      },

      deleteTemplate: (id) => {
        set((state) => ({
          savedTemplates: state.savedTemplates.filter((t) => t.id !== id && t.name !== id),
        }));
      },

      loadFromWid: (widJson) => {
        try {
          const data = typeof widJson === 'string' ? JSON.parse(widJson) : widJson;
          if (!data || !Array.isArray(data.nodes)) {
            console.warn('Invalid .wid format: missing nodes array');
            return false;
          }
          set({
            templateName: data.templateName || data.name || 'Imported Template',
            nodes: data.nodes,
            cardWidth: data.cardWidth || 86,
            cardHeight: data.cardHeight || 54,
            selectedNodeId: null,
          });
          return true;
        } catch (e) {
          console.error('Failed to parse .wid JSON:', e);
          return false;
        }
      },

      exportToWidJson: () => {
        const state = get();
        const widPayload = {
          app: 'WhizPoint ID',
          version: '1.0',
          type: 'layout',
          templateName: state.templateName,
          cardWidth: state.cardWidth,
          cardHeight: state.cardHeight,
          nodes: state.nodes,
          exportedAt: new Date().toISOString(),
        };
        return JSON.stringify(widPayload, null, 2);
      },
    }),
    {
      name: 'design-storage',
      partialize: (state) => ({
        templateName: state.templateName,
        savedTemplates: state.savedTemplates,
        nodes: state.nodes,
        cardWidth: state.cardWidth,
        cardHeight: state.cardHeight,
      }),
    }
  )
);
