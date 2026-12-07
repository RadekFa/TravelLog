import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { loadCountries, type Country } from '../services/countriesApi';

/*
číselník států pro stránku
- countries = null, dokud se nenačte; failed = načtení selhalo (stránka ukáže chybu s „Zkusit znovu“)
*/
export const useCountries = () => {
  const { token } = useAuth();
  const [countries, setCountries] = useState<Country[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    loadCountries(token)
      .then((data) => { if (!ignore) setCountries(data); })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return { countries, failed, retry };
};
