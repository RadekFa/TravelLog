// Zeměpisný kvíz: otázky kola vybírá a odpovědi vyhodnocuje server, tady je jen typ otázky a bodování pro zobrazení.

export type QuestionKind = 'flag' | 'capital' | 'country_of_capital';

// možnost: stát (isoCode, název přeloží aplikace) nebo hotový název hlavního města (label)
export interface QuizOption {
  isoCode: string | null;
  label: string | null;
}

// otázka bez správné odpovědi (tu zná jen server):
// - flag: prompt chybí, vlajku vydá server (playApi.quizFlag), možnosti = státy
// - capital: prompt = ISO kód státu, na jehož hlavní město se ptá, možnosti = názvy měst
// - country_of_capital: prompt = název hlavního města, možnosti = státy
export interface QuizQuestion {
  kind: QuestionKind;
  prompt: string | null;
  options: QuizOption[];
}

export const QUESTIONS_PER_ROUND = 10;
export const SECONDS_PER_QUESTION = 15;

// body za odpověď: 100 za správnou, až 50 za rychlost a bonus za sérii správných odpovědí (nejvýš 50)
export const pointsFor = (correct: boolean, secondsLeft: number, streak: number): number => {
  if (!correct) return 0;
  const speed = Math.round(50 * Math.max(0, Math.min(secondsLeft, SECONDS_PER_QUESTION)) / SECONDS_PER_QUESTION);
  const combo = Math.min(50, Math.max(0, streak - 1) * 10);
  return 100 + speed + combo;
};
