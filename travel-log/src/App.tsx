import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TripProvider } from './context/TripContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { LanguageProvider } from './context/LanguageContext';
import { AchievementToastProvider } from './context/AchievementToastContext';
import './styles/Main.scss';
import ScrollToTop from './components/ScrollToTop';
import { AlertToastProvider } from './context/AlertToastContext';
import { FriendsProvider } from './context/FriendsContext';
import { WishlistProvider } from './context/WishlistContext';
import NotificationBell from './components/NotificationBell';
import MilesChip from './components/MilesChip';

const WelcomeScreen = lazy(() => import('./pages/WelcomeScreen'));
const MainPage = lazy(() => import('./pages/MainPage'));
const CountryList = lazy(() => import('./pages/CountryList'));
const CountryDetail = lazy(() => import('./pages/CountryDetail'));
const TripDetail = lazy(() => import('./pages/TripDetail'));
const FriendsPage = lazy(() => import('./pages/FriendsPage'));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage'));
const RoutesPage = lazy(() => import('./pages/RoutesPage'));
const NextTripPage = lazy(() => import('./pages/NextTripPage'));
const RouteEditorPage = lazy(() => import('./pages/RouteEditorPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const PassportPage = lazy(() => import('./pages/PassportPage'));
const RecapPage = lazy(() => import('./pages/RecapPage'));
const TripPrintPage = lazy(() => import('./pages/TripPrintPage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const RewardsPage = lazy(() => import('./pages/RewardsPage'));

const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <div className="loader">Loading...</div>
  </div>
);

const ThemeWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useSettings();
  const themeClass = settings?.darkModeEnabled ? 'dark-theme-active' : 'light-theme-active';

  return (
    <div className={`app-theme-container ${themeClass}`} style={{ minHeight: '100vh' }}>
      {/* upozornění vpravo nahoře na všech stránkách po přihlášení */}
      <MilesChip />
      <NotificationBell />
      {children}
    </div>
  );
};

const ProtectedRoute: React.FC<{ children: React.ReactNode; adminOnly?: boolean }> = ({ children, adminOnly }) => {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (adminOnly && user?.role !== 'ROLE_ADMIN') {
    return <Navigate to="/map" replace />;
  }

  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
            path="/"
            element={
                // administrátor je zároveň cestovatel – po přihlášení začíná na mapě jako ostatní
                isAuthenticated ? <Navigate to="/map" /> : <WelcomeScreen />
            }
        />

        <Route path="/map" element={<ProtectedRoute><ThemeWrapper><MainPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/countries" element={<ProtectedRoute><ThemeWrapper><CountryList /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/country/:code" element={<ProtectedRoute><ThemeWrapper><CountryDetail /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/trips/:id" element={<ProtectedRoute><ThemeWrapper><TripDetail /></ThemeWrapper></ProtectedRoute>} />
        {/* deník cesty k tisku / uložení do PDF (bez ovládacích prvků aplikace) */}
        <Route path="/trips/:id/print" element={<ProtectedRoute><TripPrintPage /></ProtectedRoute>} />
        <Route path="/friends" element={<ProtectedRoute><ThemeWrapper><FriendsPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/users/:id" element={<ProtectedRoute><ThemeWrapper><UserProfilePage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/next" element={<ProtectedRoute><ThemeWrapper><NextTripPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/routes" element={<ProtectedRoute><ThemeWrapper><RoutesPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/routes/new" element={<ProtectedRoute><ThemeWrapper><RouteEditorPage key="new" /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/routes/:id" element={<ProtectedRoute><ThemeWrapper><RouteEditorPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><ThemeWrapper><SettingsPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ThemeWrapper><ProfilePage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/quiz" element={<ProtectedRoute><ThemeWrapper><QuizPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/rewards" element={<ProtectedRoute><ThemeWrapper><RewardsPage /></ThemeWrapper></ProtectedRoute>} />
        <Route path="/passport" element={<ProtectedRoute><ThemeWrapper><PassportPage /></ThemeWrapper></ProtectedRoute>} />
        {/* Rok v cestování: celoobrazovkový příběh bez horních ovládacích prvků */}
        <Route path="/recap" element={<ProtectedRoute><RecapPage /></ProtectedRoute>} />
        <Route path="/recap/:year" element={<ProtectedRoute><RecapPage /></ProtectedRoute>} />
        <Route path="/users/:userId/recap/:year" element={<ProtectedRoute><RecapPage /></ProtectedRoute>} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly={true}>
              <ThemeWrapper><AdminPage /></ThemeWrapper>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <SettingsProvider>
          <LanguageProvider>
            <TripProvider>
              <AchievementToastProvider>
                <AlertToastProvider>
                  <FriendsProvider>
                    <WishlistProvider>
                      <AppContent />
                    </WishlistProvider>
                  </FriendsProvider>
                </AlertToastProvider>
              </AchievementToastProvider>
            </TripProvider>
          </LanguageProvider>
        </SettingsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;