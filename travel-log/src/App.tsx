import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TripProvider } from './context/TripContext';
import { SettingsProvider } from './context/SettingsContext';
import { LanguageProvider } from './context/LanguageContext';
import { AchievementToastProvider } from './context/AchievementToastContext';
import './styles/Main.scss';
import ScrollToTop from './components/ScrollToTop';
import { AlertToastProvider } from './context/AlertToastContext';
import { FriendsProvider } from './context/FriendsContext';
import { WishlistProvider } from './context/WishlistContext';
import { LoadingState } from './components/StateMessage';

// kostra s navigací (a s ní knihovna animací) se stahuje až po přihlášení, ne s úvodní stránkou
const AppShell = lazy(() => import('./components/AppShell'));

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
const TripPrintPage = lazy(() => import('./pages/TripPrintPage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const RewardsPage = lazy(() => import('./pages/RewardsPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));

// než se stáhne kód stránky (stránky se načítají až při prvním otevření)
const PageLoader = () => <LoadingState className="fullscreen" />;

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

        {/* stránky po přihlášení sdílejí kostru s navigací; při přechodu mezi nimi se mění jen obsah */}
        <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
          <Route path="/map" element={<MainPage />} />
          <Route path="/countries" element={<CountryList />} />
          <Route path="/country/:code" element={<CountryDetail />} />
          <Route path="/trips/:id" element={<TripDetail />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/users/:id" element={<UserProfilePage />} />
          <Route path="/next" element={<NextTripPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/routes" element={<RoutesPage />} />
          <Route path="/routes/new" element={<RouteEditorPage key="new" />} />
          <Route path="/routes/:id" element={<RouteEditorPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/achievements" element={<AchievementsPage />} />
          <Route path="/rewards" element={<RewardsPage />} />
          <Route path="/passport" element={<PassportPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/messages/:id" element={<MessagesPage />} />
          <Route path="/admin" element={<ProtectedRoute adminOnly={true}><AdminPage /></ProtectedRoute>} />
        </Route>
        {/* deník cesty k tisku / uložení do PDF (bez ovládacích prvků aplikace) */}
        <Route path="/trips/:id/print" element={<ProtectedRoute><TripPrintPage /></ProtectedRoute>} />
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