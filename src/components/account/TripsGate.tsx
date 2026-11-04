"use client";

import { type ReactNode, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { AuthModal } from "@/components/site/Header";
import { LlamaLoader, LlamaMark } from "@/components/site/TripyaLogo";
import type { Trip } from "@/lib/trips";
import { useMyTrips } from "./useMyTrips";

type Props = { t: Dictionary["trips"]; auth: Dictionary["auth"]; children: (trips: Trip[]) => ReactNode };

/** Everything before the trips: loading, signing in and a failed request. */
export function TripsGate({ t, auth, children }: Props) {
  const { state, reload } = useMyTrips();
  const [authOpen, setAuthOpen] = useState(false);

  if (state.kind === "loading") return <LlamaLoader size="lg" label={t.loading} />;
  if (state.kind === "ready") return <>{children(state.trips)}</>;
  if (state.kind === "error") {
    return (
      <div className="trips-message" role="alert">
        <LlamaMark className="trips-llama" />
        <p>{t.error}</p>
        <button type="button" className="dark-button" onClick={() => void reload()}>{t.retry}</button>
      </div>
    );
  }
  return (
    <div className="trips-message">
      <LlamaMark className="trips-llama" />
      <h1>{t.loginTitle}</h1>
      <p>{t.loginText}</p>
      <button type="button" className="dark-button" onClick={() => setAuthOpen(true)}>{t.login} <ArrowRight size={17} aria-hidden="true" /></button>
      {authOpen && <AuthModal auth={auth} onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
