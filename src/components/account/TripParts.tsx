import { useMemo } from "react";
import { encode } from "uqr";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { plural } from "@/i18n/format";
import type { BookingStatus } from "@/lib/booking-status";
import { formatDate, nightsBetween } from "@/lib/dates";
import type { Trip } from "@/lib/trips";

export function TripStatus({ status, labels }: { status: BookingStatus; labels: Dictionary["confirmation"]["statuses"] }) {
  return <span className={`trip-status ${status}`}>{labels[status]}</span>;
}

export function TripDates({ trip, locale, common }: { trip: Trip; locale: Locale; common: Dictionary["common"] }) {
  if (!trip.check_in) return null;
  const year: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
  if (!trip.check_out) return <>{formatDate(trip.check_in, locale, year)}</>;
  const nights = nightsBetween(trip.check_in, trip.check_out);
  return <>{formatDate(trip.check_in, locale, { day: "numeric", month: "short" })} – {formatDate(trip.check_out, locale, year)} · {plural(nights, common.nightsOne, common.nights)}</>;
}

/** A real, scannable QR: it holds the booking code so the property can look the booking up on arrival. */
export function BookingQr({ code }: { code: string }) {
  const { path, size } = useMemo(() => {
    const { data } = encode(code, { ecc: "M", border: 0 });
    const cells = data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : [])));
    return { path: cells.join(""), size: data.length };
  }, [code]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="ticket-qr" role="img" aria-label={code} shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  );
}
