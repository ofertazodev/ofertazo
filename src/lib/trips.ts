import type { Locale } from "@/i18n/config";
import type { BookingStatus } from "@/lib/booking-status";
import { todayInBolivia } from "@/lib/dates";
import { supabase } from "@/lib/supabase-browser";

/** One row of public.get_my_bookings(). */
export type Trip = {
  code: string;
  status: BookingStatus;
  check_in: string | null;
  check_out: string | null;
  guests: number | null;
  total_minor: number;
  currency_code: string;
  title: string;
  room: string | null;
  product_slug: string;
  place: string | null;
  place_translations: Partial<Record<Locale, { name?: string }>> | null;
  image_url: string | null;
  image_alt: string | null;
};

const ACTIVE_STATUSES: BookingStatus[] = ["pending", "awaiting_payment", "paid", "confirmed"];

/** Still ahead of the traveler: an active booking whose stay has not ended. */
export function isUpcoming(trip: Trip): boolean {
  const lastDay = trip.check_out ?? trip.check_in;
  return ACTIVE_STATUSES.includes(trip.status) && (!lastDay || lastDay >= todayInBolivia());
}

export function tripPlace(trip: Trip, locale: Locale): string {
  return trip.place_translations?.[locale]?.name || trip.place?.trim() || "";
}

export async function fetchMyTrips(): Promise<Trip[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_my_bookings");
  if (error) return null;
  return data as Trip[];
}
