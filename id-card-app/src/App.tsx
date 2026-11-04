import { useState } from 'react';
import { FramelessBar } from './components/layout/FramelessBar';
import { AppLayout } from './components/layout/AppLayout';

export type Viewport = 'studio' | 'data' | 'spooler' | 'settings';

function App() {
  const [activeViewport, setActiveViewport] = useState<Viewport>('studio');

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-50 text-slate-800 antialiased font-sans select-none">
      <FramelessBar />
      <AppLayout activeViewport={activeViewport} setActiveViewport={setActiveViewport} />
    </div>
  )
}

export default App;
