import React, { createContext, useState, useContext, useEffect, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { API_URL } from '../config/api';
import { detectInitialLanguage, storeLanguage } from '../utils/language';
import type { ActivityAudience, ProfileVisibility } from '../services/socialApi';

interface Settings {
  travelGoal: number;
  notificationsEnabled: boolean;
  darkModeEnabled: boolean;
  language: string;
  profileVisibility: ProfileVisibility;
  // komu se v přehledu Aktivita zobrazí moje nové cesty a úspěchy
  activityAudience: ActivityAudience;
  // podepsaný odkaz na profilovou fotku (relativní k API_URL), null = bez fotky
  profilePictureUrl: string | null;
  // ISO kód domovské země (null = nezadaná)
  homeCountry: string | null;
}

// nastavení, která uživatel mění formulářem (profilová fotka má vlastní endpointy)
type EditableSettings = Omit<Settings, 'profilePictureUrl'>;

interface SettingsContextType {
  settings: Settings;
  updateSettings: (newSettings: Partial<EditableSettings>) => Promise<void>;
  uploadProfilePicture: (image: Blob) => Promise<void>;
  removeProfilePicture: () => Promise<void>;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<Settings>({
    travelGoal: 20,
    notificationsEnabled: true,
    darkModeEnabled: false,
    // nepřihlášený návštěvník dostane jazyk z dřívější volby nebo z prohlížeče
    language: detectInitialLanguage(),
    profileVisibility: 'FOLLOWERS',
    activityAudience: 'FOLLOWERS',
    profilePictureUrl: null,
    homeCountry: null
  });

  const [loading, setLoading] = useState(true);
  const { token } = useAuth();

  useEffect(() => {
    if (settings.darkModeEnabled) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [settings.darkModeEnabled]);

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/settings`, {
      headers: { "Authorization": `Bearer ${token}` }
    })
    .then(res => res.json())
    .then(data => {
      setSettings(prev => ({
        travelGoal: data.travelGoal,
        notificationsEnabled: data.notificationsEnabled,
        darkModeEnabled: data.darkModeEnabled,
        language: data.language || prev.language,
        profileVisibility: data.profileVisibility ?? prev.profileVisibility,
        activityAudience: data.activityAudience ?? prev.activityAudience,
        profilePictureUrl: data.profilePictureUrl ?? null,
        homeCountry: data.homeCountry ?? null
      }));
      setLoading(false);
    })
    .catch(err => console.error("Chyba při načítání nastavení:", err));
  }, [token]);

  const updateSettings = async (newSettings: Partial<EditableSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);

    // volba jazyka se pamatuje i v prohlížeči, aby platila i před přihlášením
    if (newSettings.language) storeLanguage(newSettings.language);
    // bez přihlášení se nastavení na server neukládá
    if (!token) return;

    const { travelGoal, notificationsEnabled, darkModeEnabled, language, profileVisibility, activityAudience, homeCountry } = updated;
    try {
      await fetch(`${API_URL}/api/settings/update`, {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ travelGoal, notificationsEnabled, darkModeEnabled, language, profileVisibility, activityAudience, homeCountry })
      });
    } catch (error) {
      console.error("Chyba při ukládání nastavení:", error);
    }
  };

  // server vrací nastavení s novým odkazem na fotku
  const pictureRequest = async (init: RequestInit) => {
    const response = await fetch(`${API_URL}/api/settings/profile-picture`, {
      ...init,
      headers: { "Authorization": `Bearer ${token}` }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    setSettings(prev => ({ ...prev, profilePictureUrl: data.profilePictureUrl ?? null }));
  };

  const uploadProfilePicture = (image: Blob) => {
    const form = new FormData();
    form.append("file", image, "avatar.jpg");
    return pictureRequest({ method: "POST", body: form });
  };

  const removeProfilePicture = () => pictureRequest({ method: "DELETE" });

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, uploadProfilePicture, removeProfilePicture, loading }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used within SettingsProvider');
  return context;
};
