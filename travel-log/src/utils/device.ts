// Popis zařízení pro historii přihlášení v administraci.

// stručný popis zařízení z hlavičky User-Agent (prohlížeč a systém)
export const describeDevice = (userAgent: string | null): string => {
  if (!userAgent) return '–';
  const browser = /Edg\//.test(userAgent) ? 'Edge' : /OPR\//.test(userAgent) ? 'Opera' : /Firefox\//.test(userAgent) ? 'Firefox'
    : /Chrome\//.test(userAgent) ? 'Chrome' : /Safari\//.test(userAgent) ? 'Safari' : /node|curl|okhttp|java/i.test(userAgent) ? 'API' : '';
  const system = /Windows/.test(userAgent) ? 'Windows' : /Android/.test(userAgent) ? 'Android' : /iPhone|iPad|iOS/.test(userAgent) ? 'iOS'
    : /Mac OS X|Macintosh/.test(userAgent) ? 'macOS' : /Linux/.test(userAgent) ? 'Linux' : '';
  return [browser, system].filter(Boolean).join(' · ') || userAgent.slice(0, 40);
};
