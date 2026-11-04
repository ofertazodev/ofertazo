import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripTicket } from "@/components/account/TripTicket";
import { resolveLocale } from "@/i18n";
import { BOOKING_CODE_PATTERN } from "@/lib/booking-status";

type Props = { params: Promise<{ locale: string; code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { dict } = await resolveLocale(params);
  return { title: dict.trips.ticketLabel, robots: { index: false, follow: false } };
}

export default async function TripTicketPage({ params }: Props) {
  const { locale, dict } = await resolveLocale(params);
  const code = decodeURIComponent((await params).code).toUpperCase();
  if (!BOOKING_CODE_PATTERN.test(code)) notFound();
  return <TripTicket code={code} locale={locale} dict={dict} />;
}
