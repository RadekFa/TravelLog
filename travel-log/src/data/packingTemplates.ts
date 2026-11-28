// Šablona balicího seznamu: položky (texty v locales pod packing_items.<kód>) a pravidla, kdy je navrhnout.
import { BriefcaseMedical, Cable, FileText, Package, Shirt, SprayCan, type LucideIcon } from 'lucide-react';
import type { TransportMode } from '../context/TripContext';

export const PACKING_CATEGORIES = ['DOCUMENTS', 'CLOTHES', 'TOILETRIES', 'ELECTRONICS', 'HEALTH', 'OTHER'] as const;
export type PackingCategory = typeof PACKING_CATEGORIES[number];

export const packingIcons: Record<PackingCategory, LucideIcon> = {
  DOCUMENTS: FileText,
  CLOTHES: Shirt,
  TOILETRIES: SprayCan,
  ELECTRONICS: Cable,
  HEALTH: BriefcaseMedical,
  OTHER: Package,
};

// proč se položka navrhuje (text v locales pod packing.reason_<kód>)
export type PackingReason = 'essential' | 'abroad' | 'long' | 'warm' | 'cold' | 'rain' | 'plane' | 'car' | 'bike' | 'transit';

export interface PackingTemplateItem {
  code: string;
  category: PackingCategory;
  perDay?: boolean;   // počet kusů podle délky cesty (nejvýš 7)
}

const item = (code: string, category: PackingCategory, perDay = false): PackingTemplateItem => ({ code, category, perDay });

// položky podle důvodu; první výskyt položky určuje důvod, pod kterým se ukáže
const RULES: Record<PackingReason, PackingTemplateItem[]> = {
  essential: [
    item('id_card', 'DOCUMENTS'), item('tickets', 'DOCUMENTS'), item('insurance', 'DOCUMENTS'), item('cash_card', 'DOCUMENTS'),
    item('underwear', 'CLOTHES', true), item('socks', 'CLOTHES', true), item('tshirts', 'CLOTHES', true), item('sleepwear', 'CLOTHES'),
    item('comfy_shoes', 'CLOTHES'), item('toothbrush', 'TOILETRIES'), item('toiletry_bag', 'TOILETRIES'), item('deodorant', 'TOILETRIES'),
    item('phone_charger', 'ELECTRONICS'), item('medicines', 'HEALTH'), item('daypack', 'OTHER'),
  ],
  abroad: [item('passport', 'DOCUMENTS'), item('adapter', 'ELECTRONICS')],
  long: [item('trousers', 'CLOTHES'), item('sweater', 'CLOTHES'), item('power_bank', 'ELECTRONICS'), item('first_aid', 'HEALTH')],
  warm: [item('swimsuit', 'CLOTHES'), item('sunscreen', 'TOILETRIES'), item('sunglasses', 'OTHER'), item('water_bottle', 'OTHER'), item('insect_repellent', 'HEALTH')],
  cold: [item('warm_jacket', 'CLOTHES'), item('gloves_hat', 'CLOTHES'), item('thermal_layer', 'CLOTHES')],
  rain: [item('rain_jacket', 'CLOTHES'), item('umbrella', 'OTHER')],
  plane: [item('liquids_bag', 'TOILETRIES'), item('headphones', 'ELECTRONICS'), item('travel_pillow', 'OTHER')],
  car: [item('driving_license', 'DOCUMENTS'), item('snacks', 'OTHER')],
  bike: [item('helmet', 'OTHER'), item('water_bottle', 'OTHER'), item('repair_kit', 'OTHER')],
  transit: [item('headphones', 'ELECTRONICS'), item('snacks', 'OTHER')],
};

export interface PackingContext {
  days: number;
  transport: TransportMode | null;
  abroad: boolean;            // jiný kontinent než domov (nebo domov neznáme)
  warm: boolean;
  cold: boolean;
  rain: boolean;
}

export interface PackingSuggestion extends PackingTemplateItem {
  reason: PackingReason;
}

// návrh položek podle cesty; bez duplicit (položka se ukáže u prvního důvodu)
export const suggestPacking = (ctx: PackingContext): PackingSuggestion[] => {
  const reasons: PackingReason[] = ['essential'];
  if (ctx.abroad) reasons.push('abroad');
  if (ctx.days >= 4) reasons.push('long');
  if (ctx.warm) reasons.push('warm');
  if (ctx.cold) reasons.push('cold');
  if (ctx.rain) reasons.push('rain');
  if (ctx.transport === 'PLANE') reasons.push('plane');
  if (ctx.transport === 'CAR') reasons.push('car');
  if (ctx.transport === 'BIKE') reasons.push('bike');
  if (ctx.transport === 'TRAIN' || ctx.transport === 'BUS' || ctx.transport === 'SHIP') reasons.push('transit');

  const seen = new Set<string>();
  const result: PackingSuggestion[] = [];
  for (const reason of reasons) {
    for (const template of RULES[reason]) {
      // na delší cestu do ciziny stačí pas, občanka se nenavrhuje
      if (template.code === 'id_card' && ctx.abroad) continue;
      if (seen.has(template.code)) continue;
      seen.add(template.code);
      result.push({ ...template, reason });
    }
  }
  return result;
};

const PER_DAY_CODES = new Set(Object.values(RULES).flat().filter((i) => i.perDay).map((i) => i.code));

// počet kusů u položek „na každý den“ (nejvýš 7, pak se pere)
export const packingQuantity = (code: string | null, days: number): number | null =>
  code && PER_DAY_CODES.has(code) ? Math.min(Math.max(days, 1), 7) : null;

// odhad počasí podle ročního období a zeměpisné šířky, když předpověď ještě není k dispozici
export const seasonalWeather = (month: number, latitude: number): { warm: boolean; cold: boolean } => {
  const abs = Math.abs(latitude);
  const northSummer = month >= 5 && month <= 7;   // červen–srpen (měsíce od 0)
  const northWinter = month === 11 || month <= 1;  // prosinec–únor
  const summer = latitude >= 0 ? northSummer : northWinter;
  const winter = latitude >= 0 ? northWinter : northSummer;
  return {
    warm: abs < 23.5 || (summer && abs < 50),
    cold: abs > 60 || (winter && abs > 33),
  };
};
