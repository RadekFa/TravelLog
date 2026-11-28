// Srovnání navštívených států dvou cestovatelů a tipy na společnou cestu.
import { countryCentroids } from '../data/countryCentroids';
import { distanceKm } from './geo';

export interface Comparison {
  both: string[];
  onlyMine: string[];
  onlyTheirs: string[];
  similarity: number;   // podíl společných států ze všech navštívených oběma (Jaccardův index v %)
}

const byName = (name: (iso: string) => string) => (a: string, b: string) => name(a).localeCompare(name(b));

export const compareCountries = (mine: Set<string>, theirs: Set<string>, name: (iso: string) => string = (iso) => iso): Comparison => {
  const sort = byName(name);
  const both = [...mine].filter((c) => theirs.has(c)).sort(sort);
  const onlyMine = [...mine].filter((c) => !theirs.has(c)).sort(sort);
  const onlyTheirs = [...theirs].filter((c) => !mine.has(c)).sort(sort);
  const union = both.length + onlyMine.length + onlyTheirs.length;
  return { both, onlyMine, onlyTheirs, similarity: union ? Math.round((both.length / union) * 100) : 0 };
};

// tipy na společnou cestu: státy, kde nebyl ani jeden, seřazené podle vzdálenosti od míst, která znáte
export const togetherSuggestions = (mine: Set<string>, theirs: Set<string>, allCountries: string[], limit = 6): { isoCode: string; km: number }[] => {
  const known = [...new Set([...mine, ...theirs])].filter((c) => countryCentroids[c]);
  if (known.length === 0) return [];
  return allCountries
    .filter((c) => !mine.has(c) && !theirs.has(c) && countryCentroids[c])
    .map((isoCode) => ({
      isoCode,
      km: Math.round(Math.min(...known.map((k) => distanceKm(countryCentroids[isoCode], countryCentroids[k])))),
    }))
    .sort((a, b) => a.km - b.km || a.isoCode.localeCompare(b.isoCode))
    .slice(0, limit);
};
