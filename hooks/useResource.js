import { useCallback, useEffect, useRef, useState } from 'react';

export function useResource(load, key, initial = []) {
  const loader = useRef(load);
  loader.current = load;
  const revision = useRef(0);
  const [data, setData] = useState(initial);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    setLoading(true);
    setError(null);
    try {
      const value = await loader.current();
      if (request === revision.current) setData(value);
    } catch (failure) {
      if (request === revision.current) setError(failure);
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    setData(initial);
    refresh();
    return () => { revision.current += 1; };
  }, [key, refresh]); // The key identifies the resource and all scope parameters.
  return { data, error, loading, refresh };
}
