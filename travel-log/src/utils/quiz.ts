// Zeměpisný kvíz: otázky kola vybírá a odpovědi vyhodnocuje server, tady je jen typ otázky a bodování pro zobrazení.

export type QuestionKind = 'flag' | 'capital' | 'country_of_capital';

export interface QuizQuestion {
  kind: QuestionKind;
  isoCode: string;       // stát, na který se otázka ptá (správná odpověď)
  options: string[];     // ISO kódy čtyř možností v náhodném pořadí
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
