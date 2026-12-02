import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { API_URL } from '../config/api';
import type { Mood } from '../data/moods';
import type { ExpenseCategory } from '../data/expenseCategories';
import type { PackingCategory } from '../data/packingTemplates';

// fotka cesty; url je podepsaný odkaz s omezenou platností (relativní k API_URL)
export interface TripPhoto {
  id: number;
  url: string;
  caption: string | null;
  createdAt: string;
  // zápisek deníku, ke kterému fotka patří (null = jen v galerii cesty)
  entryId: number | null;
  // galerie cesty obsahuje fotky i videa
  video?: boolean;
}

export type { Mood };

// zápisek v deníku cesty; místo (obvykle město) má souřadnice pro mapu cesty
export interface TripEntry {
  id: number;
  entryDate: string;
  title: string | null;
  text: string | null;
  mood: Mood | null;
  placeName: string | null;
  latitude: number | null;
  longitude: number | null;
}

// výdaj na cestě v měně, ve které uživatel platil
export interface TripExpense {
  id: number;
  category: ExpenseCategory;
  amount: number;
  currency: string;
  note: string | null;
  createdAt: string;
}

// položka balicího seznamu: z šablony (code) nebo vlastní (label)
export interface PackingItem {
  id: number;
  category: PackingCategory;
  code: string | null;
  label: string | null;
  packed: boolean;
}

export type PackingInput = { category: PackingCategory; code?: string; label?: string };

export interface ExpenseInput {
  category: ExpenseCategory;
  amount: number;
  currency: string;
  note: string;
}

// data zápisku z formuláře deníku
export interface EntryInput {
  entryDate: string;
  title: string;
  text: string;
  mood: Mood | null;
  placeName: string | null;
  latitude: number | null;
  longitude: number | null;
  photoIds: number[];
}

// způsob dopravy na cestu (kódy stejné jako TransportMode na backendu)
export const TRANSPORT_MODES = ['PLANE', 'CAR', 'TRAIN', 'BUS', 'SHIP', 'BIKE'] as const;
export type TransportMode = typeof TRANSPORT_MODES[number];

// spolucestující: přítel, kterého autor u cesty označil
export interface TripCompanion {
  id: number;
  username: string;
}

export interface Trip {
  id: number;
  country: {
    isoCode: string;
    continent: string;
    areaKm2?: number;
    currencyCode?: string;
  };
  arrivalDate: string;
  departureDate: string;
  note: string | null;
  transportMode: TransportMode | null;
  photos: TripPhoto[];
  entries: TripEntry[];
  // trasa, ze které cesta vznikla převodem zastávek
  routeId?: number | null;
  routeName?: string | null;
  // rozpočet a výdaje (jen u vlastních cest)
  budgetAmount?: number | null;
  budgetCurrency?: string | null;
  expenses?: TripExpense[];
  packing?: PackingItem[];
  companions?: TripCompanion[];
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
  // deník cesty: uložení vrací úspěchy nově odemčené touto změnou
  addEntry: (tripId: number, input: EntryInput) => Promise<UnlockedAchievement[]>;
  updateEntry: (tripId: number, entryId: number, input: EntryInput) => Promise<UnlockedAchievement[]>;
  deleteEntry: (tripId: number, entryId: number) => Promise<void>;
  // rozpočet: plánovaná částka (null zruší rozpočet) a výdaje
  setBudget: (tripId: number, amount: number | null, currency: string | null) => Promise<void>;
  addExpense: (tripId: number, input: ExpenseInput) => Promise<UnlockedAchievement[]>;
  deleteExpense: (tripId: number, expenseId: number) => Promise<void>;
  // balicí seznam: přidání (i celý návrh), odškrtnutí (vrací nově získané úspěchy), smazání
  addPackingItems: (tripId: number, items: PackingInput[]) => Promise<void>;
  setPacked: (tripId: number, itemId: number, packed: boolean) => Promise<UnlockedAchievement[]>;
  deletePackingItem: (tripId: number, itemId: number) => Promise<void>;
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

  // odpovědí je celá cesta (u zápisků deníku obalená spolu s nově získanými úspěchy)
  const tripRequest = async (path: string, init: RequestInit): Promise<UnlockedAchievement[]> => {
    const response = await fetch(`${API_URL}/api/visits/${path}`, {
      ...init,
      headers: { "Authorization": `Bearer ${token}`, ...init.headers }
    });
    if (!response.ok) {
      throw new Error(await errorMessage(response));
    }
    const data = await response.json();
    if (data.visit) {
      replaceTrip(data.visit);
      return data.newlyUnlocked || [];
    }
    replaceTrip(data);
    return [];
  };

  const uploadPhotos = async (tripId: number, files: Blob[]) => {
    const form = new FormData();
    // video si ponechá původní název, zmenšená fotka je vždy JPEG (formát stejně určuje server podle obsahu)
    files.forEach((file, index) => form.append("files", file, file instanceof File ? file.name : `photo-${index}.jpg`));
    await tripRequest(`${tripId}/photos`, { method: "POST", body: form });
  };

  const updatePhotoCaption = async (tripId: number, photoId: number, caption: string) => {
    await tripRequest(`${tripId}/photos/${photoId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption })
    });
  };

  const deletePhoto = async (tripId: number, photoId: number) => {
    await tripRequest(`${tripId}/photos/${photoId}`, { method: "DELETE" });
  };

  const jsonBody = (method: 'POST' | 'PUT', body: unknown): RequestInit =>
    ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const addEntry = (tripId: number, input: EntryInput) => tripRequest(`${tripId}/entries`, jsonBody('POST', input));

  const updateEntry = (tripId: number, entryId: number, input: EntryInput) =>
    tripRequest(`${tripId}/entries/${entryId}`, jsonBody('PUT', input));

  const deleteEntry = async (tripId: number, entryId: number) => {
    await tripRequest(`${tripId}/entries/${entryId}`, { method: "DELETE" });
  };

  const setBudget = async (tripId: number, amount: number | null, currency: string | null) => {
    await tripRequest(`${tripId}/budget`, jsonBody('PUT', { amount, currency }));
  };

  const addExpense = (tripId: number, input: ExpenseInput) => tripRequest(`${tripId}/expenses`, jsonBody('POST', input));

  const deleteExpense = async (tripId: number, expenseId: number) => {
    await tripRequest(`${tripId}/expenses/${expenseId}`, { method: "DELETE" });
  };

  const addPackingItems = async (tripId: number, items: PackingInput[]) => {
    await tripRequest(`${tripId}/packing`, jsonBody('POST', { items }));
  };

  const setPacked = (tripId: number, itemId: number, packed: boolean) =>
    tripRequest(`${tripId}/packing/${itemId}`, jsonBody('PUT', { packed }));

  const deletePackingItem = async (tripId: number, itemId: number) => {
    await tripRequest(`${tripId}/packing/${itemId}`, { method: "DELETE" });
  };

  return (
    <TripContext.Provider value={{ trips, addTrip, updateTrip, deleteTrip, uploadPhotos, updatePhotoCaption, deletePhoto, addEntry, updateEntry, deleteEntry, setBudget, addExpense, deleteExpense, addPackingItems, setPacked, deletePackingItem, reload: fetchVisits, loading }}>
      {children}
    </TripContext.Provider>
  );
};

export const useTrips = () => {
  const context = useContext(TripContext);
  if (!context) throw new Error('useTrips must be used within TripProvider');
  return context;
};
