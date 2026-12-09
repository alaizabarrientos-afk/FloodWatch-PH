import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

// Loads data when the screen is focused and refreshes it every few seconds ("live" updates).
export function useLive(load, ms) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    refresh();
    const id = setInterval(refresh, ms || 5000);
    return () => clearInterval(id);
  }, [refresh, ms]));

  return { data, error, loading, refresh };
}
