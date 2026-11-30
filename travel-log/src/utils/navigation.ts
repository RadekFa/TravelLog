// Má smysl tlačítko „zpět“ v historii prohlížeče? React Router si v history.state ukládá pořadí záznamu (idx);
// 0 znamená, že uživatel do aplikace přišel přímo touto stránkou a krok zpět by ji opustil.
export const canGoBack = (): boolean => ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
