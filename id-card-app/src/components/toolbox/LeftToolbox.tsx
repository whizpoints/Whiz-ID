import { useRef, useEffect } from 'react';
import {
  MousePointer2,
  Type,
  Image as ImageIcon,
  ImagePlus,
  Square,
  AtSign,
  ArrowUpRight,
  Barcode,
  QrCode,
  Hand,
  Shapes,
  Circle,
  Hexagon,
  SeparatorVertical,
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useDesignStore, createUniqueId } from '@/store/useDesignStore';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function LeftToolbox() {
  const { activeTool, setActiveTool, addNode, selectNode } = useDesignStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleTrigger = () => {
      fileInputRef.current?.click();
    };
    window.addEventListener('trigger-static-image-import', handleTrigger);
    return () => window.removeEventListener('trigger-static-image-import', handleTrigger);
  }, []);

  const handleImageImport = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      };
      tempImg.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="w-12 bg-white border-r border-slate-200 shadow-sm flex flex-col items-center py-2.5 gap-1.5 flex-shrink-0 z-10">
      <input
        type="file"
        ref={fileInputRef}
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleImageImport}
      />

      <ToolButton
        icon={<MousePointer2 size={18} />}
        title="Select / Move (V)"
        active={activeTool === 'select'}
        onClick={() => setActiveTool('select')}
      />
      <ToolButton
        icon={<Type size={18} />}
        title="Text (T)"
        active={activeTool === 'text'}
        onClick={() => setActiveTool('text')}
      />
      <ToolButton
        icon={<AtSign size={18} />}
        title="Dynamic Variable (@)"
        active={activeTool === 'dynamic'}
        onClick={() => setActiveTool('dynamic')}
      />
      <ToolButton
        icon={<ImagePlus size={18} />}
        title="Import Static Image / Logo (I)"
        onClick={() => fileInputRef.current?.click()}
      />
      <ToolButton
        icon={<ImageIcon size={18} />}
        title="Photo Container (P)"
        active={activeTool === 'photo'}
        onClick={() => setActiveTool('photo')}
      />
      <ToolButton
        icon={<Square size={18} />}
        title="Rectangle Shape (U)"
        active={activeTool === 'shape'}
        onClick={() => setActiveTool('shape')}
      />
      <ToolButton
        icon={<Circle size={18} />}
        title="Circle & Oval (O)"
        active={activeTool === 'circle'}
        onClick={() => setActiveTool('circle')}
      />
      <ToolButton
        icon={<Hexagon size={18} />}
        title="Polygon Shape"
        active={activeTool === 'polygon'}
        onClick={() => setActiveTool('polygon')}
      />
      <ToolButton
        icon={<Shapes size={18} className="text-emerald-600" />}
        title="Insert Symbol & Dividers (S)"
        onClick={() => window.dispatchEvent(new CustomEvent('trigger-insert-symbol'))}
      />
      <ToolButton
        icon={<ArrowUpRight size={18} />}
        title="Arrow & Line (L)"
        active={activeTool === 'arrow'}
        onClick={() => setActiveTool('arrow')}
      />
      <ToolButton
        icon={<SeparatorVertical size={18} />}
        title="Vertical Column Divider (|)"
        active={activeTool === 'vertical_line'}
        onClick={() => setActiveTool('vertical_line')}
      />
      <ToolButton
        icon={<Barcode size={18} />}
        title="Code 128 Barcode (B)"
        active={activeTool === 'barcode'}
        onClick={() => setActiveTool('barcode')}
      />
      <ToolButton
        icon={<QrCode size={18} />}
        title="QR Code (Q)"
        active={activeTool === 'qr'}
        onClick={() => setActiveTool('qr')}
      />
      <ToolButton
        icon={<Hand size={18} />}
        title="Pan (H)"
        active={activeTool === 'pan'}
        onClick={() => setActiveTool('pan')}
      />
    </div>
  );
}

function ToolButton({ icon, title, active, onClick }: { icon: React.ReactNode; title: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={cn(
        "p-2 rounded-lg transition-colors flex items-center justify-center",
        active
          ? "bg-blue-50 text-blue-600 border border-blue-200 shadow-sm"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      {icon}
    </button>
  );
}
