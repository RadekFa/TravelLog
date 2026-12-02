// Označení (@jméno) v komentářích: rozdělení textu na odkazy a rozpoznání rozepsaného označení v poli.

// stejný tvar jako na serveru: jméno z písmen, číslic, teček, pomlček a podtržítek, nesmí navazovat na jiné jméno (e-mail)
const MENTION = /(^|[^A-Za-z0-9._-])@([A-Za-z0-9._-]+)/g;

export interface TextPart {
  text: string;
  userId?: number;
}

// text rozdělený na obyčejné části a označení; odkaz dostane jen jméno, které server opravdu označil
// (tečka nebo pomlčka na konci věty se k jménu nepočítá)
export const splitMentions = (text: string, mentions: { id: number; username: string }[]): TextPart[] => {
  if (mentions.length === 0) return [{ text }];
  const byName = new Map(mentions.map((m) => [m.username.toLowerCase(), m.id]));
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(MENTION)) {
    const start = match.index! + match[1].length;
    let name = match[2];
    let id = byName.get(name.toLowerCase());
    if (id === undefined) {
      name = name.replace(/[.-]+$/, '');
      id = byName.get(name.toLowerCase());
    }
    if (id === undefined) continue;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: `@${name}`, userId: id });
    last = start + 1 + name.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
};

// rozepsané označení před kurzorem („… @em|“): začátek „@“ a dosud napsaná část jména, jinak null
export const activeMention = (value: string, caret: number): { start: number; query: string } | null => {
  // hledá se i podle celého jména, proto může rozepsaná část obsahovat diakritiku (dokud nepřijde mezera)
  const match = /(^|\s)@([^\s@]*)$/.exec(value.slice(0, caret));
  if (!match) return null;
  return { start: caret - match[2].length - 1, query: match[2] };
};

// vloží vybrané jméno místo rozepsaného označení; vrátí nový text a pozici kurzoru za ním
export const insertMention = (value: string, caret: number, start: number, username: string): { value: string; caret: number } => {
  const before = value.slice(0, start);
  const after = value.slice(caret).replace(/^[^\s@]*/, '');
  const inserted = `@${username} `;
  return { value: before + inserted + after.replace(/^ /, ''), caret: before.length + inserted.length };
};
