import React, { Suspense, lazy, useState } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import NotificationBell from './NotificationBell';
import MilesChip from './MilesChip';
import MessagesChip from './MessagesChip';
import { MessagesProvider } from '../context/MessagesContext';
import BottomMenu from './BottomMenu';
import SideNav from './SideNav';

const AddTripModal = lazy(() => import('./AddTripModal'));

// společná kostra stránek po přihlášení: navigace (postranní panel na počítači, spodní menu na telefonu),
// upozornění a zprávy vpravo nahoře, spojení pro zprávy v reálném čase a obsah stránky
const AppShell: React.FC = () => {
  const { settings } = useSettings();
  const [addOpen, setAddOpen] = useState(false);
  const themeClass = settings?.darkModeEnabled ? 'dark-theme-active' : 'light-theme-active';
  // otevřená konverzace na telefonu zabírá celou obrazovku (bez menu a čipů nahoře)
  const chatOpen = useMatch('/messages/:id') !== null;

  return (
    <MessagesProvider>
    <div className={`app-theme-container ${themeClass}${chatOpen ? ' chat-open' : ''}`} style={{ minHeight: '100vh' }}>
      <SideNav onAddTrip={() => setAddOpen(true)} />
      <MilesChip />
      <MessagesChip />
      <NotificationBell />
      <div className="app-main">
        {/* při načítání další stránky zůstane navigace na místě */}
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </div>
      <BottomMenu />
      {addOpen && (
        <Suspense fallback={null}>
          <AddTripModal isOpen onClose={() => setAddOpen(false)} />
        </Suspense>
      )}
    </div>
    </MessagesProvider>
  );
};

export default AppShell;
