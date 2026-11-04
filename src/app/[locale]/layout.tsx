import type { Metadata, Viewport } from "next";
import "../globals.css";
import "../platform.css";
import "../account.css";
import { fontVariables } from "../fonts";
import { Analytics } from "@/components/site/Analytics";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { WhatsAppButton } from "@/components/site/WhatsAppButton";
import { WaitlistInvite } from "@/components/waitlist/Waitlist";
import { locales, resolveLocale } from "@/i18n";
import { siteUrl } from "@/lib/whatsapp";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, dict } = await resolveLocale(params);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: dict.meta.title, template: "%s | Tripya" },
    description: dict.meta.description,
    alternates: { languages: Object.fromEntries(locales.map((item) => [item, `/${item}`])) },
    openGraph: { siteName: "Tripya", locale, type: "website" }
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale, dict } = await resolveLocale(params);
  return (
    <html lang={locale} className={fontVariables}>
      <body>
        <Header locale={locale} nav={dict.nav} auth={dict.auth} />
        <main>{children}</main>
        <Footer locale={locale} dict={dict} />
        <WhatsAppButton variant="floating" placement="floating" message={dict.whatsapp.floatingMessage} label={dict.whatsapp.floating} redirect={dict.whatsapp.redirect} />
        <WaitlistInvite locale={locale} t={dict.waitlist} closeLabel={dict.common.close} />
        <Analytics locale={locale} cookies={dict.cookies} policyLabel={dict.legal.cookies} />
      </body>
    </html>
  );
}
