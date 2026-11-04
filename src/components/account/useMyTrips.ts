"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase-browser";
import { fetchMyTrips, type Trip } from "@/lib/trips";

export type TripsState = { kind: "loading" } | { kind: "guest" } | { kind: "error" } | { kind: "ready"; trips: Trip[] };

/** The signed-in traveler's bookings. Reloads only when the account changes, not on every token refresh. */
export function useMyTrips() {
  const [state, setState] = useState<TripsState>({ kind: "loading" });
  const userId = useRef<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const trips = await fetchMyTrips();
    setState(trips ? { kind: "ready", trips } : { kind: "error" });
  }, []);

  useEffect(() => {
    if (!supabase) { setState({ kind: "guest" }); return; }
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextId = session?.user.id ?? null;
      if (!nextId) { userId.current = null; setState({ kind: "guest" }); return; }
      if (nextId === userId.current) return;
      userId.current = nextId;
      // Outside the callback: Supabase holds its auth lock while it runs.
      window.setTimeout(() => void load(), 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [load]);

  return { state, reload: load };
}
