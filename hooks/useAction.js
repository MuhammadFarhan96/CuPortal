import { useRef, useState } from 'react';
import { errorText } from '../services/authentication';

export function useAction() {
  const latch = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(operation, after) {
    if (latch.current) return;
    latch.current = true;
    setError('');
    setBusy(true);
    try {
      const result = await operation();
      if (after) await after(result);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
      latch.current = false;
    }
  }
  return { busy, error, run, clear: () => setError('') };
}
