import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  Search,
  Sparkles,
  PlusCircle,
  Trash2,
  Upload,
  Check,
  Shapes,
  Palette,
} from 'lucide-react';
import type { IdSymbol, SymbolCategory } from '@/types/symbols';
import {
  SYMBOL_CATEGORIES,
  getAllSymbols,
  saveCustomSymbol,
  deleteCustomSymbol,
} from '@/services/symbolLibrary';
import { useDesignStore, createUniqueId, type IconNode } from '@/store/useDesignStore';

interface SymbolLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_COLORS = [
  { name: 'Black (Default)', hex: '#000000' },
  { name: 'School Green', hex: '#16a34a' },
  { name: 'Deep Forest', hex: '#14532d' },
  { name: 'Corporate Blue', hex: '#2563eb' },
  { name: 'Navy Midnight', hex: '#1e3a8a' },
  { name: 'Crimson Red', hex: '#dc2626' },
  { name: 'Gold / Amber', hex: '#d97706' },
  { name: 'Slate Gray', hex: '#475569' },
  { name: 'Royal Purple', hex: '#7c3aed' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Pure White', hex: '#ffffff' },
];

function generateIconId(): string {
  return createUniqueId('icon');
}

export function SymbolLibraryModal({ isOpen, onClose }: SymbolLibraryModalProps) {
  const addNode = useDesignStore((state) => state.addNode);
  const selectNode = useDesignStore((state) => state.selectNode);
  const cardWidth = useDesignStore((state) => state.cardWidth);
  const cardHeight = useDesignStore((state) => state.cardHeight);

  const [activeCategory, setActiveCategory] = useState<SymbolCategory | 'custom_creator'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColor, setSelectedColor] = useState('#000000');
  const [customHex, setCustomHex] = useState('#000000');
  const [symbolsVersion, setSymbolsVersion] = useState(0); // For re-rendering after add/delete
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Custom SVG creator state
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<SymbolCategory>('identity');
  const [customSvgPath, setCustomSvgPath] = useState('');
  const [customViewBoxWidth, setCustomViewBoxWidth] = useState(24);
  const [customViewBoxHeight, setCustomViewBoxHeight] = useState(24);
  const [customTags, setCustomTags] = useState('');
  const [creatorError, setCreatorError] = useState<string | null>(null);
  const [creatorSuccess, setCreatorSuccess] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const allSymbols = useMemo(() => {
    // Re-evaluates when symbolsVersion changes
    return getAllSymbols(symbolsVersion);
  }, [symbolsVersion]);

  const filteredSymbols = useMemo(() => {
    return allSymbols.filter((sym) => {
      // Category filter
      if (activeCategory !== 'all' && activeCategory !== 'custom_creator') {
        if (sym.category !== activeCategory) return false;
      }

      // Search query filter
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        sym.name.toLowerCase().includes(q) ||
        sym.category.toLowerCase().includes(q) ||
        sym.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [allSymbols, activeCategory, searchQuery]);

  if (!isOpen) return null;

  // Insert a selected symbol onto the card canvas
  const handleInsertSymbol = (symbol: IdSymbol) => {
    const cardPxWidth = cardWidth * 4;
    const cardPxHeight = cardHeight * 4;

    const widthMm = symbol.defaultWidthMm || 10;
    const heightMm = symbol.defaultHeightMm || 10;
    const nodePxWidth = Math.round(widthMm * 4);
    const nodePxHeight = Math.round(heightMm * 4);

    // Center in card
    const x = Math.max(0, Math.round((cardPxWidth - nodePxWidth) / 2));
    const y = Math.max(0, Math.round((cardPxHeight - nodePxHeight) / 2));

    const id = generateIconId();

    const newNode: IconNode = {
      id,
      type: 'icon',
      iconName: symbol.name,
      svgPath: symbol.svgPath,
      viewBoxWidth: symbol.viewBoxWidth || 24,
      viewBoxHeight: symbol.viewBoxHeight || 24,
      fill: selectedColor,
      stroke: undefined,
      strokeWidth: 0,
      x,
      y,
      width: nodePxWidth,
      height: nodePxHeight,
      rotation: 0,
      opacity: 1,
    };

    addNode(newNode);
    selectNode(id);
    onClose();
  };

  // 1-Click Insert Title with Sharp Wing Lines (Line — Text — Line)
  const handleInsertWingTitle = () => {
    const cardPxWidth = cardWidth * 4;
    const centerY = Math.round(cardHeight * 2) - 10;
    const textWidth = 150;
    const wingWidth = 45;
    const wingHeight = 6;
    const gap = 5;

    const totalWidth = wingWidth + gap + textWidth + gap + wingWidth;
    const startX = Math.max(10, Math.round((cardPxWidth - totalWidth) / 2));

    const leftWingId = generateIconId();
    const textId = createUniqueId('node_title');
    const rightWingId = generateIconId();

    addNode({
      id: leftWingId,
      type: 'icon',
      iconName: 'Left Sharp Wing Line',
      svgPath: 'M 0 5 L 8 2.5 L 60 4 L 60 6 L 8 7.5 Z',
      viewBoxWidth: 60,
      viewBoxHeight: 10,
      x: startX,
      y: centerY + 6,
      width: wingWidth,
      height: wingHeight,
      fill: selectedColor,
      rotation: 0,
      opacity: 1,
    });

    addNode({
      id: textId,
      type: 'text',
      text: 'STUDENT IDENTITY CARD',
      fontSize: 10,
      fontFamily: 'Inter',
      bold: true,
      fill: selectedColor,
      align: 'center',
      x: startX + wingWidth + gap,
      y: centerY,
      width: textWidth,
      height: 18,
      rotation: 0,
      opacity: 1,
    });

    addNode({
      id: rightWingId,
      type: 'icon',
      iconName: 'Right Sharp Wing Line',
      svgPath: 'M 0 4 L 52 2.5 L 60 5 L 52 7.5 L 0 6 Z',
      viewBoxWidth: 60,
      viewBoxHeight: 10,
      x: startX + wingWidth + gap + textWidth + gap,
      y: centerY + 6,
      width: wingWidth,
      height: wingHeight,
      fill: selectedColor,
      rotation: 0,
      opacity: 1,
    });

    selectNode(textId);
    onClose();
  };

  // Parse SVG string or file content
  const parseSvgInput = (content: string) => {
    setCreatorError(null);
    setCreatorSuccess(null);
    try {
      // If it's a full SVG string
      if (content.includes('<svg') || content.includes('<path')) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(content, 'image/svg+xml');
        const parserError = doc.querySelector('parsererror');
        if (parserError) {
          throw new Error('Invalid SVG XML format.');
        }

        const svgElem = doc.querySelector('svg');
        if (svgElem) {
          const viewBox = svgElem.getAttribute('viewBox');
          if (viewBox) {
            const parts = viewBox.trim().split(/[\s,]+/).map(Number);
            if (parts.length === 4) {
              setCustomViewBoxWidth(parts[2] || 24);
              setCustomViewBoxHeight(parts[3] || 24);
            }
          } else {
            const w = parseFloat(svgElem.getAttribute('width') || '24');
            const h = parseFloat(svgElem.getAttribute('height') || '24');
            if (!isNaN(w) && w > 0) setCustomViewBoxWidth(w);
            if (!isNaN(h) && h > 0) setCustomViewBoxHeight(h);
          }
        }

        const pathElem = doc.querySelector('path');
        if (!pathElem) {
          throw new Error('No <path> element found in the SVG.');
        }
        const d = pathElem.getAttribute('d');
        if (!d) {
          throw new Error('Path element has no "d" attribute.');
        }
        setCustomSvgPath(d);
        setCreatorSuccess('SVG parsed successfully! Preview updated.');
      } else {
        // Plain path string d="..."
        const cleanD = content.replace(/^d=["']|["']$/g, '').trim();
        if (!cleanD) throw new Error('Path data cannot be empty.');
        setCustomSvgPath(cleanD);
        setCreatorSuccess('Path loaded! Preview updated.');
      }
    } catch (err: any) {
      setCreatorError(err.message || 'Failed to parse SVG.');
    }
  };

  // Handle uploading an .svg file
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!customName) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setCustomName(baseName.charAt(0).toUpperCase() + baseName.slice(1));
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        parseSvgInput(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Save new custom symbol to localStorage
  const handleSaveCustomSymbol = () => {
    if (!customName.trim()) {
      setCreatorError('Please enter a name for your symbol.');
      return;
    }
    if (!customSvgPath.trim()) {
      setCreatorError('SVG path cannot be empty.');
      return;
    }

    const newSymbol: IdSymbol = {
      id: `custom_${Date.now()}`,
      name: customName.trim(),
      category: customCategory,
      tags: customTags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      svgPath: customSvgPath.trim(),
      viewBoxWidth: customViewBoxWidth || 24,
      viewBoxHeight: customViewBoxHeight || 24,
      defaultWidthMm: customViewBoxWidth > customViewBoxHeight * 2 ? 50 : 10,
      defaultHeightMm: customViewBoxWidth > customViewBoxHeight * 2 ? 4 : 10,
    };

    saveCustomSymbol(newSymbol);
    setSymbolsVersion((v) => v + 1);
    setCreatorSuccess('Symbol saved to your custom library!');
    setActiveCategory('custom');
  };

  const handleDeleteCustom = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (pendingDeleteId === id) {
      deleteCustomSymbol(id);
      setSymbolsVersion((v) => v + 1);
      setPendingDeleteId(null);
    } else {
      setPendingDeleteId(id);
      setTimeout(() => setPendingDeleteId((curr) => (curr === id ? null : curr)), 3000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/80 w-[96vw] max-w-5xl h-[88vh] max-h-[820px] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 via-white to-slate-50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Shapes size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                Insert Symbol & Icon Library
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">
                  Vector 300 DPI
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                School emblems, ornamental pointed divider lines, contact badges, and custom vector symbols.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
            title="Close (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Toolbar: Search, Color Picker & Custom Import CTA */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-4 flex-shrink-0">
          {/* Search Bar */}
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search symbols (phone, parent, divider, sharp line, book...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none transition-all placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Quick Color Chooser */}
          <div className="flex items-center gap-2.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Palette size={15} className="text-slate-500" />
              <span>Insert Color:</span>
            </div>

            <div className="flex items-center gap-1">
              {PRESET_COLORS.slice(0, 7).map((color) => (
                <button
                  key={color.hex}
                  onClick={() => {
                    setSelectedColor(color.hex);
                    setCustomHex(color.hex);
                  }}
                  title={color.name}
                  className={`w-5 h-5 rounded-md border transition-all ${
                    selectedColor.toLowerCase() === color.hex.toLowerCase()
                      ? 'scale-110 ring-2 ring-blue-500 ring-offset-1 border-slate-400 shadow-sm'
                      : 'border-slate-300 hover:scale-105'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>

            {/* Custom Hex / Native Picker */}
            <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
              <input
                type="color"
                value={customHex}
                onChange={(e) => {
                  setCustomHex(e.target.value);
                  setSelectedColor(e.target.value);
                }}
                className="w-6 h-6 rounded cursor-pointer border border-slate-200 bg-transparent p-0"
                title="Choose custom color"
              />
              <span className="text-[11px] font-mono text-slate-600 font-medium uppercase">
                {selectedColor}
              </span>
            </div>
          </div>

          {/* Custom SVG Tab Switcher */}
          <button
            onClick={() => setActiveCategory(activeCategory === 'custom_creator' ? 'all' : 'custom_creator')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm ${
              activeCategory === 'custom_creator'
                ? 'bg-blue-600 text-white'
                : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
            }`}
          >
            <Sparkles size={15} />
            <span>{activeCategory === 'custom_creator' ? 'View Catalog' : '+ Import Custom SVG'}</span>
          </button>
        </div>

        {/* Main Body: Tabs on Left, Content on Right */}
        <div className="flex flex-1 overflow-hidden">
          {/* Category Sidebar */}
          <div className="w-56 border-r border-slate-100 bg-slate-50/50 p-2.5 flex flex-col gap-1 overflow-y-auto flex-shrink-0">
            <div className="text-[10px] uppercase font-bold text-slate-400 px-3 py-1 tracking-wider">
              Categories
            </div>
            {SYMBOL_CATEGORIES.map((cat) => {
              const count =
                cat.id === 'all'
                  ? allSymbols.length
                  : allSymbols.filter((s) => s.category === cat.id).length;
              const isActive = activeCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      isActive ? 'bg-blue-700/60 text-white' : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            <div className="mt-auto pt-3 border-t border-slate-200/60 px-2">
              <div className="text-[11px] text-slate-400 text-center leading-relaxed">
                Symbols are 100% vector and recolorable anytime from the bottom color swatches.
              </div>
            </div>
          </div>

          {/* Right Content Area */}
          <div className="flex-1 bg-slate-50/30 overflow-y-auto p-5">
            {activeCategory === 'custom_creator' ? (
              /* Custom SVG Creator View */
              <div className="max-w-2xl mx-auto bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Import Any Custom Symbol or SVG Path
                    </h3>
                    <p className="text-xs text-slate-500">
                      Paste SVG path data or upload an .svg file from your computer to use in your ID card.
                    </p>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".svg,image/svg+xml"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200"
                  >
                    <Upload size={14} />
                    Upload .SVG File
                  </button>
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Symbol Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sharp Double Arrow Banner"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Category
                    </label>
                    <select
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value as SymbolCategory)}
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none"
                    >
                      {SYMBOL_CATEGORIES.filter((c) => c.id !== 'all' && c.id !== 'custom').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* SVG Path Input */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    SVG Path (d="..." attribute or full &lt;svg&gt; markup) *
                  </label>
                  <textarea
                    rows={4}
                    placeholder='M 0 10 L 40 8 L 50 2 L 60 8 L 100 10 Z or paste full <svg>...</svg>'
                    value={customSvgPath}
                    onChange={(e) => parseSvgInput(e.target.value)}
                    className="w-full font-mono text-[11px] p-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {/* Dimensions */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      ViewBox Width
                    </label>
                    <input
                      type="number"
                      value={customViewBoxWidth}
                      onChange={(e) => setCustomViewBoxWidth(Number(e.target.value) || 24)}
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      ViewBox Height
                    </label>
                    <input
                      type="number"
                      value={customViewBoxHeight}
                      onChange={(e) => setCustomViewBoxHeight(Number(e.target.value) || 24)}
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Keywords / Tags
                    </label>
                    <input
                      type="text"
                      placeholder="comma separated"
                      value={customTags}
                      onChange={(e) => setCustomTags(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Preview Box */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col items-center justify-center gap-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Live Preview</span>
                  <div className="h-20 w-full flex items-center justify-center bg-white rounded-lg border border-slate-200/80 p-2 shadow-inner">
                    {customSvgPath ? (
                      <svg
                        viewBox={`0 0 ${customViewBoxWidth || 24} ${customViewBoxHeight || 24}`}
                        className="max-h-full max-w-full drop-shadow-sm"
                        style={{ height: '100%' }}
                      >
                        <path d={customSvgPath} fill={selectedColor} />
                      </svg>
                    ) : (
                      <span className="text-xs text-slate-400 italic">
                        Enter path data or upload SVG to see live preview
                      </span>
                    )}
                  </div>
                </div>

                {/* Status messages */}
                {creatorError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    {creatorError}
                  </div>
                )}
                {creatorSuccess && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                    {creatorSuccess}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => setActiveCategory('all')}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveCustomSymbol}
                    disabled={!customName.trim() || !customSvgPath.trim()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
                  >
                    <Check size={15} />
                    Save to My Library
                  </button>
                </div>
              </div>
            ) : filteredSymbols.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                  <Search size={28} />
                </div>
                <h4 className="text-sm font-bold text-slate-700 mb-1">No matching symbols found</h4>
                <p className="text-xs text-slate-500 max-w-xs mb-4">
                  Try searching for different keywords or add a custom SVG symbol.
                </p>
                <button
                  onClick={() => setActiveCategory('custom_creator')}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <PlusCircle size={15} />
                  Add Custom Symbol
                </button>
              </div>
            ) : (
              /* Symbols Grid */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {(activeCategory === 'dividers' || activeCategory === 'all') && !searchQuery && (
                  <div
                    onClick={handleInsertWingTitle}
                    className="col-span-full bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-2xl p-4 flex items-center justify-between cursor-pointer transition-all hover:shadow-md group select-none mb-1"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
                        <Sparkles size={20} />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                          1-Click Title with Sharp Wing Lines (Line — Text — Line)
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-800 font-bold">
                            Smart Heading Preset
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Inserts symmetrical sharp pointed wing rules flanking an editable text heading (as seen on student IDs).
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 bg-white/80 px-3 py-1.5 rounded-xl border border-emerald-200 text-xs font-semibold text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                      <span>Insert Preset</span>
                    </div>
                  </div>
                )}
                {filteredSymbols.map((symbol) => {
                  const isDivider = symbol.category === 'dividers';
                  const isCustom = symbol.id.startsWith('custom_');

                  return (
                    <div
                      key={symbol.id}
                      onClick={() => handleInsertSymbol(symbol)}
                      className={`group relative bg-white border border-slate-200/90 hover:border-blue-500 hover:shadow-md rounded-2xl p-3.5 flex flex-col items-center justify-between cursor-pointer transition-all duration-150 select-none ${
                        isDivider ? 'col-span-2 sm:col-span-3 lg:col-span-3' : 'aspect-square'
                      }`}
                    >
                      {/* Custom delete button */}
                      {isCustom && (
                        <button
                          onClick={(e) => handleDeleteCustom(e, symbol.id)}
                          className={`absolute top-2 right-2 p-1 rounded-md transition-colors ${
                            pendingDeleteId === symbol.id
                              ? 'bg-red-600 text-white text-[9px] font-bold px-1.5'
                              : 'text-slate-300 hover:text-red-500'
                          }`}
                          title={pendingDeleteId === symbol.id ? 'Click again to confirm delete' : 'Delete custom symbol'}
                        >
                          {pendingDeleteId === symbol.id ? 'Confirm?' : <Trash2 size={13} />}
                        </button>
                      )}

                      {/* Vector Icon Preview */}
                      <div
                        className={`w-full flex items-center justify-center my-auto transition-transform group-hover:scale-105 ${
                          isDivider ? 'h-10 py-1' : 'h-16'
                        }`}
                      >
                        <svg
                          viewBox={`0 0 ${symbol.viewBoxWidth || 24} ${symbol.viewBoxHeight || 24}`}
                          className="max-h-full max-w-full drop-shadow-sm transition-colors"
                          style={{
                            height: isDivider ? '24px' : '44px',
                            width: isDivider ? '100%' : 'auto',
                          }}
                        >
                          <path
                            d={symbol.svgPath}
                            fill={selectedColor}
                            className="transition-colors duration-150"
                          />
                        </svg>
                      </div>

                      {/* Label & Details */}
                      <div className="w-full text-center mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-slate-700 truncate group-hover:text-blue-600 transition-colors">
                          {symbol.name}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 flex-shrink-0 capitalize">
                          {symbol.category}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">{filteredSymbols.length}</span> symbols
            available in library.
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/50 rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
