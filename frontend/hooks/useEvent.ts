"use client";

/** The current event (public). */
import { useEffect } from "react";
import { api } from "@/lib/api";
import { useApi } from "./useApi";
import type { Event } from "@/types";

const EVENT_CHANGED = "xenith:event-changed";

/** Tell every mounted useEvent() (navbar, home, admin) to re-fetch, e.g. after an admin edit. */
export function notifyEventChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT_CHANGED));
}

export function useEvent() {
  const { data, error, loading, refresh, setData } = useApi<Event>(() => api.events.current(), []);

  useEffect(() => {
    const onChange = () => void refresh();
    window.addEventListener(EVENT_CHANGED, onChange);
    return () => window.removeEventListener(EVENT_CHANGED, onChange);
  }, [refresh]);

  return { event: data, error, loading, refresh, setEvent: setData };
}
