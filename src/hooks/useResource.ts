import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { errorMessage } from '../services/api';

/** Reload on return to a screen and ignore responses from a previous request. */
export function useResource<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    const request = ++sequence.current;
    if (!enabled) {
      setLoading(false);
      setData(undefined);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const value = await load();
      if (request === sequence.current) setData(value);
    } catch (reason) {
      if (request === sequence.current)
        setError(
          errorMessage(reason, 'This page could not load. Please try again.'),
        );
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [load, enabled]);
  useFocusEffect(
    useCallback(() => {
      reload();
      return () => {
        sequence.current += 1;
      };
    }, [reload]),
  );
  return { data, loading, error, reload };
}

export function useDebouncedValue<T>(value: T, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
