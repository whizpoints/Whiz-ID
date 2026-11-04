import { useRef } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Upload,
  RotateCcw,
} from 'lucide-react';
import {
  useDesignStore,
  type DesignNode,
  type TextNode,
  type ShapeNode,
  type ImageNode,
  type IconNode,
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
        </div>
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

  return (
    <div className="p-4 space-y-3">
      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100">
        Shape Appearance
      </div>

      {/* Shape Type Toggle */}
      <div>
        <label className="text-xs text-slate-500 font-medium block mb-1">Shape Type</label>
        <div className="flex gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => updateNode(node.id, { shapeType: 'rect' })}
            className={cn(
              'flex-1 py-1 text-xs font-semibold rounded-md transition-colors',
              !isCircle
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Rectangle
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
              'flex-1 py-1 text-xs font-semibold rounded-md transition-colors',
              isCircle
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Circle / Oval
          </button>
        </div>
      </div>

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
  const nodes = useDesignStore((state) => state.nodes);
  const selectedNodeId = useDesignStore((state) => state.selectedNodeId);
  const updateNode = useDesignStore((state) => state.updateNode);
  const deleteNode = useDesignStore((state) => state.deleteNode);

  const selectedNode = nodes.find((node) => node.id === selectedNodeId);

  if (!selectedNode) {
    return (
      <div className="w-64 bg-white border-l border-slate-200 shadow-sm flex flex-col flex-shrink-0 h-full">
        <div className="p-3 border-b border-slate-200 font-semibold text-sm text-slate-800">
          Properties
        </div>
        <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-400">
          Select an object to edit its properties
        </div>
      </div>
    );
  }

  return (
    <div className="w-64 bg-white border-l border-slate-200 shadow-sm flex flex-col flex-shrink-0 h-full text-slate-800">
      <div className="p-3 border-b border-slate-200 font-semibold text-sm text-slate-800 flex items-center justify-between">
        <span>Properties</span>
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
          {selectedNode.type}
        </span>
      </div>

      <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
        {/* Transform Section (Common to ALL node types) */}
        <div className="p-4 space-y-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold pb-1.5 border-b border-slate-100">
            Transform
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
              onClick={() => deleteNode(selectedNode.id)}
              className="bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <Trash2 size={14} />
              <span>Delete Object</span>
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
      </div>
    </div>
  );
}
