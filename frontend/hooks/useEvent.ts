"use client";

/** The current event (public). */
import { api } from "@/lib/api";
import { useApi } from "./useApi";
import type { Event } from "@/types";

export function useEvent() {
  const { data, error, loading, refresh, setData } = useApi<Event>(() => api.events.current(), []);
  return { event: data, error, loading, refresh, setEvent: setData };
}
