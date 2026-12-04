import React, { Suspense, lazy, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import NotificationBell from './NotificationBell';
import MilesChip from './MilesChip';
import BottomMenu from './BottomMenu';
import SideNav from './SideNav';

const AddTripModal = lazy(() => import('./AddTripModal'));

// společná kostra stránek po přihlášení: navigace (postranní panel na počítači, spodní menu na telefonu),
// upozornění vpravo nahoře a obsah stránky
const AppShell: React.FC = () => {
  const { settings } = useSettings();
  const [addOpen, setAddOpen] = useState(false);
  const themeClass = settings?.darkModeEnabled ? 'dark-theme-active' : 'light-theme-active';

  return (
    <div className={`app-theme-container ${themeClass}`} style={{ minHeight: '100vh' }}>
      <SideNav onAddTrip={() => setAddOpen(true)} />
      <MilesChip />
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
  );
};

export default AppShell;
