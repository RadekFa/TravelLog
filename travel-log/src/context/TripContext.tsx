import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { API_URL } from '../config/api';

interface Trip {
  id: number;
  country: {
    isoCode: string;
    continent: string;
  };
  arrivalDate: string;
  departureDate: string;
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
  // vrací achievementy nově odemčené touto změnou
  addTrip: (countryCode: string, start: string, end: string) => Promise<UnlockedAchievement[]>;
  updateTrip: (tripId: number, countryCode: string, start: string, end: string) => Promise<UnlockedAchievement[]>;
  deleteTrip: (tripId: number) => Promise<void>;
  loading: boolean;
}

const TripContext = createContext<TripContextType | undefined>(undefined);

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

  const addTrip = async (countryCode: string, start: string, end: string) => {
    try {
      const response = await fetch(`${API_URL}/api/visits/add`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          countryCode: countryCode,
          arrivalDate: start,
          departureDate: end
        })
      });

      if (response.ok) {
        // Zpracujeme JSON s objektem visit a polem newlyUnlocked
        const data = await response.json();
        await fetchVisits();
        return data.newlyUnlocked || []; // Vrátíme achievementy do modalu
      }
    } catch (error) {
      console.error("Failed to save trip:", error);
    }
    return [];
  };

  const updateTrip = async (tripId: number, countryCode: string, start: string, end: string) => {
    try {
      const response = await fetch(`${API_URL}/api/visits/${tripId}`, {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          countryCode: countryCode,
          arrivalDate: start,
          departureDate: end
        })
      });

      if (response.ok) {
        const data = await response.json();
        await fetchVisits();
        return data.newlyUnlocked || []; // Vrátíme achievementy do modalu
      } else {
        console.error("Failed to update trip on server");
      }
    } catch (error) {
      console.error("Error during updateTrip:", error);
    }
    return [];
  };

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

  return (
    <TripContext.Provider value={{ trips, addTrip, updateTrip, deleteTrip, loading }}>
      {children}
    </TripContext.Provider>
  );
};

export const useTrips = () => {
  const context = useContext(TripContext);
  if (!context) throw new Error('useTrips must be used within TripProvider');
  return context;
};