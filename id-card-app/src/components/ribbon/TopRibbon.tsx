import { useState, useRef, useEffect, useCallback } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@radix-ui/react-tabs';
import {
  Save,
  FolderOpen,
  FilePlus,
  Download,
  Copy,
  Scissors,
  ClipboardPaste,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Type,
  Square,
  Image as ImageIcon,
  QrCode,
  Barcode,
  Hexagon,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  CopyCheck,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ImagePlus,
  Ruler,
  Grid,
  Trash2,
  Shapes,
  Circle,
  SeparatorVertical,
  Sparkles,
  Undo2,
  Redo2,
  Lock,
  Unlock,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  Magnet,
  Sparkle,
  SaveAll,
  Clock,
  FolderSearch,
  Trash,
  FileCode2,
} from 'lucide-react';
import { useDesignStore, createUniqueId, type TextNode } from '@/store/useDesignStore';
import { useBrandingStore } from '@/store/useBrandingStore';
import { STARTER_TEMPLATES } from '@/services/starterTemplates';
import {
  saveDesignInteractive,
  browseAndOpenFile,
  openRecentEntry,
} from '@/services/fileActions';
import { renderCardToCanvas, downloadCanvasAsPng } from '@/services/cardRenderer';
import { SymbolLibraryModal } from '../modals/SymbolLibraryModal';

