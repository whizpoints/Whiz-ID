import { Viewport } from '@/App';
import { Monitor, TableProperties, Printer, Settings } from 'lucide-react';
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { TemplateStudio } from '../views/TemplateStudio';
import { DataManager } from '../views/DataManager';
import { PrintSpooler } from '../views/PrintSpooler';
import { Settings as SettingsView } from '../views/Settings';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AppLayoutProps {
  activeViewport: Viewport;
  setActiveViewport: (v: Viewport) => void;
}

export function AppLayout({ activeViewport, setActiveViewport }: AppLayoutProps) {
  return (
    <div className="flex h-full w-full overflow-hidden bg-slate-50">
      {/* Sidebar Navigation */}
      <div className="w-16 h-full bg-white border-r border-slate-200 shadow-sm flex flex-col items-center py-3 gap-3 flex-shrink-0 z-20">
        <div
          className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center p-1.5 shadow-xs mb-1 group cursor-default"
          title="WhizPoint ID"
        >
          <img
            src="/logo.png"
            alt="WhizPoint ID"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith('favicon.ico')) {
                target.src = '/favicon.ico';
              }
            }}
          />
        </div>
        <NavButton
          icon={<Monitor size={22} />}
          active={activeViewport === 'studio'}
          onClick={() => setActiveViewport('studio')}
          title="Template Studio"
        />
        <NavButton
          icon={<TableProperties size={22} />}
          active={activeViewport === 'data'}
          onClick={() => setActiveViewport('data')}
          title="Data & Media"
        />
        <NavButton
          icon={<Printer size={22} />}
          active={activeViewport === 'spooler'}
          onClick={() => setActiveViewport('spooler')}
          title="Print Spooler"
        />
        <div className="flex-1" />
        <NavButton
          icon={<Settings size={22} />}
          active={activeViewport === 'settings'}
          onClick={() => setActiveViewport('settings')}
          title="Settings"
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 h-full relative overflow-hidden bg-slate-50">
        {/* We use standard mounting conditionally to prevent crazy re-render loops in hidden tabs during startup */}
        {activeViewport === 'studio' && (
          <div className="absolute inset-0 z-10"><TemplateStudio /></div>
        )}
        {activeViewport === 'data' && (
          <div className="absolute inset-0 z-10"><DataManager /></div>
        )}
        {activeViewport === 'spooler' && (
          <div className="absolute inset-0 z-10"><PrintSpooler /></div>
        )}
        {activeViewport === 'settings' && (
          <div className="absolute inset-0 z-10"><SettingsView /></div>
        )}
      </div>
    </div>
  );
}

interface NavButtonProps {
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  title: string;
}

function NavButton({ icon, active, onClick, title }: NavButtonProps) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={cn(
        "p-2.5 rounded-xl transition-all duration-200 relative group flex items-center justify-center",
        active
          ? "bg-blue-50 text-blue-600 shadow-sm border border-blue-100"
          : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
      )}
    >
      {active && (
        <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-blue-600 rounded-r-md" />
      )}
      {icon}
    </button>
  );
}
