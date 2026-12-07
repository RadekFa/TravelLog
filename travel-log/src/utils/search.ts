// hledání bez ohledu na diakritiku a velikost písmen ("cesko" najde "Česko")
export const normalizeSearch = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// obsahuje některý z textů hledaný výraz? (prázdný výraz odpovídá všemu)
export const matchesSearch = (query: string, texts: (string | null | undefined)[]) => {
  const needle = normalizeSearch(query.trim());
  return needle === '' || texts.some((text) => text && normalizeSearch(text).includes(needle));
};
