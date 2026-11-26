import React, { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';
import { socialApi } from '../services/socialApi';

// jak často se kontrolují nové žádosti o přátelství (odznak v menu)
const POLL_INTERVAL_MS = 60_000;

interface FriendsContextType {
  // počet žádostí o přátelství čekajících na odpověď přihlášeného uživatele
  incomingRequests: number;
  refreshIncoming: () => void;
}

const FriendsContext = createContext<FriendsContextType | undefined>(undefined);

export const FriendsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { token, user } = useAuth();
  const { settings } = useSettings();
  const [incomingRequests, setIncomingRequests] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshIncoming = useCallback(() => setRefreshKey((key) => key + 1), []);

  // odznak se načítá jen cestovatelům se zapnutými oznámeními (administrátor sociální funkce nemá)
  const enabled = !!token && user?.role === 'ROLE_USER' && settings.notificationsEnabled;

  useEffect(() => {
    if (!enabled) return;
    let ignore = false;
    const load = () =>
      socialApi.incomingCount(token)
        .then((data) => { if (!ignore) setIncomingRequests(data.incoming); })
        .catch(() => { /* odznak není kritický, chybu ignorujeme */ });

    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => { ignore = true; clearInterval(timer); };
  }, [enabled, token, refreshKey]);

  return (
    <FriendsContext.Provider value={{ incomingRequests: enabled ? incomingRequests : 0, refreshIncoming }}>
      {children}
    </FriendsContext.Provider>
  );
};

export const useFriends = () => {
  const context = useContext(FriendsContext);
  if (!context) throw new Error('useFriends must be used within FriendsProvider');
  return context;
};
