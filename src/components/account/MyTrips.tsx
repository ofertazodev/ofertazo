"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, LogOut, MapPin, Ticket } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { href } from "@/i18n/format";
import { formatMoney, money } from "@/lib/money";
import { supabase } from "@/lib/supabase-browser";
import { isUpcoming, tripPlace, type Trip } from "@/lib/trips";
import { TripsGate } from "./TripsGate";
import { TripDates, TripStatus } from "./TripParts";

type Props = { locale: Locale; dict: Dictionary };

/** "Mis viajes": the traveler's upcoming bookings and past stays. */
export function MyTrips({ locale, dict }: Props) {
  return (
    <section className="shell page-section trips">
      <TripsGate t={dict.trips} auth={dict.auth}>
        {(trips) => <TripsList trips={trips} locale={locale} dict={dict} />}
      </TripsGate>
    </section>
  );
}

function TripsList({ trips, locale, dict }: Props & { trips: Trip[] }) {
  const t = dict.trips;
  const upcoming = trips.filter(isUpcoming);
  const history = trips.filter((trip) => !isUpcoming(trip));
  const [tab, setTab] = useState<"upcoming" | "history">(upcoming.length > 0 || history.length === 0 ? "upcoming" : "history");
  const shown = tab === "upcoming" ? upcoming : history;

  return (
    <>
      <header className="trips-head">
        <div>
          <h1>{t.title}</h1>
          <p>{t.lead}</p>
        </div>
        <button type="button" className="trips-signout" onClick={() => void supabase?.auth.signOut()}><LogOut size={16} aria-hidden="true" /> {dict.nav.logout}</button>
      </header>
      <div className="trips-tabs">
        <button type="button" aria-pressed={tab === "upcoming"} onClick={() => setTab("upcoming")}>{t.upcoming} <span>{upcoming.length}</span></button>
        <button type="button" aria-pressed={tab === "history"} onClick={() => setTab("history")}>{t.history} <span>{history.length}</span></button>
      </div>
      {shown.length === 0 ? (
        <div className="trips-empty">
          <p>{tab === "upcoming" ? t.emptyUpcoming : t.emptyHistory}</p>
          <Link className="dark-button" href={href(locale, "/ofertas")}>{t.explore} <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      ) : (
        <ul className="trips-list">
          {shown.map((trip) => (
            <li key={trip.code} className="trip-card">
              <div className="trip-card-image">
                {trip.image_url ? <Image src={trip.image_url} alt={trip.image_alt ?? ""} fill sizes="(max-width: 700px) 100vw, 240px" /> : <div className="image-placeholder" />}
              </div>
              <div className="trip-card-body">
                <TripStatus status={trip.status} labels={dict.confirmation.statuses} />
                <h2>{trip.title}</h2>
                {tripPlace(trip, locale) && <p><MapPin size={15} aria-hidden="true" /> {tripPlace(trip, locale)}</p>}
                <p><CalendarDays size={15} aria-hidden="true" /> <TripDates trip={trip} locale={locale} common={dict.common} /></p>
              </div>
              <div className="trip-card-side">
                <small>{trip.code}</small>
                <strong>{formatMoney(money(trip.total_minor, trip.currency_code), locale)}</strong>
                <Link className="dark-button" href={href(locale, `/cuenta/viajes/${trip.code}`)}><Ticket size={16} aria-hidden="true" /> {t.viewTicket}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
