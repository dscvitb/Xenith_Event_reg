"use client";

/**
 * Small data-fetching hook for "call the API, render the result" pages.
 *
 *   const { data, error, loading, refresh } = useApi(() => api.admin.stats(), []);
 *
 * - Re-runs when `deps` change; ignores responses from stale calls.
 * - `refresh()` re-fetches and keeps the old data visible meanwhile.
 * - Pass `enabled: false` to wait (e.g. until auth has loaded).
 */
import { useCallback, useEffect, useRef, useState } from "react";

export interface UseApiResult<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  refresh: () => Promise<T | undefined>;
  setData: (value: T | undefined | ((prev: T | undefined) => T | undefined)) => void;
}

export function useApi<T>(
  fetcher: () => Promise<T>,
  deps: React.DependencyList,
  options: { enabled?: boolean } = {},
): UseApiResult<T> {
  const enabled = options.enabled ?? true;
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const callId = useRef(0);
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const run = useCallback(async (): Promise<T | undefined> => {
    const id = ++callId.current;
    try {
      const result = await fetcherRef.current();
      if (id === callId.current) {
        setData(result);
        setError(null);
      }
      return result;
    } catch (err) {
      if (id === callId.current) setError(err);
      return undefined;
    } finally {
      if (id === callId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, run, ...deps]);

  const refresh = useCallback(() => {
    setLoading(true);
    return run();
  }, [run]);

  return { data, error, loading: enabled ? loading : true, refresh, setData };
}
