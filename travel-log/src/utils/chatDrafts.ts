/*
rozepsaný text zprávy pro každou konverzaci – zůstane po přepnutí konverzace i po obnovení stránky
- ukládá se jen v prohlížeči (na server nepatří), klíč obsahuje i uživatele, takže se koncepty
  různých účtů na jednom počítači nepletou
*/
const key = (userId: number, conversationId: number) => `chat-draft:${userId}:${conversationId}`;

export const loadDraft = (userId: number, conversationId: number): string => {
  try {
    return localStorage.getItem(key(userId, conversationId)) ?? '';
  } catch {
    return '';
  }
};

export const saveDraft = (userId: number, conversationId: number, text: string) => {
  try {
    if (text.trim()) localStorage.setItem(key(userId, conversationId), text);
    else localStorage.removeItem(key(userId, conversationId));
  } catch {
    // plné nebo zakázané úložiště – koncept je jen pohodlí navíc
  }
};
