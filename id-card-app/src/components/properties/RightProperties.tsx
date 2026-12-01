import { useRef, useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Upload,
  RotateCcw,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Layers,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  CopyCheck,
} from 'lucide-react';
import {
  useDesignStore,
  type DesignNode,
  type TextNode,
  type ShapeNode,
  type ImageNode,
  type IconNode,
  type LineNode,
  type BarcodeNode,
} from '@/store/useDesignStore';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ColorInputProps {
  label: string;
  value: string;
  onChange: (color: string) => void;
}

function ColorInput({ label, value, onChange }: ColorInputProps) {
  // Ensure valid 6-digit hex format for HTML5 color input
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(value)
    ? value
    : value?.length === 4 && /^#[0-9A-Fa-f]{3}$/.test(value)
    ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`
    : '#000000';

  return (
    <div>
      <label className="text-xs text-slate-500 font-medium block mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <div className="relative w-8 h-8 rounded-lg border border-slate-200 overflow-hidden flex-shrink-0 cursor-pointer bg-slate-50 shadow-sm">
          <input
            type="color"
            value={safeHex}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -top-2 -left-2 w-12 h-12 cursor-pointer border-0 p-0"
          />
        </div>
        <input
          type="text"
          value={value || '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full font-mono uppercase shadow-sm"
        />
      </div>
    </div>
  );
}

interface TextPropertiesProps {
  node: TextNode;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
}

function TextProperties({ node, updateNode }: TextPropertiesProps) {
  const fontFamilies = [
    'Inter',
    'Arial',
    'Helvetica',
    'Georgia',
    'Times New Roman',
    'Courier New',
    'Verdana',
  ];

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
          Typography
        </span>
        {node.isDynamic && (
          <span className="bg-blue-50 text-blue-600 border border-blue-200 text-[10px] px-2 py-0.5 rounded-full font-medium">
            Dynamic Field
          </span>
        )}
      </div>

      {/* Text Content */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Text Content</label>
        <textarea
          rows={3}
          value={node.text || ''}
          onChange={(e) => updateNode(node.id, { text: e.target.value })}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full resize-none shadow-sm"
        />
      </div>

      {/* Font Family */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Font Family</label>
        <select
          value={node.fontFamily || 'Inter'}
          onChange={(e) => updateNode(node.id, { fontFamily: e.target.value })}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
        >
          {fontFamilies.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </div>

      {/* Font Size */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Font Size</label>
        <input
          type="number"
          min={1}
          max={200}
          value={node.fontSize || 16}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            updateNode(node.id, {
              fontSize: isNaN(val) ? 16 : Math.max(1, Math.min(200, val)),
            });
          }}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
        />
      </div>

      {/* Text Color */}
      <ColorInput
        label="Text Color"
        value={node.fill || '#000000'}
        onChange={(color) => updateNode(node.id, { fill: color })}
      />

      {/* Text Alignment */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Text Alignment</label>
        <div className="flex items-center gap-1 bg-slate-100 p-1 border border-slate-200 rounded-lg">
          <button
            type="button"
            title="Align Left"
            onClick={() => updateNode(node.id, { align: 'left' })}
            className={cn(
              'flex-1 flex items-center justify-center py-1.5 rounded transition-colors',
              (node.align || 'left') === 'left'
                ? 'bg-white text-blue-600 shadow-sm font-semibold'
                : 'hover:bg-slate-200/60 text-slate-500'
            )}
          >
            <AlignLeft size={16} />
          </button>
          <button
            type="button"
            title="Align Center"
            onClick={() => updateNode(node.id, { align: 'center' })}
            className={cn(
              'flex-1 flex items-center justify-center py-1.5 rounded transition-colors',
              node.align === 'center'
                ? 'bg-white text-blue-600 shadow-sm font-semibold'
                : 'hover:bg-slate-200/60 text-slate-500'
            )}
          >
            <AlignCenter size={16} />
          </button>
          <button
            type="button"
            title="Align Right"
            onClick={() => updateNode(node.id, { align: 'right' })}
            className={cn(
              'flex-1 flex items-center justify-center py-1.5 rounded transition-colors',
              node.align === 'right'
                ? 'bg-white text-blue-600 shadow-sm font-semibold'
                : 'hover:bg-slate-200/60 text-slate-500'
            )}
          >
            <AlignRight size={16} />
          </button>
          <button
            type="button"
            title="Justify"
            onClick={() => updateNode(node.id, { align: 'justify' })}
            className={cn(
              'flex-1 flex items-center justify-center py-1.5 rounded transition-colors',
              node.align === 'justify'
                ? 'bg-white text-blue-600 shadow-sm font-semibold'
                : 'hover:bg-slate-200/60 text-slate-500'
            )}
          >
            <AlignJustify size={16} />
          </button>
        </div>
      </div>

      {/* Text Padding & Auto-Fit Options */}
      <div className="space-y-2">
        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Inner Padding</label>
          <input
            type="number"
            min={0}
            max={40}
            value={node.padding ?? 4}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              updateNode(node.id, { padding: isNaN(val) ? 4 : Math.max(0, Math.min(40, val)) });
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
          <input
            type="checkbox"
            checked={Boolean(node.autoFit)}
            onChange={(e) => updateNode(node.id, { autoFit: e.target.checked })}
            className="rounded text-blue-600"
          />
          <span>Auto-shrink font to fit box</span>
        </label>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(node.wordWrap)}
            onChange={(e) => updateNode(node.id, { wordWrap: e.target.checked })}
            className="rounded text-blue-600"
          />
          <span>Wrap long text onto multiple lines</span>
        </label>
      </div>

      {/* Box Styling: Background, Border & Curved Corners */}
      <div className="pt-2 border-t border-slate-100 space-y-2.5">
        <div className="text-[10px] uppercase font-bold text-slate-400">Box Style & Border</div>

        <ColorInput
          label="Background Fill"
          value={node.backgroundColor || 'transparent'}
          onChange={(color) => updateNode(node.id, { backgroundColor: color })}
        />

        <ColorInput
          label="Border Outline"
          value={node.borderColor || 'transparent'}
          onChange={(color) => updateNode(node.id, { borderColor: color })}
        />

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">Border Width</label>
            <input
              type="number"
              min={0}
              max={20}
              value={node.borderWidth ?? 0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                updateNode(node.id, { borderWidth: isNaN(val) ? 0 : Math.max(0, val) });
              }}
              className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 w-full"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">Curved Edge (Radius)</label>
            <input
              type="number"
              min={0}
              max={50}
              value={node.cornerRadius ?? 0}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                updateNode(node.id, { cornerRadius: isNaN(val) ? 0 : Math.max(0, val) });
              }}
              className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShapePropertiesProps {
  node: ShapeNode;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
}

function ShapeProperties({ node, updateNode }: ShapePropertiesProps) {
  const isCircle = node.shapeType === 'circle' || node.shapeType === 'ellipse';
  const isPolygon = node.shapeType === 'polygon';

  return (
    <div className="p-4 space-y-3">
      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100">
        Shape Appearance
      </div>

      {/* Shape Type Toggle */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Shape Type</label>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => updateNode(node.id, { shapeType: 'rect' })}
            className={cn(
              'py-1 text-[11px] font-semibold rounded-md transition-colors',
              !isCircle && !isPolygon
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Rect
          </button>
          <button
            type="button"
            onClick={() =>
              updateNode(node.id, {
                shapeType: 'circle',
                cornerRadius: Math.min(node.width, node.height) / 2,
              })
            }
            className={cn(
              'py-1 text-[11px] font-semibold rounded-md transition-colors',
              isCircle
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Circle
          </button>
          <button
            type="button"
            onClick={() =>
              updateNode(node.id, {
                shapeType: 'polygon',
                sides: node.sides || 6,
              })
            }
            className={cn(
              'py-1 text-[11px] font-semibold rounded-md transition-colors',
              isPolygon
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Polygon
          </button>
        </div>
      </div>

      {isPolygon && (
        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Polygon Sides</label>
          <input
            type="number"
            min={3}
            max={12}
            value={node.sides ?? 6}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              updateNode(node.id, {
                sides: isNaN(val) ? 6 : Math.max(3, Math.min(12, val)),
              });
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
          />
        </div>
      )}

      {/* Fill Color */}
      <ColorInput
        label="Fill Color"
        value={node.fill || '#3b82f6'}
        onChange={(color) => updateNode(node.id, { fill: color })}
      />

      {/* Stroke Color */}
      <ColorInput
        label="Stroke Color"
        value={node.stroke || '#1e293b'}
        onChange={(color) => updateNode(node.id, { stroke: color })}
      />

      {/* Stroke Width & Corner Radius */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Stroke Width</label>
          <input
            type="number"
            min={0}
            max={20}
            value={node.strokeWidth ?? 0}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              updateNode(node.id, {
                strokeWidth: isNaN(val) ? 0 : Math.max(0, Math.min(20, val)),
              });
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
          />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Corner Radius</label>
          <input
            type="number"
            min={0}
            max={100}
            disabled={isCircle}
            value={isCircle ? Math.round(Math.min(node.width, node.height) / 2) : (node.cornerRadius ?? 0)}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              updateNode(node.id, {
                cornerRadius: isNaN(val) ? 0 : Math.max(0, Math.min(100, val)),
              });
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm disabled:opacity-50"
          />
        </div>
      </div>
    </div>
  );
}

interface IconPropertiesProps {
  node: IconNode;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
}

function IconProperties({ node, updateNode }: IconPropertiesProps) {
  return (
    <div className="p-4 space-y-3">
      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100 flex items-center justify-between">
        <span>Vector Symbol</span>
        <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md font-mono">
          {node.iconName || 'Symbol'}
        </span>
      </div>

      {/* Fill Color */}
      <ColorInput
        label="Fill Color"
        value={node.fill || '#000000'}
        onChange={(color) => updateNode(node.id, { fill: color })}
      />

      {/* Stroke Color */}
      <ColorInput
        label="Stroke / Border Color"
        value={node.stroke || 'transparent'}
        onChange={(color) => updateNode(node.id, { stroke: color })}
      />

      {/* Stroke Width */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">
          Stroke Width
        </label>
        <input
          type="number"
          min={0}
          max={20}
          step={0.5}
          value={node.strokeWidth ?? 0}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            updateNode(node.id, {
              strokeWidth: isNaN(val) ? 0 : Math.max(0, Math.min(20, val)),
            });
          }}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
        />
      </div>

      {/* Quick Color Swatches */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1.5">
          Quick Color
        </label>
        <div className="flex flex-wrap gap-1.5">
          {[
            '#000000',
            '#16a34a',
            '#14532d',
            '#2563eb',
            '#1e3a8a',
            '#dc2626',
            '#d97706',
            '#475569',
            '#7c3aed',
            '#ffffff',
          ].map((hex) => (
            <button
              key={hex}
              onClick={() => updateNode(node.id, { fill: hex })}
              className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
                node.fill?.toLowerCase() === hex.toLowerCase()
                  ? 'ring-2 ring-blue-500 ring-offset-1 border-slate-400'
                  : 'border-slate-300'
              }`}
              style={{ backgroundColor: hex }}
              title={hex}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ImagePropertiesProps {
  node: ImageNode;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
}

