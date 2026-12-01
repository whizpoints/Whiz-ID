import { useEffect } from 'react';
import { TopRibbon } from '@/components/ribbon/TopRibbon';
import { LeftToolbox } from '@/components/toolbox/LeftToolbox';
import { RightProperties } from '@/components/properties/RightProperties';
import { BottomPalette } from '@/components/palette/BottomPalette';
import { DesignCanvas } from '@/components/canvas/DesignCanvas';
import { useDesignStore } from '@/store/useDesignStore';

export function TemplateStudio() {
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditingInput =
        tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);

      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const keyLower = e.key.toLowerCase();

      // File / Project shortcuts work globally (even when an input has focus, prevent browser defaults)
      if (ctrlOrMeta && keyLower === 's') {
        e.preventDefault();
        if (e.shiftKey) {
          window.dispatchEvent(new CustomEvent('studio-save-as'));
        } else {
          window.dispatchEvent(new CustomEvent('studio-save'));
        }
        return;
      }

      if (ctrlOrMeta && keyLower === 'o') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('studio-open'));
        return;
      }

      if (ctrlOrMeta && keyLower === 'n') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('studio-new'));
        return;
      }

      if (ctrlOrMeta && keyLower === 'e') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('studio-export-png'));
        return;
      }

      // Remaining canvas/editing shortcuts should not hijack typing inside inputs/textareas
      if (isEditingInput) {
        return;
      }

      const store = useDesignStore.getState();

      if (ctrlOrMeta && keyLower === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          store.redo();
        } else {
          store.undo();
        }
        return;
      }

      if (ctrlOrMeta && keyLower === 'y') {
        e.preventDefault();
        store.redo();
        return;
      }

      if (ctrlOrMeta && keyLower === 'a') {
        e.preventDefault();
        store.selectAllNodes();
        return;
      }

      if (ctrlOrMeta && keyLower === 'c') {
        if (store.selectedNodeIds.length > 0 || store.selectedNodeId) {
          e.preventDefault();
          store.copySelectedNodes();
        }
        return;
      }

      if (ctrlOrMeta && keyLower === 'x') {
        if (store.selectedNodeIds.length > 0 || store.selectedNodeId) {
          e.preventDefault();
          store.cutSelectedNodes();
        }
        return;
      }

      if (ctrlOrMeta && keyLower === 'v') {
        e.preventDefault();
        store.pasteNode();
        return;
      }

      if (ctrlOrMeta && keyLower === 'd') {
        if (store.selectedNodeIds.length > 0 || store.selectedNodeId) {
          e.preventDefault();
          store.duplicateSelectedNodes();
        }
        return;
      }

      if (ctrlOrMeta && keyLower === 'l') {
        if (store.selectedNodeId) {
          const targetNode = store.nodes.find((n) => n.id === store.selectedNodeId);
          if (targetNode) {
            e.preventDefault();
            store.updateNode(targetNode.id, { locked: !targetNode.locked });
          }
        }
        return;
      }

      if (ctrlOrMeta && e.key === ']') {
        if (store.selectedNodeId) {
          e.preventDefault();
          if (e.shiftKey) store.bringToFront(store.selectedNodeId);
          else store.bringForward(store.selectedNodeId);
        }
        return;
      }

      if (ctrlOrMeta && e.key === '[') {
        if (store.selectedNodeId) {
          e.preventDefault();
          if (e.shiftKey) store.sendToBack(store.selectedNodeId);
          else store.sendBackward(store.selectedNodeId);
        }
        return;
      }

      if (ctrlOrMeta && e.key === ';') {
        e.preventDefault();
        store.toggleGuides();
        return;
      }

      if (ctrlOrMeta && e.key === "'") {
        e.preventDefault();
        store.toggleRulers();
        return;
      }

      if (ctrlOrMeta && (e.key === '0' || e.key === 'NumPad0')) {
        e.preventDefault();
        store.triggerFitCard();
        return;
      }

      if (ctrlOrMeta && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        store.triggerZoom('in');
        return;
      }

      if (ctrlOrMeta && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        store.triggerZoom('out');
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (store.selectedNodeIds.length > 0 || store.selectedNodeId) {
          e.preventDefault();
          store.deleteSelectedNodes();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (store.activeTool !== 'select') {
          store.setActiveTool('select');
        } else if (store.selectedNodeIds.length > 0 || store.selectedNodeId) {
          store.selectNode(null);
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (store.selectedNodeIds.length > 0 || store.selectedNodeId) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          store.nudgeSelectedNodes(dx, dy);
        }
        return;
      }

      // Single-key tool shortcuts
      if (!ctrlOrMeta && !e.altKey) {
        if (keyLower === 'v') store.setActiveTool('select');
        else if (keyLower === 't') store.setActiveTool('text');
        else if (keyLower === '@' || e.key === '2') store.setActiveTool('dynamic');
        else if (keyLower === 'i') window.dispatchEvent(new CustomEvent('trigger-static-image-import'));
        else if (keyLower === 'p') store.setActiveTool('photo');
        else if (keyLower === 'u') store.setActiveTool('shape');
        else if (keyLower === 'o') store.setActiveTool('circle');
        else if (keyLower === 'l') store.setActiveTool('arrow');
        else if (e.key === '|') store.setActiveTool('vertical_line');
        else if (keyLower === 'b') store.setActiveTool('barcode');
        else if (keyLower === 'q') store.setActiveTool('qr');
        else if (keyLower === 's') window.dispatchEvent(new CustomEvent('trigger-insert-symbol'));
        else if (keyLower === 'h') store.setActiveTool('pan');
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  return (
    <div className="flex flex-col h-full w-full">
      <TopRibbon />
      <div className="flex flex-1 overflow-hidden">
        <LeftToolbox />
        <DesignCanvas />
        <RightProperties />
      </div>
      <BottomPalette />
    </div>
  );
}
