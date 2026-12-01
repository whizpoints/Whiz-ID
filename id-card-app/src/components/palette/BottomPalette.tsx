import { useState } from 'react';
import {
  useDesignStore,
  type ShapeNode,
  type TextNode,
  type LineNode,
  type IconNode,
  type ImageNode,
  type BarcodeNode,
} from '@/store/useDesignStore';
import { ChevronDown, ChevronUp, Palette, Sliders, Pipette, HelpCircle } from 'lucide-react';

export function BottomPalette() {
  const cardWidth = useDesignStore((state) => state.cardWidth);
  const cardHeight = useDesignStore((state) => state.cardHeight);
  const selectedNodeId = useDesignStore((state) => state.selectedNodeId);
  const nodes = useDesignStore((state) => state.nodes);
  const updateNode = useDesignStore((state) => state.updateNode);
  const stageScale = useDesignStore((state) => state.stageScale);
  const triggerFitCard = useDesignStore((state) => state.triggerFitCard);

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [customHex, setCustomHex] = useState('#3B82F6');
  const [showTooltip, setShowTooltip] = useState(false);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  // Active Fill and Stroke values
  let currentFill = '#3B82F6';
  let currentStroke = '#1E293B';
  let currentOpacity = 1;

  if (selectedNode) {
    if (selectedNode.type === 'shape') {
      const s = selectedNode as ShapeNode;
      currentFill = s.fill || '#3b82f6';
      currentStroke = s.stroke || '#1e293b';
      currentOpacity = s.opacity ?? 1;
    } else if (selectedNode.type === 'text') {
      const t = selectedNode as TextNode;
      currentFill = t.fill || '#0f172a';
      currentStroke = t.stroke || 'transparent';
      currentOpacity = t.opacity ?? 1;
    } else if (selectedNode.type === 'line') {
      const l = selectedNode as LineNode;
      currentFill = 'transparent';
      currentStroke = l.stroke || '#0f172a';
      currentOpacity = l.opacity ?? 1;
    } else if (selectedNode.type === 'icon') {
      const ic = selectedNode as IconNode;
      currentFill = ic.fill || '#000000';
      currentStroke = ic.stroke || 'transparent';
      currentOpacity = ic.opacity ?? 1;
    } else if (selectedNode.type === 'image') {
      const im = selectedNode as ImageNode;
      currentFill = im.placeholderBg || '#f8fafc';
      currentStroke = im.borderColor || 'transparent';
      currentOpacity = im.opacity ?? 1;
    } else if (selectedNode.type === 'barcode' || selectedNode.type === 'qr') {
      const bc = selectedNode as BarcodeNode;
      currentFill = bc.fill || '#0f172a';
      currentStroke = bc.backgroundColor || '#ffffff';
      currentOpacity = bc.opacity ?? 1;
    }
  }

  // Swatches: Classic CorelDraw / Illustrator extended spectrum
  const swatches = [
    'transparent', // None
    '#000000', // Black
    '#ffffff', // White
    '#475569', // Slate
    '#94a3b8', // Light Slate
    '#dc2626', // Red
    '#ef4444', // Bright Red
    '#ea580c', // Orange
    '#f97316', // Bright Orange
    '#d97706', // Amber
    '#f59e0b', // Yellow
    '#16a34a', // Green
    '#10b981', // Emerald
    '#0d9488', // Teal
    '#0284c7', // Sky Blue
    '#2563eb', // Blue
    '#4f46e5', // Indigo
    '#7c3aed', // Purple
    '#c026d3', // Fuchsia
    '#db2777', // Pink
    '#854d0e', // Gold / Brown
    '#1e293b', // Navy Slate
    '#0f172a', // Midnight
  ];

  // CorelDraw behavior: Left Click = Fill Color
  const handleLeftClickSwatch = (color: string) => {
    if (!selectedNodeId || !selectedNode) return;
    if (selectedNode.type === 'shape' || selectedNode.type === 'text' || selectedNode.type === 'icon') {
      updateNode(selectedNodeId, { fill: color });
    } else if (selectedNode.type === 'barcode' || selectedNode.type === 'qr') {
      updateNode(selectedNodeId, { fill: color === 'transparent' ? '#0f172a' : color });
    } else if (selectedNode.type === 'image' && (selectedNode as ImageNode).isPhotoPlaceholder) {
      updateNode(selectedNodeId, { placeholderBg: color });
    } else if (selectedNode.type === 'line') {
      updateNode(selectedNodeId, { stroke: color });
    }
  };

  // CorelDraw behavior: Right Click = Stroke / Outline Color
  const handleRightClickSwatch = (e: React.MouseEvent, color: string) => {
    e.preventDefault();
    if (!selectedNodeId || !selectedNode) return;
    if (selectedNode.type === 'shape') {
      updateNode(selectedNodeId, {
        stroke: color,
        strokeWidth: (selectedNode as ShapeNode).strokeWidth || 2,
      });
    } else if (selectedNode.type === 'icon') {
      updateNode(selectedNodeId, {
        stroke: color,
        strokeWidth: color === 'transparent' ? 0 : (selectedNode as IconNode).strokeWidth || 1,
      });
    } else if (selectedNode.type === 'image') {
      updateNode(selectedNodeId, {
        borderColor: color,
        borderWidth: color === 'transparent' ? 0 : (selectedNode as ImageNode).borderWidth || 1,
      });
    } else if (selectedNode.type === 'line') {
      updateNode(selectedNodeId, { stroke: color });
    } else if (selectedNode.type === 'text') {
      updateNode(selectedNodeId, {
        stroke: color,
        strokeWidth: color === 'transparent' ? 0 : (selectedNode as TextNode).strokeWidth || 1,
      });
    } else if (selectedNode.type === 'barcode' || selectedNode.type === 'qr') {
      updateNode(selectedNodeId, { backgroundColor: color });
    }
  };

  const handleCustomColorApply = (color: string, target: 'fill' | 'stroke' = 'fill') => {
    setCustomHex(color);
    if (!selectedNodeId || !selectedNode) return;
    if (target === 'fill') {
      if (selectedNode.type === 'shape' || selectedNode.type === 'text' || selectedNode.type === 'icon') {
        updateNode(selectedNodeId, { fill: color });
      } else if (selectedNode.type === 'barcode' || selectedNode.type === 'qr') {
        updateNode(selectedNodeId, { fill: color === 'transparent' ? '#0f172a' : color });
      } else if (selectedNode.type === 'image' && (selectedNode as ImageNode).isPhotoPlaceholder) {
        updateNode(selectedNodeId, { placeholderBg: color });
      } else if (selectedNode.type === 'line') {
        updateNode(selectedNodeId, { stroke: color });
      }
    } else {
      if (selectedNode.type === 'shape' || selectedNode.type === 'text') {
        updateNode(selectedNodeId, { stroke: color, strokeWidth: 2 });
      } else if (selectedNode.type === 'icon') {
        updateNode(selectedNodeId, {
          stroke: color,
          strokeWidth: color === 'transparent' ? 0 : (selectedNode as IconNode).strokeWidth || 1,
        });
      } else if (selectedNode.type === 'image') {
        updateNode(selectedNodeId, {
          borderColor: color,
          borderWidth: color === 'transparent' ? 0 : (selectedNode as ImageNode).borderWidth || 1,
        });
      } else if (selectedNode.type === 'line') {
        updateNode(selectedNodeId, { stroke: color });
      } else if (selectedNode.type === 'barcode' || selectedNode.type === 'qr') {
        updateNode(selectedNodeId, { backgroundColor: color });
      }
    }
  };

  const handleOpacityChange = (val: number) => {
    if (selectedNodeId) {
      updateNode(selectedNodeId, { opacity: val });
    }
  };

  if (isCollapsed) {
    return (
      <div className="h-7 bg-white/95 border-t border-slate-200/90 flex items-center justify-between px-3 text-xs text-slate-600 shadow-sm z-40 transition-all">
        <button
          onClick={() => setIsCollapsed(false)}
          className="flex items-center gap-1.5 font-semibold text-[11px] text-blue-600 hover:text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200/60"
        >
          <Palette size={12} /> Show Quick Palette <ChevronUp size={12} />
        </button>
        <div className="text-[11px] text-slate-500">
          Standard CR80: {cardWidth} × {cardHeight} mm @ 600 DPI (2032 × 1276 px)
        </div>
      </div>
    );
  }

  return (
    <div className="h-11 bg-white border-t border-slate-200/90 flex items-center justify-between px-3 flex-shrink-0 text-xs text-slate-700 shadow-sm z-40 transition-all select-none">
      {/* Left: Active Colors Indicator (CorelDraw style Fill / Stroke indicator) */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setIsCollapsed(true)}
          className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors"
          title="Collapse Quick Palette"
        >
          <ChevronDown size={14} />
        </button>

        {/* CorelDraw style overlapping Fill & Stroke indicator */}
        <div
          className="relative w-6 h-6 mr-1"
          title={`Active: Fill ${currentFill} | Outline ${currentStroke}`}
        >
          {/* Stroke / Outline Box (bottom right) */}
          <div
            className="absolute right-0 bottom-0 w-4 h-4 rounded-sm border-2 border-slate-400 shadow-sm"
            style={{
              backgroundColor: currentStroke === 'transparent' ? '#ffffff' : currentStroke,
              backgroundImage:
                currentStroke === 'transparent'
                  ? 'linear-gradient(45deg, #ef4444 25%, transparent 25%, transparent 75%, #ef4444 75%, #ef4444)'
                  : undefined,
              backgroundSize: '8px 8px',
            }}
          />
          {/* Fill Box (top left) */}
          <div
            className="absolute left-0 top-0 w-4 h-4 rounded-sm border-2 border-slate-800 shadow-sm z-10"
            style={{
              backgroundColor: currentFill === 'transparent' ? '#ffffff' : currentFill,
              backgroundImage:
                currentFill === 'transparent'
                  ? 'linear-gradient(45deg, #ef4444 25%, transparent 25%, transparent 75%, #ef4444 75%, #ef4444)'
                  : undefined,
              backgroundSize: '8px 8px',
            }}
          />
        </div>

        {/* Color Swatches Grid */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-[420px] py-1">
          {swatches.map((color) => {
            const isNone = color === 'transparent';
            return (
              <button
                key={color}
                onClick={() => handleLeftClickSwatch(color)}
                onContextMenu={(e) => handleRightClickSwatch(e, color)}
                className={`w-5 h-5 rounded-sm border shadow-xs transition-transform hover:scale-125 hover:z-20 active:scale-95 cursor-pointer relative ${
                  color === '#ffffff' ? 'border-slate-300' : 'border-slate-400/60'
                }`}
                style={{
                  backgroundColor: isNone ? '#ffffff' : color,
                  backgroundImage: isNone
                    ? 'linear-gradient(45deg, #ef4444 45%, #ef4444 55%, transparent 55%), linear-gradient(135deg, transparent 45%, #ef4444 45%, #ef4444 55%, transparent 55%)'
                    : undefined,
                }}
                title={
                  isNone
                    ? 'None (Left-click: Remove Fill | Right-click: Remove Outline)'
                    : `${color} (Left-click: Set Fill | Right-click: Set Outline)`
                }
              />
            );
          })}
        </div>

        {/* Helper Badge: CorelDraw Hint */}
        <div className="relative">
          <button
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            className="text-slate-400 hover:text-slate-600 p-0.5"
            title="Palette Tips"
          >
            <HelpCircle size={13} />
          </button>
          {showTooltip && (
            <div className="absolute left-0 bottom-full mb-1.5 w-52 bg-slate-800 text-white text-[10px] p-2 rounded shadow-xl z-50 pointer-events-none">
              <strong className="text-blue-300">CorelDraw Controls:</strong>
              <div className="mt-0.5">• <strong>Left-Click</strong> color: Set Fill</div>
              <div>• <strong>Right-Click</strong> color: Set Outline/Stroke</div>
            </div>
          )}
        </div>
      </div>

      {/* Middle & Right: Custom Color Picker, Hex Code & Transparency Slider */}
      <div className="flex items-center gap-4">
        {/* Custom Color Selector Popup */}
        <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded border border-slate-200">
          <label className="flex items-center gap-1 cursor-pointer" title="Pick color from palette popup">
            <Pipette size={13} className="text-blue-600" />
            <input
              type="color"
              value={customHex.startsWith('#') ? customHex : '#3B82F6'}
              onChange={(e) => handleCustomColorApply(e.target.value, 'fill')}
              className="w-5 h-5 rounded border border-slate-300 cursor-pointer p-0 bg-transparent"
            />
          </label>

          <input
            type="text"
            value={customHex}
            onChange={(e) => setCustomHex(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCustomColorApply(customHex, 'fill');
            }}
            placeholder="#HEX"
            className="w-16 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-800 outline-none focus:border-blue-500 uppercase"
          />

          <button
            onClick={() => handleCustomColorApply(customHex, 'stroke')}
            className="text-[10px] bg-white hover:bg-slate-200 px-1.5 py-0.5 rounded border border-slate-300 font-medium text-slate-700"
            title="Apply this color as Stroke/Outline"
          >
            Outline
          </button>
        </div>

        {/* Transparency / Opacity Slider */}
        <div className="flex items-center gap-2 bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
          <Sliders size={12} className="text-slate-500" />
          <span className="text-[11px] font-medium text-slate-600">Opacity:</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={currentOpacity}
            onChange={(e) => handleOpacityChange(parseFloat(e.target.value))}
            className="w-20 accent-blue-600 h-1.5 bg-slate-300 rounded cursor-pointer"
            title={`Opacity: ${Math.round(currentOpacity * 100)}%`}
          />
          <span className="text-[11px] font-mono w-7 text-right text-slate-700">
            {Math.round(currentOpacity * 100)}%
          </span>
        </div>

        {/* Zoom Level & Quick Fit Button */}
        <button
          onClick={triggerFitCard}
          className="text-[11px] font-medium text-slate-600 hover:text-blue-600 bg-slate-100 hover:bg-blue-50 px-2 py-1 rounded border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
          title="Click to Fit & Center Card (Ctrl+0)"
        >
          <span>Zoom: {Math.round((stageScale || 1) * 100)}%</span>
        </button>

        {/* CR80 Dimensions Badge */}
        <div className="hidden lg:block text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded border border-slate-200">
          CR80: {cardWidth} × {cardHeight} mm
        </div>
      </div>
    </div>
  );
}
