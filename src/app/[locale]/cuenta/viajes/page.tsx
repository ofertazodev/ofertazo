import type { Metadata } from "next";
import { MyTrips } from "@/components/account/MyTrips";
import { resolveLocale } from "@/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { dict } = await resolveLocale(params);
  return { title: dict.trips.title, robots: { index: false, follow: false } };
}

export default async function MyTripsPage({ params }: Props) {
  const { locale, dict } = await resolveLocale(params);
  return <MyTrips locale={locale} dict={dict} />;
}
