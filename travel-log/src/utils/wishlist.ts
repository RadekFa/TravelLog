// Stav snů ze seznamu přání podle zaznamenaných cest (stejné pravidlo jako WishlistItem.isFulfilledBy na backendu).
import type { Trip } from '../context/TripContext';
import type { WishlistItem } from '../services/wishlistApi';
import { todayIso } from './tripStatus';

// den příjezdu první cesty do státu s příjezdem v den přidání na seznam nebo později;
// naplánovaná cesta, která ještě nezačala, sen nesplní
export const fulfilledOn = (item: Pick<WishlistItem, 'countryCode' | 'createdAt'>, trips: Pick<Trip, 'country' | 'arrivalDate'>[],
                            today = todayIso()): string | null => {
  const addedOn = item.createdAt.slice(0, 10);
  const dates = trips
    .filter((trip) => trip.country.isoCode === item.countryCode && trip.arrivalDate >= addedOn && trip.arrivalDate <= today)
    .map((trip) => trip.arrivalDate)
    .sort();
  return dates[0] ?? null;
};

// stupně úspěchů za splněné sny (DREAMS_FULFILLED v achievements)
export const DREAM_MILESTONES = [1, 5];

// další milník a kolik snů do něj chybí (null = všechny milníky splněné)
export const nextDreamMilestone = (fulfilled: number): { target: number; remaining: number } | null => {
  const target = DREAM_MILESTONES.find((m) => m > fulfilled);
  return target ? { target, remaining: target - fulfilled } : null;
};
