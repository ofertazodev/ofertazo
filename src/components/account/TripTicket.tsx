"use client";

import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { href, plural } from "@/i18n/format";
import { TripyaLogo } from "@/components/site/TripyaLogo";
import type { BookingStatus } from "@/lib/booking-status";
import { formatMoney, money } from "@/lib/money";
import { tripPlace, type Trip } from "@/lib/trips";
import { TripsGate } from "./TripsGate";
import { BookingQr, TripDates, TripStatus } from "./TripParts";

type Props = { code: string; locale: Locale; dict: Dictionary };

const NOTE: Record<BookingStatus, "noteReady" | "noteWaiting" | "noteDone" | "noteVoid"> = {
  confirmed: "noteReady",
  pending: "noteWaiting",
  awaiting_payment: "noteWaiting",
  paid: "noteWaiting",
  completed: "noteDone",
  cancelled: "noteVoid",
  refunded: "noteVoid",
  expired: "noteVoid",
  disputed: "noteVoid"
};

/** The ticket of one booking. "Descargar PDF" opens the browser's Save as PDF, which only prints the ticket. */
export function TripTicket({ code, locale, dict }: Props) {
  const t = dict.trips;
  const back = <Link className="trip-back" href={href(locale, "/cuenta/viajes")}><ArrowLeft size={16} aria-hidden="true" /> {t.back}</Link>;

  return (
    <section className="shell page-section trips">
      <TripsGate t={t} auth={dict.auth}>
        {(trips) => {
          const trip = trips.find((item) => item.code === code);
          if (!trip) {
            return (
              <div className="trips-message">
                <h1>{t.notFoundTitle}</h1>
                <p>{t.notFoundText}</p>
                {back}
              </div>
            );
          }
          return <Ticket trip={trip} locale={locale} dict={dict} back={back} />;
        }}
      </TripsGate>
    </section>
  );
}

function Ticket({ trip, locale, dict, back }: { trip: Trip; locale: Locale; dict: Dictionary; back: React.ReactNode }) {
  const t = dict.trips;
  const place = tripPlace(trip, locale);
  return (
    <div className="trip-ticket">
      {back}
      <figure className="ticket" aria-label={`${t.ticketLabel} ${trip.code}`}>
        <div className="ticket-main">
          <div className="ticket-head">
            <TripyaLogo className="ticket-logo" />
            <TripStatus status={trip.status} labels={dict.confirmation.statuses} />
          </div>
          <p className="ticket-label">{t.ticketLabel}</p>
          <p className="ticket-title">{trip.title}</p>
          {place && <p className="ticket-place">{place}</p>}
          <dl className="ticket-rows">
            {trip.check_in && <div><dt>{t.dates}</dt><dd><TripDates trip={trip} locale={locale} common={dict.common} /></dd></div>}
            {trip.room && <div><dt>{t.room}</dt><dd>{trip.room}</dd></div>}
            {trip.guests !== null && <div><dt>{t.people}</dt><dd>{plural(trip.guests, dict.common.guestsOne, dict.common.guests)}</dd></div>}
            <div><dt>{t.total}</dt><dd className="ticket-total">{formatMoney(money(trip.total_minor, trip.currency_code), locale)}</dd></div>
          </dl>
        </div>
        <div className="ticket-stub">
          <BookingQr code={trip.code} />
          <p className="ticket-code">{trip.code}</p>
        </div>
      </figure>
      <p className="trip-ticket-note">{t[NOTE[trip.status]]}</p>
      <button type="button" className="dark-button trip-download" onClick={() => window.print()}><Download size={16} aria-hidden="true" /> {t.download}</button>
    </div>
  );
}
