// Zeměpisný kvíz: skládání otázek z číselníku států a bodování.
import type { QuizMode } from '../services/playApi';

export type QuestionKind = 'flag' | 'capital' | 'country_of_capital';

export interface QuizQuestion {
  kind: QuestionKind;
  isoCode: string;       // stát, na který se otázka ptá (správná odpověď)
  options: string[];     // ISO kódy čtyř možností v náhodném pořadí
}

export interface QuizCountry {
  isoCode: string;
  continent: string;
}

export const QUESTIONS_PER_ROUND = 10;
export const SECONDS_PER_QUESTION = 15;
const OPTIONS = 4;

type Random = () => number;

const shuffle = <T>(items: T[], random: Random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const kindFor = (mode: QuizMode, random: Random): QuestionKind => {
  if (mode === 'FLAGS') return 'flag';
  if (mode === 'CAPITALS') return random() < 0.5 ? 'capital' : 'country_of_capital';
  const kinds: QuestionKind[] = ['flag', 'capital', 'country_of_capital'];
  return kinds[Math.floor(random() * kinds.length)];
};

// kolo kvízu: různé státy, chybné možnosti přednostně ze stejného kontinentu (aby otázka nebyla příliš snadná)
export const buildQuestions = (countries: QuizCountry[], mode: QuizMode, count = QUESTIONS_PER_ROUND, random: Random = Math.random): QuizQuestion[] => {
  const pool = shuffle(countries, random).slice(0, count);
  return pool.map((answer) => {
    const sameContinent = shuffle(countries.filter((c) => c.continent === answer.continent && c.isoCode !== answer.isoCode), random);
    const others = shuffle(countries.filter((c) => c.continent !== answer.continent), random);
    const wrong = [...sameContinent, ...others].slice(0, OPTIONS - 1).map((c) => c.isoCode);
    return { kind: kindFor(mode, random), isoCode: answer.isoCode, options: shuffle([answer.isoCode, ...wrong], random) };
  });
};

// body za odpověď: 100 za správnou, až 50 za rychlost a bonus za sérii správných odpovědí (nejvýš 50)
export const pointsFor = (correct: boolean, secondsLeft: number, streak: number): number => {
  if (!correct) return 0;
  const speed = Math.round(50 * Math.max(0, Math.min(secondsLeft, SECONDS_PER_QUESTION)) / SECONDS_PER_QUESTION);
  const combo = Math.min(50, Math.max(0, streak - 1) * 10);
  return 100 + speed + combo;
};