function ImageProperties({ node, updateNode }: ImagePropertiesProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      if (!dataUrl) return;

      if (node.isPhotoPlaceholder) {
        // Preserve designed placeholder width and height without squashing or distortion
        updateNode(node.id, {
          src: dataUrl,
        });
      } else {
        const tempImg = new window.Image();
        tempImg.onload = () => {
          const aspect = tempImg.naturalWidth / (tempImg.naturalHeight || 1);
          updateNode(node.id, {
            src: dataUrl,
            width: node.width,
            height: Math.round(node.width / aspect),
          });
        };
        tempImg.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetAspectRatio = () => {
    if (!node.src) return;
    const tempImg = new window.Image();
    tempImg.onload = () => {
      const aspect = tempImg.naturalWidth / (tempImg.naturalHeight || 1);
      updateNode(node.id, {
        height: Math.round(node.width / aspect),
      });
    };
    tempImg.src = node.src;
  };

  return (
    <div className="p-4 space-y-4">
      <input
        type="file"
        ref={fileInputRef}
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
          {node.isPhotoPlaceholder ? 'Photo Placeholder' : 'Static Graphic'}
        </span>
        <span
          className={cn(
            'text-[10px] px-2 py-0.5 rounded-full font-medium border',
            node.isPhotoPlaceholder
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : 'bg-blue-50 text-blue-700 border-blue-200'
          )}
        >
          {node.isPhotoPlaceholder ? 'Student Photo' : 'Static Image'}
        </span>
      </div>

      {/* Image Preview / Upload Box */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1.5">
          {node.isPhotoPlaceholder ? 'Default / Preview Image' : 'Graphic Image'}
        </label>
        {node.src ? (
          <div className="space-y-2">
            <div className="relative w-full h-28 bg-slate-50 border border-slate-200 rounded-lg p-1.5 flex items-center justify-center overflow-hidden group shadow-inner">
              <img
                src={node.src}
                alt="Graphic preview"
                className="max-w-full max-h-full object-contain rounded"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 py-1.5 px-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Upload size={13} className="text-blue-600" />
                <span>Replace</span>
              </button>
              <button
                type="button"
                onClick={() => updateNode(node.id, { src: undefined })}
                className="bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 py-1.5 px-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Clear</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleResetAspectRatio}
              className="w-full bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 py-1 px-2 rounded text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title="Restores original image aspect ratio based on current width"
            >
              <RotateCcw size={11} className="text-slate-400" />
              <span>Match Aspect Ratio</span>
            </button>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-28 border-2 border-dashed border-slate-200 hover:border-blue-400 bg-slate-50/50 hover:bg-blue-50/30 rounded-lg flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors group"
          >
            <div className="w-8 h-8 rounded-full bg-blue-50 group-hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors">
              <Upload size={16} />
            </div>
            <span className="text-xs font-semibold text-slate-700 group-hover:text-blue-600">
              Choose Image File
            </span>
            <span className="text-[10px] text-slate-400">PNG, JPG, SVG, WebP</span>
          </div>
        )}
      </div>

      {/* Role / Type Toggle */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Layer Role</label>
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => updateNode(node.id, { isPhotoPlaceholder: false, isDynamic: false })}
            className={cn(
              'py-1.5 px-2 rounded-md text-xs font-medium transition-all text-center cursor-pointer',
              !node.isPhotoPlaceholder
                ? 'bg-white text-blue-600 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Static Graphic
          </button>
          <button
            type="button"
            onClick={() => updateNode(node.id, { isPhotoPlaceholder: true, isDynamic: true })}
            className={cn(
              'py-1.5 px-2 rounded-md text-xs font-medium transition-all text-center cursor-pointer',
              node.isPhotoPlaceholder
                ? 'bg-white text-amber-600 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Student Photo
          </button>
        </div>
        <p className="text-[10px] text-slate-400 mt-1 leading-normal">
          {node.isPhotoPlaceholder
            ? 'Matched per student record by Admission Number (ADM NO).'
            : 'Static logo, badge, emblem, or signature printed identically.'}
        </p>
      </div>

      {/* Fit Mode */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Fit Mode</label>
        <select
          value={node.fit || 'contain'}
          onChange={(e) =>
            updateNode(node.id, {
              fit: e.target.value as 'fill' | 'contain' | 'cover',
            })
          }
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
        >
          <option value="contain">Contain (Keep Aspect Ratio)</option>
          <option value="cover">Cover (Fill & Crop Center)</option>
          <option value="fill">Fill (Stretch to Bounds)</option>
        </select>
      </div>

      {/* Opacity Slider */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs text-slate-500 font-medium">Opacity</label>
          <span className="text-xs font-mono text-slate-600">
            {Math.round((node.opacity ?? 1) * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round((node.opacity ?? 1) * 100)}
          onChange={(e) => updateNode(node.id, { opacity: Number(e.target.value) / 100 })}
          className="w-full accent-blue-600 cursor-pointer"
        />
      </div>

      {/* Corner Curvature & Border */}
      <div className="pt-2 border-t border-slate-100 space-y-2.5">
        <div className="text-[10px] uppercase font-bold text-slate-400">Curved Edges & Border</div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-slate-500 font-medium">Curved Edge (Radius)</label>
            <span className="text-xs font-mono text-slate-600">{node.cornerRadius ?? 0}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={40}
            value={node.cornerRadius ?? 0}
            onChange={(e) => updateNode(node.id, { cornerRadius: Number(e.target.value) })}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <ColorInput
          label="Border Color"
          value={node.borderColor || 'transparent'}
          onChange={(color) => updateNode(node.id, { borderColor: color })}
        />

        <div>
          <label className="text-xs text-slate-500 font-medium block mb-1">Border Width</label>
          <input
            type="number"
            min={0}
            max={15}
            step={0.5}
            value={node.borderWidth ?? 0}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              updateNode(node.id, { borderWidth: isNaN(val) ? 0 : Math.max(0, val) });
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
          />
        </div>
      </div>

      {/* Placeholder Label & Styling */}
      {node.isPhotoPlaceholder && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="text-[10px] uppercase font-bold text-slate-400">Placeholder Text & Style</div>

          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">Placeholder Text</label>
            <input
              type="text"
              value={node.placeholderText || 'PHOTO'}
              onChange={(e) => updateNode(node.id, { placeholderText: e.target.value })}
              className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
              placeholder="e.g. STUDENT PHOTO"
            />
          </div>

          <ColorInput
            label="Placeholder Text Color"
            value={node.placeholderTextColor || '#94a3b8'}
            onChange={(color) => updateNode(node.id, { placeholderTextColor: color })}
          />

          <ColorInput
            label="Placeholder Background"
            value={node.placeholderBg || '#f8fafc'}
            onChange={(color) => updateNode(node.id, { placeholderBg: color })}
          />
        </div>
      )}
    </div>
  );
}

export function RightProperties() {
  const [rightTab, setRightTab] = useState<'properties' | 'layers'>('properties');

  const nodes = useDesignStore((state) => state.nodes);
  const selectedNodeId = useDesignStore((state) => state.selectedNodeId);
  const selectedNodeIds = useDesignStore((state) => state.selectedNodeIds);
  const selectNode = useDesignStore((state) => state.selectNode);
  const updateNode = useDesignStore((state) => state.updateNode);
  const deleteNode = useDesignStore((state) => state.deleteNode);
  const deleteSelectedNodes = useDesignStore((state) => state.deleteSelectedNodes);
  const duplicateSelectedNodes = useDesignStore((state) => state.duplicateSelectedNodes);
  const alignNodes = useDesignStore((state) => state.alignNodes);
  const distributeNodes = useDesignStore((state) => state.distributeNodes);
  const bringForward = useDesignStore((state) => state.bringForward);
  const sendBackward = useDesignStore((state) => state.sendBackward);

  const activeSide = useDesignStore((state) => state.activeSide);
  const switchSide = useDesignStore((state) => state.switchSide);
  const frontBackground = useDesignStore((state) => state.frontBackground);
  const backBackground = useDesignStore((state) => state.backBackground);
  const setCardBackground = useDesignStore((state) => state.setCardBackground);
  const cardWidth = useDesignStore((state) => state.cardWidth);
  const cardHeight = useDesignStore((state) => state.cardHeight);
  const setCardDimensions = useDesignStore((state) => state.setCardDimensions);
  const triggerFitCard = useDesignStore((state) => state.triggerFitCard);

  const activeBg = activeSide === 'front' ? frontBackground : backBackground;
  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const isMultiSelect = selectedNodeIds.length > 1;

  const getLayerDisplayName = (n: DesignNode): string => {
    if (n.label) return n.label;
    if (n.type === 'text') return (n as TextNode).text?.slice(0, 22) || 'Text';
    if (n.type === 'image') return (n as ImageNode).isPhotoPlaceholder ? 'Student Photo' : 'Image';
    if (n.type === 'icon') return (n as IconNode).iconName || 'Symbol';
    if (n.type === 'barcode' || n.type === 'qr') return (n as BarcodeNode).format === 'qr' ? 'QR Code' : 'Barcode';
    if (n.type === 'shape') return `Shape (${(n as ShapeNode).shapeType})`;
    return 'Line';
  };

  return (
    <div className="w-64 bg-white border-l border-slate-200 shadow-sm flex flex-col flex-shrink-0 h-full text-slate-800">
      {/* Top Panel Mode Switcher: Properties | Layers */}
      <div className="p-2 border-b border-slate-200 bg-slate-50/70 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setRightTab('properties')}
          className={cn(
            'flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors',
            rightTab === 'properties'
              ? 'bg-white text-blue-600 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          )}
        >
          <SlidersHorizontal size={13} /> Properties
        </button>
        <button
          type="button"
          onClick={() => setRightTab('layers')}
          className={cn(
            'flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors',
            rightTab === 'layers'
              ? 'bg-white text-blue-600 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          )}
        >
          <Layers size={13} /> Layers ({nodes.length})
        </button>
      </div>

      {rightTab === 'layers' ? (
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {nodes.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No elements on {activeSide} side yet.
            </div>
          ) : (
            [...nodes].reverse().map((n) => {
              const isSelected = selectedNodeIds.includes(n.id) || selectedNodeId === n.id;
              return (
                <div
                  key={n.id}
                  onClick={(e) => selectNode(n.id, e.shiftKey)}
                  className={cn(
                    'p-2 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer transition-colors group',
                    isSelected
                      ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                      : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-700'
                  )}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateNode(n.id, { hidden: !n.hidden });
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                    title={n.hidden ? 'Show Layer' : 'Hide Layer'}
                  >
                    {n.hidden ? <EyeOff size={12} className="text-rose-500" /> : <Eye size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateNode(n.id, { locked: !n.locked });
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                    title={n.locked ? 'Unlock Layer' : 'Lock Layer'}
                  >
                    {n.locked ? <Lock size={12} className="text-amber-600" /> : <Unlock size={12} />}
                  </button>
                  <span className="flex-1 truncate text-[11px]">{getLayerDisplayName(n)}</span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        bringForward(n.id);
                      }}
                      className="p-0.5 text-slate-400 hover:text-blue-600"
                      title="Bring Forward"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        sendBackward(n.id);
                      }}
                      className="p-0.5 text-slate-400 hover:text-blue-600"
                      title="Send Backward"
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : isMultiSelect ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">{selectedNodeIds.length} Objects Selected</span>
            <button
              type="button"
              onClick={() => selectNode(null)}
              className="text-[11px] text-blue-600 hover:underline font-medium"
            >
              Clear
            </button>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block mb-2">
              Align Selection
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button type="button" onClick={() => alignNodes('left')} className="p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg flex justify-center" title="Align Left">
                <AlignHorizontalJustifyStart size={14} />
              </button>
              <button type="button" onClick={() => alignNodes('center')} className="p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg flex justify-center" title="Align Center">
                <AlignHorizontalJustifyCenter size={14} />
              </button>
              <button type="button" onClick={() => alignNodes('right')} className="p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg flex justify-center" title="Align Right">
                <AlignHorizontalJustifyEnd size={14} />
              </button>
              <button type="button" onClick={() => alignNodes('top')} className="p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg flex justify-center" title="Align Top">
                <AlignVerticalJustifyStart size={14} />
              </button>
              <button type="button" onClick={() => alignNodes('middle')} className="p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg flex justify-center" title="Align Middle">
                <AlignVerticalJustifyCenter size={14} />
              </button>
              <button type="button" onClick={() => alignNodes('bottom')} className="p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg flex justify-center" title="Align Bottom">
                <AlignVerticalJustifyEnd size={14} />
              </button>
            </div>
          </div>

          {selectedNodeIds.length >= 3 && (
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block">
                Distribute Evenly
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => distributeNodes('horizontal')}
                  className="py-1.5 px-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg text-xs font-medium"
                >
                  Horizontal
                </button>
                <button
                  type="button"
                  onClick={() => distributeNodes('vertical')}
                  className="py-1.5 px-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg text-xs font-medium"
                >
                  Vertical
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <button
              type="button"
              onClick={() => duplicateSelectedNodes()}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <CopyCheck size={14} /> Duplicate Selected
            </button>
            <button
              type="button"
              onClick={() => deleteSelectedNodes()}
              className="w-full py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Trash2 size={14} /> Delete Selected
            </button>
          </div>
        </div>
      ) : !selectedNode ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100">
            Card Surface ({activeSide})
          </div>

          {/* Front / Back Switcher */}
          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">Active Card Side</label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => switchSide('front')}
                className={cn(
                  'py-1 text-xs font-semibold rounded-md transition-colors',
                  activeSide === 'front' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                )}
              >
                Front Side
              </button>
              <button
                type="button"
                onClick={() => switchSide('back')}
                className={cn(
                  'py-1 text-xs font-semibold rounded-md transition-colors',
                  activeSide === 'back' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                )}
              >
                Back Side
              </button>
            </div>
          </div>

          {/* Card Orientation */}
          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">CR80 Orientation</label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setCardDimensions(86, 54);
                  triggerFitCard();
                }}
                className={cn(
                  'py-1 text-xs font-semibold rounded-md transition-colors',
                  cardWidth >= cardHeight ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                )}
              >
                Landscape
              </button>
              <button
                type="button"
                onClick={() => {
                  setCardDimensions(54, 86);
                  triggerFitCard();
                }}
                className={cn(
                  'py-1 text-xs font-semibold rounded-md transition-colors',
                  cardHeight > cardWidth ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                )}
              >
                Portrait
              </button>
            </div>
          </div>

          {/* Background Type */}
          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">Background Style</label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setCardBackground({ type: 'solid' })}
                className={cn(
                  'py-1 text-xs font-semibold rounded-md transition-colors',
                  activeBg.type === 'solid' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                )}
              >
                Solid Color
              </button>
              <button
                type="button"
                onClick={() => setCardBackground({ type: 'gradient' })}
                className={cn(
                  'py-1 text-xs font-semibold rounded-md transition-colors',
                  activeBg.type === 'gradient' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                )}
              >
                Gradient
              </button>
            </div>
          </div>

          <ColorInput
            label={activeBg.type === 'gradient' ? 'Start Color' : 'Background Color'}
            value={activeBg.color || '#ffffff'}
            onChange={(color) => setCardBackground({ color })}
          />

          {activeBg.type === 'gradient' && (
            <>
              <ColorInput
                label="End Color"
                value={activeBg.gradientColor || '#f1f5f9'}
                onChange={(gradientColor) => setCardBackground({ gradientColor })}
              />
              <div>
                <label className="text-xs text-slate-500 font-medium block mb-1">Gradient Direction</label>
                <select
                  value={activeBg.gradientDirection || 'vertical'}
                  onChange={(e) =>
                    setCardBackground({
                      gradientDirection: e.target.value as 'horizontal' | 'vertical' | 'diagonal',
                    })
                  }
                  className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 w-full shadow-sm"
                >
                  <option value="vertical">Top → Bottom</option>
                  <option value="horizontal">Left → Right</option>
                  <option value="diagonal">Diagonal</option>
                </select>
              </div>
            </>
          )}

          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed">
            Click any element on the canvas (or hold <strong className="text-slate-600">Shift</strong> to multi-select) to edit its properties.
          </div>
        </div>
      ) : (
        <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
          {/* Header status + Layer Name + Lock */}
          <div className="p-3 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {selectedNode.type}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateNode(selectedNode.id, { hidden: !selectedNode.hidden })}
                  title={selectedNode.hidden ? 'Show Object' : 'Hide Object'}
                  className="p-1 rounded border bg-white border-slate-200 text-slate-500 hover:text-slate-800"
                >
                  {selectedNode.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
                <button
                  type="button"
                  onClick={() => updateNode(selectedNode.id, { locked: !selectedNode.locked })}
                  title={selectedNode.locked ? 'Unlock Object (Ctrl+L)' : 'Lock Object (Ctrl+L)'}
                  className={cn(
                    'p-1 rounded border text-xs transition-colors',
                    selectedNode.locked
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                  )}
                >
                  {selectedNode.locked ? <Lock size={12} /> : <Unlock size={12} />}
                </button>
              </div>
            </div>
            <input
              type="text"
              value={selectedNode.label || ''}
              onChange={(e) => updateNode(selectedNode.id, { label: e.target.value })}
              placeholder="Layer label (optional)..."
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Transform Section (Common to ALL node types) */}
          <div className="p-4 space-y-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100">
              Transform & Align to Card
            </div>

            {/* Quick Align to Card */}
            <div className="grid grid-cols-6 gap-1">
              <button type="button" onClick={() => alignNodes('left')} className="p-1.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded flex justify-center" title="Align Left Edge">
                <AlignHorizontalJustifyStart size={13} />
              </button>
              <button type="button" onClick={() => alignNodes('center')} className="p-1.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded flex justify-center" title="Center Horizontally">
                <AlignHorizontalJustifyCenter size={13} />
              </button>
              <button type="button" onClick={() => alignNodes('right')} className="p-1.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded flex justify-center" title="Align Right Edge">
                <AlignHorizontalJustifyEnd size={13} />
              </button>
              <button type="button" onClick={() => alignNodes('top')} className="p-1.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded flex justify-center" title="Align Top Edge">
                <AlignVerticalJustifyStart size={13} />
              </button>
              <button type="button" onClick={() => alignNodes('middle')} className="p-1.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded flex justify-center" title="Center Vertically">
                <AlignVerticalJustifyCenter size={13} />
              </button>
              <button type="button" onClick={() => alignNodes('bottom')} className="p-1.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded flex justify-center" title="Align Bottom Edge">
                <AlignVerticalJustifyEnd size={13} />
              </button>
            </div>

          {/* Position X & Y */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-500 font-medium block mb-1">X</label>
              <input
                type="number"
                value={Math.round(selectedNode.x)}
                onChange={(e) =>
                  updateNode(selectedNode.id, {
                    x: parseFloat(e.target.value) || 0,
                  })
                }
                className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 font-medium block mb-1">Y</label>
              <input
                type="number"
                value={Math.round(selectedNode.y)}
                onChange={(e) =>
                  updateNode(selectedNode.id, {
                    y: parseFloat(e.target.value) || 0,
                  })
                }
                className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
              />
            </div>
          </div>

          {/* Size Width & Height */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-500 font-medium block mb-1">Width</label>
              <input
                type="number"
                min={1}
                value={Math.round(selectedNode.width)}
                onChange={(e) =>
                  updateNode(selectedNode.id, {
                    width: Math.max(1, parseFloat(e.target.value) || 1),
                  })
                }
                className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 font-medium block mb-1">Height</label>
              <input
                type="number"
                min={1}
                value={Math.round(selectedNode.height)}
                onChange={(e) =>
                  updateNode(selectedNode.id, {
                    height: Math.max(1, parseFloat(e.target.value) || 1),
                  })
                }
                className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
              />
            </div>
          </div>

          {/* Rotation */}
          <div>
            <label className="text-xs text-slate-500 font-medium block mb-1">Rotation</label>
            <input
              type="number"
              value={Math.round(selectedNode.rotation || 0)}
              onChange={(e) =>
                updateNode(selectedNode.id, {
                  rotation: parseFloat(e.target.value) || 0,
                })
              }
              className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
            />
          </div>

          {/* Delete Button */}
          <div className="pt-1">
            <button
              type="button"
              disabled={Boolean(selectedNode.locked)}
              onClick={() => deleteNode(selectedNode.id)}
              className="bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              <span>{selectedNode.locked ? 'Object Locked' : 'Delete Object'}</span>
            </button>
          </div>
        </div>

        {/* TextNode Specific Section */}
        {selectedNode.type === 'text' && (
          <TextProperties
            node={selectedNode as TextNode}
            updateNode={updateNode}
          />
        )}

        {/* ShapeNode Specific Section */}
        {selectedNode.type === 'shape' && (
          <ShapeProperties
            node={selectedNode as ShapeNode}
            updateNode={updateNode}
          />
        )}

        {/* ImageNode Specific Section */}
        {selectedNode.type === 'image' && (
          <ImageProperties
            node={selectedNode as ImageNode}
            updateNode={updateNode}
          />
        )}

        {/* IconNode Specific Section */}
        {selectedNode.type === 'icon' && (
          <IconProperties
            node={selectedNode as IconNode}
            updateNode={updateNode}
          />
        )}

        {/* LineNode Specific Section */}
        {selectedNode.type === 'line' && (
          <LineProperties
            node={selectedNode as LineNode}
            updateNode={updateNode}
          />
        )}

        {/* Barcode / QR Node Specific Section */}
        {(selectedNode.type === 'barcode' || selectedNode.type === 'qr') && (
          <BarcodeProperties
            node={selectedNode as BarcodeNode}
            updateNode={updateNode}
          />
        )}
      </div>
      )}
    </div>
  );
}

function LineProperties({
  node,
  updateNode,
}: {
  node: LineNode;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
}) {
  const dashStyle = !node.dash || node.dash.length === 0 ? 'solid' : node.dash[0] <= 3 ? 'dotted' : 'dashed';

  return (
    <div className="p-4 space-y-3">
      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100">
        Line & Arrow
      </div>

      <ColorInput
        label="Line Color"
        value={node.stroke || '#0f172a'}
        onChange={(color) => updateNode(node.id, { stroke: color })}
      />

      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Line Thickness</label>
        <input
          type="number"
          min={0.5}
          max={20}
          step={0.5}
          value={node.strokeWidth ?? 2}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            updateNode(node.id, {
              strokeWidth: isNaN(val) ? 2 : Math.max(0.5, Math.min(20, val)),
            });
          }}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full shadow-sm"
        />
      </div>

      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Line Style</label>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {(['solid', 'dashed', 'dotted'] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() =>
                updateNode(node.id, {
                  dash: style === 'solid' ? undefined : style === 'dashed' ? [8, 4] : [2, 4],
                })
              }
              className={cn(
                'py-1 text-[11px] font-semibold rounded-md capitalize transition-colors',
                dashStyle === style ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              {style}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <label className="text-xs text-slate-500 font-medium block">Arrowheads</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            <input
              type="checkbox"
              checked={Boolean(node.arrowStart)}
              onChange={(e) => updateNode(node.id, { arrowStart: e.target.checked })}
              className="rounded text-blue-600"
            />
            <span>Start Arrow</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            <input
              type="checkbox"
              checked={Boolean(node.arrowEnd)}
              onChange={(e) => updateNode(node.id, { arrowEnd: e.target.checked })}
              className="rounded text-blue-600"
            />
            <span>End Arrow</span>
          </label>
        </div>
      </div>
    </div>
  );
}

function BarcodeProperties({
  node,
  updateNode,
}: {
  node: BarcodeNode;
  updateNode: (id: string, updates: Partial<DesignNode>) => void;
}) {
  const format = node.format || (node.type === 'qr' ? 'qr' : 'code128');

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
          {format === 'qr' ? 'QR Code' : 'Code 128 Barcode'}
        </span>
        <span className="bg-blue-50 text-blue-600 border border-blue-200 text-[10px] px-2 py-0.5 rounded-full font-medium">
          Dynamic Data
        </span>
      </div>

      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Encoding Format</label>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => updateNode(node.id, { type: 'barcode', format: 'code128' })}
            className={cn(
              'py-1 text-xs font-semibold rounded-md transition-colors',
              format === 'code128' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Code 128
          </button>
          <button
            type="button"
            onClick={() => updateNode(node.id, { type: 'qr', format: 'qr' })}
            className={cn(
              'py-1 text-xs font-semibold rounded-md transition-colors',
              format === 'qr' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            )}
          >
            QR Code
          </button>
        </div>
      </div>

      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Data Value / Placeholder</label>
        <input
          type="text"
          value={node.value || ''}
          onChange={(e) => updateNode(node.id, { value: e.target.value })}
          placeholder="{{ADM_NO}}"
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs px-2.5 py-1.5 text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none w-full font-mono shadow-sm"
        />
        <div className="flex flex-wrap gap-1 mt-1.5">
          {['{{ADM_NO}}', '{{NAME}}', '{{CLASS}}'].map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => updateNode(node.id, { value: token })}
              className="text-[10px] bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 font-mono transition-colors"
            >
              {token}
            </button>
          ))}
        </div>
      </div>

      <ColorInput
        label="Bars / Modules Color"
        value={node.fill || '#0f172a'}
        onChange={(color) => updateNode(node.id, { fill: color })}
      />

      <ColorInput
        label="Background Color"
        value={node.backgroundColor || '#ffffff'}
        onChange={(color) => updateNode(node.id, { backgroundColor: color })}
      />

      {format === 'code128' && (
        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={node.showText ?? true}
            onChange={(e) => updateNode(node.id, { showText: e.target.checked })}
            className="rounded text-blue-600"
          />
          <span>Show human-readable text</span>
        </label>
      )}
    </div>
  );
}