export function TopRibbon() {
  const {
    setActiveTool,
    clearNodes,
    nodes,
    selectedNodeId,
    selectedNodeIds,
    updateNode,
    duplicateSelectedNodes,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    copySelectedNodes,
    cutSelectedNodes,
    pasteNode,
    alignNodes,
    addNode,
    selectNode,
    templateName,
    setTemplateName,
    saveTemplate,
    loadFromWid,
    savedTemplates,
    loadTemplate,
    loadStarterTemplate,
    activeSide,
    switchSide,
    frontBackground,
    backBackground,
    triggerFitCard,
    triggerZoom,
    showRulers,
    showGuides,
    snapToGuides,
    guidelines,
    toggleRulers,
    toggleGuides,
    toggleSnapToGuides,
    clearGuidelines,
    undo,
    redo,
    historyPast,
    historyFuture,
    cardWidth,
    cardHeight,
    setCardDimensions,
    currentFilePath,
    isDirty,
  } = useDesignStore();

  const { recentFiles, loadRecentFiles, removeRecentFile } = useBrandingStore();

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showSymbolModal, setShowSymbolModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [saveNameInput, setSaveNameInput] = useState(templateName);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [openModalTab, setOpenModalTab] = useState<'recent' | 'saved' | 'starters'>('recent');

  const showStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3200);
  }, []);

  const handleExportCardPngRef = useRef<() => Promise<void>>(async () => {});

  const performSave = useCallback(
    async (forceSaveAs = false) => {
      try {
        const res = await saveDesignInteractive(forceSaveAs);
        if (res.saved) {
          showStatus(res.message);
        }
      } catch (err: any) {
        console.error(err);
        showStatus(`Save failed: ${err?.message || 'Error'}`);
      }
    },
    [showStatus]
  );

  useEffect(() => {
    const handleTriggerSymbol = () => setShowSymbolModal(true);
    const handleNew = () => {
      const curr = useDesignStore.getState();
      if (curr.nodes.length === 0 && !curr.isDirty) {
        curr.clearNodes();
        curr.setTemplateName('Untitled Template');
        showStatus('New blank template created');
        return;
      }
      setConfirmAction({
        title: 'Create New Template',
        message: curr.isDirty
          ? 'You have unsaved changes. Discard changes and start a blank template?'
          : 'Clear the current card layout and start a blank template?',
        onConfirm: () => {
          useDesignStore.getState().clearNodes();
          useDesignStore.getState().setTemplateName('Untitled Template');
          showStatus('New blank template created');
        },
      });
    };
    const handleOpen = () => {
      void loadRecentFiles();
      const recents = useBrandingStore.getState().recentFiles;
      const saved = useDesignStore.getState().savedTemplates;
      setOpenModalTab(recents.length > 0 ? 'recent' : saved.length > 0 ? 'saved' : 'starters');
      setShowOpenModal(true);
    };
    const handleSave = () => {
      void performSave(false);
    };
    const handleSaveAs = () => {
      void performSave(true);
    };
    const handleExportPng = () => {
      void handleExportCardPngRef.current();
    };

    window.addEventListener('trigger-insert-symbol', handleTriggerSymbol);
    window.addEventListener('studio-new', handleNew);
    window.addEventListener('studio-open', handleOpen);
    window.addEventListener('studio-save', handleSave);
    window.addEventListener('studio-save-as', handleSaveAs);
    window.addEventListener('studio-export-png', handleExportPng);
    return () => {
      window.removeEventListener('trigger-insert-symbol', handleTriggerSymbol);
      window.removeEventListener('studio-new', handleNew);
      window.removeEventListener('studio-open', handleOpen);
      window.removeEventListener('studio-save', handleSave);
      window.removeEventListener('studio-save-as', handleSaveAs);
      window.removeEventListener('studio-export-png', handleExportPng);
    };
  }, [loadRecentFiles, performSave, showStatus]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);

  const handleImageFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      if (!dataUrl) return;

      const tempImg = new window.Image();
      tempImg.onload = () => {
        const aspect = tempImg.naturalWidth / (tempImg.naturalHeight || 1);
        const width = Math.min(100, Math.max(30, Math.round(tempImg.naturalWidth / 4)));
        const height = Math.round(width / aspect);

        const id = createUniqueId('img');
        addNode({
          id,
          type: 'image',
          x: 20,
          y: 20,
          width,
          height,
          rotation: 0,
          src: dataUrl,
          fit: 'contain',
          isPhotoPlaceholder: false,
          isDynamic: false,
        });
        selectNode(id);
        showStatus(`Imported image: ${file.name}`);
      };
      tempImg.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedTextNode = selectedNode?.type === 'text' ? (selectedNode as TextNode) : null;

  const insertTitleWithWingLines = () => {
    const cardPxWidth = cardWidth * 4;
    const centerY = Math.round(cardHeight * 2) - 10;
    const textWidth = 150;
    const wingWidth = 45;
    const wingHeight = 6;
    const gap = 5;

    const totalWidth = wingWidth + gap + textWidth + gap + wingWidth;
    const startX = Math.max(10, Math.round((cardPxWidth - totalWidth) / 2));

    const leftWingId = createUniqueId('icon_wing_l');
    const textId = createUniqueId('node_title');
    const rightWingId = createUniqueId('icon_wing_r');

    // 1. Left wing line (sharp on left, flat on right)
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
      fill: '#14532d',
      rotation: 0,
      opacity: 1,
    });

    // 2. Center editable Text box
    addNode({
      id: textId,
      type: 'text',
      text: 'STUDENT IDENTITY CARD',
      fontSize: 10,
      fontFamily: 'Inter',
      bold: true,
      fill: '#14532d',
      align: 'center',
      x: startX + wingWidth + gap,
      y: centerY,
      width: textWidth,
      height: 18,
      rotation: 0,
      opacity: 1,
    });

    // 3. Right wing line (flat on left, sharp on right)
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
      fill: '#14532d',
      rotation: 0,
      opacity: 1,
    });

    selectNode(textId);
    showStatus('Inserted Title with Sharp Wing Lines! Double-click text to edit.');
  };

  // Handle Save to internal library
  const handleSaveConfirm = () => {
    const saved = saveTemplate(saveNameInput);
    setShowSaveModal(false);
    showStatus(`Saved "${saved.name}" to library!`);
  };

  // Handle native OS Browse File (.wid / .whizbatch)
  const handleBrowseComputerFile = async () => {
    if (window.electronAPI?.showOpenFileDialog) {
      try {
        const res = await browseAndOpenFile();
        if (res.ok) {
          setShowOpenModal(false);
          showStatus(res.message);
        } else if (!res.canceled) {
          showStatus(res.message);
        }
      } catch (err: any) {
        showStatus(`Failed to open file: ${err?.message || 'Unknown error'}`);
      }
      return;
    }
    fileInputRef.current?.click();
  };

  // Handle Open modal trigger
  const handleOpenClick = () => {
    void loadRecentFiles();
    const recents = useBrandingStore.getState().recentFiles;
    setOpenModalTab(recents.length > 0 ? 'recent' : savedTemplates.length > 0 ? 'saved' : 'starters');
    setShowOpenModal(true);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as ArrayBuffer;
      const success = loadFromWid(content, null);
      if (success) {
        showStatus('Template loaded from .wid file!');
        setShowOpenModal(false);
      } else {
        showStatus('Invalid .wid template file');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  // Handle Instant Sample Card Download
  const handleExportCardPng = useCallback(async () => {
    try {
      const activeBg = activeSide === 'front' ? frontBackground : backBackground;
      const canvas = await renderCardToCanvas(nodes, undefined, {
        hideGuides: true,
        cardWidthMm: cardWidth,
        cardHeightMm: cardHeight,
        cardBackground: activeBg,
      });
      downloadCanvasAsPng(canvas, `${templateName || 'Card'}_${activeSide}_CR80.png`);
      showStatus(`Downloaded ${activeSide.toUpperCase()} CR80 ID Card PNG (600 DPI)!`);
    } catch (e) {
      console.error(e);
      showStatus('Failed to generate card image.');
    }
  }, [activeSide, backBackground, cardHeight, cardWidth, frontBackground, nodes, showStatus, templateName]);

  useEffect(() => {
    handleExportCardPngRef.current = handleExportCardPng;
  }, [handleExportCardPng]);

  // Text formatting
  const handleFontChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (selectedTextNode) {
      updateNode(selectedTextNode.id, { fontFamily: e.target.value });
    }
  };

  const handleSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (selectedTextNode) {
      updateNode(selectedTextNode.id, { fontSize: Number(e.target.value) });
    }
  };

  const handleAlignChange = (align: 'left' | 'center' | 'right' | 'justify') => {
    if (selectedTextNode) {
      updateNode(selectedTextNode.id, { align });
    }
  };

  return (
    <div className="h-32 bg-white border-b border-slate-200 flex flex-col flex-shrink-0 relative shadow-sm">
      <input
        type="file"
        ref={fileInputRef}
        accept=".wid,.json"
        className="hidden"
        onChange={handleFileInputChange}
      />
      <input
        type="file"
        ref={imageFileInputRef}
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleImageFileInputChange}
      />

      {statusMessage && (
        <div className="absolute top-2 right-4 z-50 bg-blue-600 text-white text-xs px-3.5 py-1.5 rounded-full shadow-lg font-medium animate-fade-in">
          {statusMessage}
        </div>
      )}

      <Tabs defaultValue="home" className="w-full flex flex-col h-full">
        <TabsList className="flex bg-slate-100/70 border-b border-slate-200 px-2 pt-1.5 gap-1 items-center">
          <TabsTrigger
            value="file"
            className="px-4 py-1 rounded-t-md text-xs font-medium text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border-t-2 data-[state=active]:border-t-blue-600 data-[state=active]:border-x data-[state=active]:border-slate-200 data-[state=active]:font-semibold"
          >
            File
          </TabsTrigger>
          <TabsTrigger
            value="home"
            className="px-4 py-1 rounded-t-md text-xs font-medium text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border-t-2 data-[state=active]:border-t-blue-600 data-[state=active]:border-x data-[state=active]:border-slate-200 data-[state=active]:font-semibold"
          >
            Home
          </TabsTrigger>
          <TabsTrigger
            value="insert"
            className="px-4 py-1 rounded-t-md text-xs font-medium text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border-t-2 data-[state=active]:border-t-blue-600 data-[state=active]:border-x data-[state=active]:border-slate-200 data-[state=active]:font-semibold"
          >
            Insert
          </TabsTrigger>
          <TabsTrigger
            value="arrange"
            className="px-4 py-1 rounded-t-md text-xs font-medium text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border-t-2 data-[state=active]:border-t-blue-600 data-[state=active]:border-x data-[state=active]:border-slate-200 data-[state=active]:font-semibold"
          >
            Arrange
          </TabsTrigger>
          <TabsTrigger
            value="view"
            className="px-4 py-1 rounded-t-md text-xs font-medium text-slate-600 transition-colors data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border-t-2 data-[state=active]:border-t-blue-600 data-[state=active]:border-x data-[state=active]:border-slate-200 data-[state=active]:font-semibold"
          >
            View
          </TabsTrigger>

          <div className="ml-auto pr-4 flex items-center gap-3 text-xs text-slate-500">
            {/* Front / Back Card Side Toggle */}
            <div className="flex items-center bg-slate-200/70 p-0.5 rounded-md border border-slate-200">
              <button
                type="button"
                onClick={() => switchSide('front')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  activeSide === 'front'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => switchSide('back')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  activeSide === 'back'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Back
              </button>
            </div>
            <div className="flex items-center gap-1.5" title={currentFilePath || 'Not saved to disk yet (press Ctrl+S)'}>
              <span className="text-slate-400">File:</span>
              <span className="font-semibold text-slate-700 bg-slate-200/60 px-2 py-0.5 rounded border border-slate-200 max-w-[220px] truncate flex items-center gap-1">
                {currentFilePath ? currentFilePath.split(/[\\/]/).pop() : templateName}
                {isDirty && <span className="text-amber-600 font-black" title="Unsaved changes">*</span>}
              </span>
            </div>
          </div>
        </TabsList>

        <div className="flex-1 px-4 py-2 bg-white">
          {/* File Tab */}
          <TabsContent value="file" className="flex h-full items-center gap-4 outline-none">
            <RibbonGroup title="Document">
              <RibbonButton
                icon={<FilePlus size={20} />}
                label="New"
                onClick={() => {
                  if (nodes.length === 0 && !isDirty) {
                    clearNodes();
                    setTemplateName('Untitled Template');
                    showStatus('New blank template created');
                    return;
                  }
                  setConfirmAction({
                    title: 'Create New Template',
                    message: isDirty
                      ? 'You have unsaved changes. Discard changes and start a blank template?'
                      : 'Clear the current card layout and start a blank template?',
                    onConfirm: () => {
                      clearNodes();
                      setTemplateName('Untitled Template');
                      showStatus('New blank template created');
                    },
                  });
                }}
              />
              <RibbonButton icon={<FolderOpen size={20} />} label="Open" onClick={handleOpenClick} />
              <RibbonButton
                icon={<Save size={20} className={isDirty ? 'text-blue-600' : ''} />}
                label={currentFilePath ? 'Save' : 'Save (.wid)'}
                onClick={() => void performSave(false)}
              />
              <RibbonButton
                icon={<SaveAll size={20} />}
                label="Save As..."
                onClick={() => void performSave(true)}
              />
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Quick Library & Disk">
              <RibbonButton
                icon={<FolderSearch size={20} />}
                label="Browse PC"
                onClick={() => void handleBrowseComputerFile()}
              />
              <RibbonButton
                icon={<Save size={20} className="text-slate-500" />}
                label="Save Library"
                onClick={() => {
                  setSaveNameInput(templateName);
                  setShowSaveModal(true);
                }}
              />
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Export">
              <RibbonButton
                icon={<Download size={20} />}
                label="Sample PNG"
                onClick={handleExportCardPng}
              />
            </RibbonGroup>
          </TabsContent>

          {/* Home Tab */}
          <TabsContent value="home" className="flex h-full items-center gap-4 outline-none">
            <RibbonGroup title="History">
              <div className="flex flex-col gap-1">
                <RibbonSmallButton
                  icon={<Undo2 size={13} />}
                  label="Undo"
                  disabled={historyPast.length === 0}
                  onClick={() => undo()}
                />
                <RibbonSmallButton
                  icon={<Redo2 size={13} />}
                  label="Redo"
                  disabled={historyFuture.length === 0}
                  onClick={() => redo()}
                />
              </div>
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Clipboard">
              <div className="flex flex-col gap-1 mr-2">
                <RibbonSmallButton
                  icon={<Copy size={13} />}
                  label="Copy"
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => copySelectedNodes()}
                />
                <RibbonSmallButton
                  icon={<Scissors size={13} />}
                  label="Cut"
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => cutSelectedNodes()}
                />
              </div>
              <RibbonButton icon={<ClipboardPaste size={20} />} label="Paste" onClick={() => pasteNode()} />
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Font">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1">
                  <select
                    value={selectedTextNode?.fontFamily || 'Inter'}
                    disabled={!selectedTextNode}
                    onChange={handleFontChange}
                    className="bg-slate-50 border border-slate-200 rounded text-xs px-2 py-1 text-slate-800 outline-none w-32 disabled:opacity-50 hover:border-slate-300 focus:border-blue-500 shadow-sm"
                  >
                    <option value="Inter">Inter</option>
                    <option value="Arial">Arial</option>
                    <option value="Helvetica">Helvetica</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Courier New">Courier New</option>
                    <option value="Verdana">Verdana</option>
                  </select>
                  <select
                    value={selectedTextNode?.fontSize || 16}
                    disabled={!selectedTextNode}
                    onChange={handleSizeChange}
                    className="bg-slate-50 border border-slate-200 rounded text-xs px-2 py-1 text-slate-800 outline-none w-16 disabled:opacity-50 hover:border-slate-300 focus:border-blue-500 shadow-sm"
                  >
                    {[10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <RibbonSmallIconButton
                    icon={<Bold size={13} />}
                    disabled={!selectedTextNode}
                    active={Boolean(selectedTextNode?.bold)}
                    onClick={() =>
                      selectedTextNode &&
                      updateNode(selectedTextNode.id, { bold: !selectedTextNode.bold })
                    }
                  />
                  <RibbonSmallIconButton
                    icon={<Italic size={13} />}
                    disabled={!selectedTextNode}
                    active={Boolean(selectedTextNode?.italic)}
                    onClick={() =>
                      selectedTextNode &&
                      updateNode(selectedTextNode.id, { italic: !selectedTextNode.italic })
                    }
                  />
                  <RibbonSmallIconButton
                    icon={<Underline size={13} />}
                    disabled={!selectedTextNode}
                    active={Boolean(selectedTextNode?.underline)}
                    onClick={() =>
                      selectedTextNode &&
                      updateNode(selectedTextNode.id, { underline: !selectedTextNode.underline })
                    }
                  />
                </div>
              </div>
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Alignment">
              <div className="flex items-center gap-1">
                <RibbonSmallIconButton
                  icon={<AlignLeft size={13} />}
                  disabled={!selectedTextNode}
                  active={selectedTextNode?.align === 'left' || !selectedTextNode?.align}
                  onClick={() => handleAlignChange('left')}
                />
                <RibbonSmallIconButton
                  icon={<AlignCenter size={13} />}
                  disabled={!selectedTextNode}
                  active={selectedTextNode?.align === 'center'}
                  onClick={() => handleAlignChange('center')}
                />
                <RibbonSmallIconButton
                  icon={<AlignRight size={13} />}
                  disabled={!selectedTextNode}
                  active={selectedTextNode?.align === 'right'}
                  onClick={() => handleAlignChange('right')}
                />
                <RibbonSmallIconButton
                  icon={<AlignJustify size={13} />}
                  disabled={!selectedTextNode}
                  active={selectedTextNode?.align === 'justify'}
                  onClick={() => handleAlignChange('justify')}
                />
              </div>
            </RibbonGroup>
          </TabsContent>

          {/* Insert Tab */}
          <TabsContent value="insert" className="flex h-full items-center gap-4 outline-none">
            <RibbonGroup title="Images & Graphics">
              <RibbonButton
                icon={<ImagePlus size={20} className="text-blue-600" />}
                label="Import Image"
                onClick={() => imageFileInputRef.current?.click()}
              />
              <RibbonButton
                icon={<ImageIcon size={20} className="text-amber-600" />}
                label="Photo Frame"
                onClick={() => setActiveTool('photo')}
              />
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Vector Elements">
              <RibbonButton
                icon={<Shapes size={20} className="text-emerald-600" />}
                label="Insert Symbol"
                onClick={() => setShowSymbolModal(true)}
              />
              <RibbonButton icon={<Type size={20} />} label="Text Box" onClick={() => setActiveTool('text')} />
              <RibbonButton icon={<Square size={20} />} label="Rectangle" onClick={() => setActiveTool('shape')} />
              <RibbonButton icon={<Circle size={20} />} label="Circle / Oval" onClick={() => setActiveTool('circle')} />
              <RibbonButton icon={<Hexagon size={20} />} label="Polygon" onClick={() => setActiveTool('polygon')} />
              <RibbonButton
                icon={<SeparatorVertical size={20} />}
                label="Divider (|)"
                onClick={() => setActiveTool('vertical_line')}
              />
              <RibbonButton
                icon={<Sparkles size={20} className="text-amber-500" />}
                label="Wing Header"
                onClick={insertTitleWithWingLines}
              />
              <RibbonButton icon={<Barcode size={20} />} label="Barcode" onClick={() => setActiveTool('barcode')} />
              <RibbonButton icon={<QrCode size={20} />} label="QR Code" onClick={() => setActiveTool('qr')} />
            </RibbonGroup>
          </TabsContent>

          {/* Arrange Tab */}
          <TabsContent value="arrange" className="flex h-full items-center gap-4 outline-none">
            <RibbonGroup title="Z-Order">
              <div className="flex items-center gap-1">
                <RibbonSmallButton
                  icon={<ArrowUp size={14} />}
                  label="Forward"
                  disabled={!selectedNodeId}
                  onClick={() => selectedNodeId && bringForward(selectedNodeId)}
                />
                <RibbonSmallButton
                  icon={<ArrowDown size={14} />}
                  label="Backward"
                  disabled={!selectedNodeId}
                  onClick={() => selectedNodeId && sendBackward(selectedNodeId)}
                />
              </div>
              <div className="flex items-center gap-1">
                <RibbonSmallButton
                  icon={<ChevronsUp size={14} />}
                  label="To Front"
                  disabled={!selectedNodeId}
                  onClick={() => selectedNodeId && bringToFront(selectedNodeId)}
                />
                <RibbonSmallButton
                  icon={<ChevronsDown size={14} />}
                  label="To Back"
                  disabled={!selectedNodeId}
                  onClick={() => selectedNodeId && sendToBack(selectedNodeId)}
                />
              </div>
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Align">
              <div className="grid grid-cols-3 gap-0.5">
                <RibbonSmallIconButton
                  icon={<AlignHorizontalJustifyStart size={14} />}
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => alignNodes('left')}
                />
                <RibbonSmallIconButton
                  icon={<AlignHorizontalJustifyCenter size={14} />}
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => alignNodes('center')}
                />
                <RibbonSmallIconButton
                  icon={<AlignHorizontalJustifyEnd size={14} />}
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => alignNodes('right')}
                />
                <RibbonSmallIconButton
                  icon={<AlignVerticalJustifyStart size={14} />}
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => alignNodes('top')}
                />
                <RibbonSmallIconButton
                  icon={<AlignVerticalJustifyCenter size={14} />}
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => alignNodes('middle')}
                />
                <RibbonSmallIconButton
                  icon={<AlignVerticalJustifyEnd size={14} />}
                  disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                  onClick={() => alignNodes('bottom')}
                />
              </div>
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Actions">
              <RibbonButton
                icon={<CopyCheck size={20} />}
                label="Duplicate"
                disabled={selectedNodeIds.length === 0 && !selectedNodeId}
                onClick={() => duplicateSelectedNodes()}
              />
              <RibbonButton
                icon={selectedNode?.locked ? <Lock size={20} className="text-amber-600" /> : <Unlock size={20} />}
                label={selectedNode?.locked ? 'Unlock' : 'Lock'}
                disabled={!selectedNodeId}
                onClick={() => selectedNode && updateNode(selectedNode.id, { locked: !selectedNode.locked })}
              />
            </RibbonGroup>
          </TabsContent>

          {/* View Tab */}
          <TabsContent value="view" className="flex h-full items-center gap-4 outline-none">
            <RibbonGroup title="Zoom & Pan">
              <RibbonButton
                icon={<Maximize2 size={20} />}
                label="Fit Card"
                onClick={() => {
                  triggerFitCard();
                  showStatus('Centered and fitted card');
                }}
              />
              <div className="flex flex-col gap-1">
                <RibbonSmallButton
                  icon={<ZoomIn size={14} />}
                  label="Zoom In"
                  onClick={() => triggerZoom('in')}
                />
                <RibbonSmallButton
                  icon={<ZoomOut size={14} />}
                  label="Zoom Out"
                  onClick={() => triggerZoom('out')}
                />
              </div>
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Card Orientation">
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => {
                    setCardDimensions(86, 54);
                    triggerFitCard();
                    showStatus('Switched to CR80 Landscape (86 × 54 mm)');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                    cardWidth >= cardHeight
                      ? 'bg-blue-50 text-blue-700 border-blue-200 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Landscape (86×54)
                </button>
                <button
                  onClick={() => {
                    setCardDimensions(54, 86);
                    triggerFitCard();
                    showStatus('Switched to CR80 Portrait (54 × 86 mm)');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                    cardHeight > cardWidth
                      ? 'bg-blue-50 text-blue-700 border-blue-200 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Portrait (54×86)
                </button>
              </div>
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup title="Guides & Rulers">
              <RibbonButton
                icon={<Ruler size={20} className={showRulers ? 'text-blue-600' : 'text-slate-400'} />}
                label={showRulers ? 'Hide Rulers' : 'Show Rulers'}
                onClick={toggleRulers}
              />
              <RibbonButton
                icon={<Grid size={20} className={showGuides ? 'text-blue-600' : 'text-slate-400'} />}
                label={showGuides ? 'Hide Guides' : 'Show Guides'}
                onClick={toggleGuides}
              />
              <RibbonButton
                icon={<Magnet size={20} className={snapToGuides ? 'text-blue-600' : 'text-slate-400'} />}
                label={snapToGuides ? 'Snap: On' : 'Snap: Off'}
                onClick={toggleSnapToGuides}
              />
              <RibbonButton
                icon={<Trash2 size={20} className="text-slate-500" />}
                label="Clear Guides"
                disabled={guidelines.length === 0}
                onClick={() => {
                  setConfirmAction({
                    title: 'Clear Guidelines',
                    message: 'Remove all ruler guidelines from this card layout?',
                    onConfirm: () => {
                      clearGuidelines();
                      showStatus('All guidelines removed');
                    },
                  });
                }}
              />
            </RibbonGroup>
          </TabsContent>
        </div>
      </Tabs>

      {/* Save Template Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold text-slate-900 mb-2">Save Layout Template</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter a name for this ID card template to save it to your local library.
            </p>
            <input
              type="text"
              value={saveNameInput}
              onChange={(e) => setSaveNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveConfirm();
                if (e.key === 'Escape') setShowSaveModal(false);
              }}
              placeholder="e.g., Student ID Portrait 2026"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-500 mb-4"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowSaveModal(false)}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveConfirm}
                className="px-4 py-2 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm"
              >
                Save Layout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Open File / Template Modal */}
      {showOpenModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-2xl shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Open Design or Recent File</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Re-open files directly from where you saved them on your PC, load from the vault library, or start from a preset.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleBrowseComputerFile()}
                className="px-3.5 py-2 rounded-xl text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5 shadow-sm shrink-0"
              >
                <FolderSearch size={14} /> Browse PC (.wid)...
              </button>
            </div>

            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mb-3 text-xs">
              <button
                type="button"
                onClick={() => setOpenModalTab('recent')}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                  openModalTab === 'recent' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock size={12} /> Recent Files ({recentFiles.length})
              </button>
              <button
                type="button"
                onClick={() => setOpenModalTab('saved')}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
                  openModalTab === 'saved' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vault Library ({savedTemplates.length})
              </button>
              <button
                type="button"
                onClick={() => setOpenModalTab('starters')}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1 ${
                  openModalTab === 'starters' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkle size={12} /> Starter Presets ({STARTER_TEMPLATES.length})
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 mb-4 pr-1">
              {openModalTab === 'recent' ? (
                recentFiles.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-8 border border-dashed border-slate-200 rounded-xl space-y-2">
                    <div>No recent files saved on disk yet.</div>
                    <div className="text-[11px] text-slate-400">
                      Press <strong>Ctrl+S</strong> or click <strong>Save As</strong> to save a <code>.wid</code> file anywhere on your PC.
                    </div>
                  </div>
                ) : (
                  recentFiles.map((item) => {
                    const missing = item.exists === false;
                    return (
                      <div
                        key={item.filePath}
                        onClick={async () => {
                          if (missing) {
                            showStatus(`File not found at ${item.filePath}`);
                            return;
                          }
                          const res = await openRecentEntry(item);
                          if (res.ok) {
                            setShowOpenModal(false);
                            showStatus(res.message);
                          } else {
                            showStatus(res.message);
                          }
                        }}
                        className={`p-3 border rounded-xl flex justify-between items-center gap-3 text-xs transition-colors ${
                          missing
                            ? 'bg-rose-50/50 border-rose-200 opacity-75 cursor-not-allowed'
                            : 'bg-slate-50 hover:bg-blue-50/60 border-slate-200 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <div className="p-2 rounded-lg bg-white border border-slate-200 text-blue-600 shrink-0 mt-0.5">
                            <FileCode2 size={15} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 truncate">{item.fileName}</span>
                              {item.cardSize && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/70 text-slate-600 font-mono">
                                  {item.cardSize}
                                </span>
                              )}
                              {missing && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-semibold">
                                  Missing / Moved
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] font-mono text-slate-500 truncate mt-0.5" title={item.filePath}>
                              {item.filePath}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {item.templateName} • Opened {new Date(item.lastOpenedAt).toLocaleString()}
                              {item.sizeBytes ? ` • ${(item.sizeBytes / 1024).toFixed(1)} KB` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          {window.electronAPI?.showItemInFolder && (
                            <button
                              type="button"
                              onClick={() => void window.electronAPI?.showItemInFolder?.(item.filePath)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white border border-transparent hover:border-slate-200"
                              title="Show file in Windows Explorer"
                            >
                              <FolderOpen size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void removeRecentFile(item.filePath)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white border border-transparent hover:border-slate-200"
                            title="Remove from recent list"
                          >
                            <Trash size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : openModalTab === 'saved' ? (
                savedTemplates.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-lg">
                    No templates in Vault Library yet. Try a Starter Preset or save your current design!
                  </div>
                ) : (
                  savedTemplates.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => {
                        loadTemplate(t.id);
                        setShowOpenModal(false);
                        showStatus(`Loaded template "${t.name}"`);
                      }}
                      className="p-3 bg-slate-50 hover:bg-blue-50/50 border border-slate-200 rounded-lg cursor-pointer flex justify-between items-center text-xs transition-colors"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{t.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {t.nodes.length} front{(t.backNodes?.length || 0) > 0 ? ` + ${t.backNodes?.length} back` : ''} elements • {t.cardWidth}×{t.cardHeight}mm • Updated {new Date(t.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span className="text-blue-600 font-medium">Load</span>
                    </div>
                  ))
                )
              ) : (
                STARTER_TEMPLATES.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      loadStarterTemplate(t);
                      setShowOpenModal(false);
                      showStatus(`Loaded starter "${t.name}"`);
                    }}
                    className="p-3 bg-slate-50 hover:bg-blue-50/50 border border-slate-200 rounded-lg cursor-pointer flex justify-between items-center text-xs transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{t.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {t.nodes.length} front{(t.backNodes?.length || 0) > 0 ? ` + ${t.backNodes?.length} back` : ' (front only)'} • {t.cardWidth}×{t.cardHeight} mm
                      </div>
                    </div>
                    <span className="text-blue-600 font-semibold">Use Preset</span>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end items-center">
              <button
                onClick={() => setShowOpenModal(false)}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Symbol & Icon Library Modal */}
      <SymbolLibraryModal
        isOpen={showSymbolModal}
        onClose={() => setShowSymbolModal(false)}
      />

      {/* Confirm Action Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-1">{confirmAction.title}</h3>
            <p className="text-xs text-slate-500 mb-5">{confirmAction.message}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmAction.onConfirm();
                  setConfirmAction(null);
                }}
                className="px-4 py-2 rounded-lg text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold shadow-sm"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RibbonGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center h-full justify-between pb-1">
      <div className="flex items-center h-full gap-1">{children}</div>
      <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">{title}</span>
    </div>
  );
}

function RibbonDivider() {
  return <div className="w-px h-12 bg-slate-200 mx-2" />;
}

function RibbonButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center justify-center p-2 rounded-lg hover:bg-slate-100 text-slate-700 hover:text-blue-600 transition-colors w-16 h-14 gap-1 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {icon}
      <span className="text-[10px] whitespace-nowrap">{label}</span>
    </button>
  );
}

function RibbonSmallButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-100 text-slate-700 hover:text-blue-600 transition-colors text-xs disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function RibbonSmallIconButton({
  icon,
  onClick,
  disabled,
  active,
}: {
  icon: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`p-1 rounded transition-colors ${
        active
          ? 'bg-blue-50 text-blue-600 border border-blue-200 shadow-sm'
          : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
      } disabled:opacity-40 disabled:hover:bg-transparent`}
    >
      {icon}
    </button>
  );
}
