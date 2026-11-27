import { Bike, Bus, Car, Plane, Ship, TrainFront, type LucideIcon } from 'lucide-react';
import type { TransportMode } from '../context/TripContext';

// ikona ke každému způsobu dopravy (text dohledá překlad transport.<KÓD>)
export const transportIcons: Record<TransportMode, LucideIcon> = {
  PLANE: Plane,
  CAR: Car,
  TRAIN: TrainFront,
  BUS: Bus,
  SHIP: Ship,
  BIKE: Bike,
};
