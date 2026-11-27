import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { API_URL } from '../config/api';

// fotka cesty; url je podepsaný odkaz s omezenou platností (relativní k API_URL)
export interface TripPhoto {
  id: number;
  url: string;
  caption: string | null;
  createdAt: string;
}

// způsob dopravy na cestu (kódy stejné jako TransportMode na backendu)
export const TRANSPORT_MODES = ['PLANE', 'CAR', 'TRAIN', 'BUS', 'SHIP', 'BIKE'] as const;
export type TransportMode = typeof TRANSPORT_MODES[number];

export interface Trip {
  id: number;
  country: {
    isoCode: string;
    continent: string;
  };
  arrivalDate: string;
  departureDate: string;
  note: string | null;
  transportMode: TransportMode | null;
  photos: TripPhoto[];
}

// data cesty z formuláře (data ve formátu YYYY-MM-DD)
export interface TripInput {
  countryCode: string;
  arrivalDate: string;
  departureDate: string;
  note: string;
  transportMode: TransportMode | null;
}

// výsledek uložení cesty: id cesty (pro nahrání fotek) a nově získané úspěchy
export interface SaveTripResult {
  tripId: number;
  unlocked: UnlockedAchievement[];
}

// achievement, který uživatel získal uložením cesty (texty a ikonu dohledá frontend podle kódu)
export interface UnlockedAchievement {
  code: string;
  type: string;
  requirementValue: number;
  currentValue: number;
  earnedAt: string;
}

interface TripContextType {
  trips: Trip[];
  // vrací id cesty a úspěchy nově odemčené touto změnou; při chybě vyhodí výjimku
  addTrip: (input: TripInput) => Promise<SaveTripResult>;
  updateTrip: (tripId: number, input: TripInput) => Promise<SaveTripResult>;
  deleteTrip: (tripId: number) => Promise<void>;
  // operace s fotkami vyhazují chybu se zprávou ze serveru, aby ji stránka mohla zobrazit
  uploadPhotos: (tripId: number, files: Blob[]) => Promise<void>;
  updatePhotoCaption: (tripId: number, photoId: number, caption: string) => Promise<void>;
  deletePhoto: (tripId: number, photoId: number) => Promise<void>;
  // znovu načte cesty ze serveru (např. po dokončení plánované trasy)
  reload: () => Promise<void>;
  loading: boolean;
}

const TripContext = createContext<TripContextType | undefined>(undefined);

// přečte chybovou zprávu z odpovědi backendu (ApiErrorResponse)
const errorMessage = async (response: Response) => {
  try {
    const body = await response.json();
    return typeof body.message === 'string' ? body.message : `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
};

export const TripProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const { token } = useAuth();

  const fetchVisits = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/visits/my-visits`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTrips(data);
      }
    } catch (err) {
      console.error("Error fetching visits:", err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchVisits();
  }, [fetchVisits]);

  // nahradí cestu v seznamu verzí, kterou vrátil server
  const replaceTrip = (updated: Trip) => {
    setTrips(prev => prev.map(trip => trip.id === updated.id ? updated : trip));
  };

  // chyba se nepolyká: formulář ji musí uživateli ukázat místo oslavy
  const saveTrip = async (url: string, method: 'POST' | 'PUT', input: TripInput): Promise<SaveTripResult> => {
    const response = await fetch(url, {
      method,
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(input)
    });
    if (!response.ok) {
      throw new Error(await errorMessage(response));
    }
    const data = await response.json();
    await fetchVisits();
    return { tripId: data.visit.id, unlocked: data.newlyUnlocked || [] };
  };

  const addTrip = (input: TripInput) => saveTrip(`${API_URL}/api/visits/add`, 'POST', input);

  const updateTrip = (tripId: number, input: TripInput) => saveTrip(`${API_URL}/api/visits/${tripId}`, 'PUT', input);

  const deleteTrip = async (tripId: number) => {
    try {
      const response = await fetch(`${API_URL}/api/visits/${tripId}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (response.ok) {
        setTrips(prev => prev.filter(trip => trip.id !== tripId));
      } else {
        console.error("Failed to delete trip on server");
      }
    } catch (error) {
      console.error("Error during deleteTrip:", error);
    }
  };

  const tripRequest = async (path: string, init: RequestInit) => {
    const response = await fetch(`${API_URL}/api/visits/${path}`, {
      ...init,
      headers: { "Authorization": `Bearer ${token}`, ...init.headers }
    });
    if (!response.ok) {
      throw new Error(await errorMessage(response));
    }
    replaceTrip(await response.json());
  };

  const uploadPhotos = (tripId: number, files: Blob[]) => {
    const form = new FormData();
    files.forEach((file, index) => form.append("files", file, `photo-${index}.jpg`));
    return tripRequest(`${tripId}/photos`, { method: "POST", body: form });
  };

  const updatePhotoCaption = (tripId: number, photoId: number, caption: string) =>
    tripRequest(`${tripId}/photos/${photoId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption })
    });

  const deletePhoto = (tripId: number, photoId: number) =>
    tripRequest(`${tripId}/photos/${photoId}`, { method: "DELETE" });

  return (
    <TripContext.Provider value={{ trips, addTrip, updateTrip, deleteTrip, uploadPhotos, updatePhotoCaption, deletePhoto, reload: fetchVisits, loading }}>
      {children}
    </TripContext.Provider>
  );
};

export const useTrips = () => {
  const context = useContext(TripContext);
  if (!context) throw new Error('useTrips must be used within TripProvider');
  return context;
};
