"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, BedDouble, Building2, ChevronRight, Handshake, Home, LogOut, Map, MessageCircle, Plus } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase-browser";
import {
  KIND_LABELS, LISTING_SELECT, LISTING_STATUS, formatBs, hasPendingCounter, lowestPrice,
  type ListingKind, type PartnerListing, type PartnerProfile, type PartnerProposal, type PartnerUnit
} from "@/lib/partner";
import { whatsappUrl } from "@/lib/whatsapp";
import { LlamaLoader, TripyaLogo } from "@/components/site/TripyaLogo";
import { ListingEditor } from "./ListingEditor";
import { PartnerLlama } from "./PartnerLlama";
import type { MapPoint } from "./PortfolioMap";

const PortfolioMap = dynamic(() => import("./PortfolioMap"), { ssr: false });

type Screen = { name: "home" } | { name: "new" } | { name: "listing"; id: string; step?: number };
type PortfolioUnit = Pick<PartnerUnit, "id" | "is_available" | "regular_price_minor" | "room_type">;
type PortfolioListing = PartnerListing & { partner_units: PortfolioUnit[] };
type OpenProposal = Pick<PartnerProposal, "id" | "listing_id" | "status" | "countered_at" | "partner_proposal_items">;

const KIND_ICONS: Record<ListingKind, typeof Home> = { hotel: Building2, apartment: Home, package: Map };
const KIND_HINTS: Record<ListingKind, string> = {
  hotel: "Hoteles, hostales y lodges: dibuja tus pisos y habitaciones.",
  apartment: "Un departamento, casa o cabaña que se alquila completo.",
  package: "Paquetes, tours y circuitos de empresas de turismo."
};
const suggestedKind = (partnerType: string): ListingKind => (partnerType === "owner" ? "apartment" : partnerType === "agency" || partnerType === "tour_operator" ? "package" : "hotel");

/** /socios: login → access check (only partners registered by an admin) → the partner's panel. */
export function PartnerApp() {
  const [user, setUser] = useState<User | null>(null);
  const [partners, setPartners] = useState<PartnerProfile[] | null>(null);
  const [loading, setLoading] = useState(true);
  /** Arrived from the "forgot password" email: choose the new password before entering. */
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    const client = supabase;
    async function check(nextUser: User | null) {
      setUser(nextUser);
      if (!nextUser) { setPartners(null); setLoading(false); return; }
      setLoading(true);
      const { data } = await client.rpc("partner_me");
      setPartners(Array.isArray(data) ? (data as PartnerProfile[]) : []);
      setLoading(false);
    }
    void client.auth.getUser().then(({ data }) => check(data.user));
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      void check(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (loading) return <main className="partner-page"><LlamaLoader size="lg" label="Cargando tu panel..." /></main>;
  if (!user) return <PartnerLogin />;
  if (recovering) return <PartnerNewPassword onDone={() => setRecovering(false)} />;
  if (!partners || partners.length === 0) return <NotPartner email={user.email ?? ""} />;
  return <PartnerShell user={user} partner={partners[0]} />;
}

function PartnerLogin() {
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true); setMessage("");
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/socios` } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (result.error) { setMessage(result.error.message === "Invalid login credentials" ? "Email o contraseña incorrectos." : result.error.message); return; }
    if (mode === "signup" && !result.data.session) setMessage("Te enviamos un correo para confirmar tu cuenta. Confírmalo y vuelve a entrar.");
  }

  async function forgot() {
    if (!supabase) return;
    if (!email.trim()) { setMessage("Escribe tu email y vuelve a pulsar «¿Olvidaste tu contraseña?»."); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/socios` });
    setMessage(error ? error.message : "Si ese email tiene cuenta, te enviamos un enlace. Ábrelo y elige tu nueva contraseña: volverás directo a tu panel.");
  }

  async function google() {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/socios` } });
    if (error) setMessage(error.message);
  }

  return (
    <main className="partner-page partner-gate-page">
      <div className="partner-gate">
        <TripyaLogo className="brand-logo" />
        <PartnerLlama size="lg" message={<><strong>¡Hola, socio!</strong> Entra con el email que registraste con el equipo de Tripya.</>} />
        <p className="modal-kicker">PANEL DE SOCIOS</p>
        <h1>{mode === "login" ? "Entra a tu panel" : "Crea tu acceso"}</h1>
        <button type="button" className="google-button" onClick={() => void google()}><span className="google-mark">G</span> Continuar con Google</button>
        <div className="auth-divider"><span>o usa tu email</span></div>
        <form className="partner-login" onSubmit={submit}>
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Contraseña<input name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Mínimo 8 caracteres" /></label>
          {message && <p className="form-message">{message}</p>}
          <button className="dark-button cta form-button" disabled={busy}>{mode === "login" ? "Entrar" : "Crear mi acceso"} <ArrowRight size={17} /></button>
        </form>
        {mode === "login" && <button type="button" className="modal-secondary" onClick={() => void forgot()}>¿Olvidaste tu contraseña?</button>}
        <button type="button" className="modal-secondary" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>
          {mode === "login" ? "¿Primera vez? Crea tu acceso con el email que nos diste" : "Ya tengo acceso, quiero entrar"}
        </button>
        <Link className="text-link" href="/">Volver a Tripya</Link>
      </div>
    </main>
  );
}

function PartnerNewPassword({ onDone }: { onDone: () => void }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    onDone();
  }

  return (
    <main className="partner-page partner-gate-page">
      <div className="partner-gate">
        <TripyaLogo className="brand-logo" />
        <PartnerLlama size="lg" message={<>Elige tu nueva contraseña y te llevo a tu panel.</>} />
        <h1>Nueva contraseña</h1>
        <form className="partner-login" onSubmit={save}>
          <label>Contraseña nueva<input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Mínimo 8 caracteres" /></label>
          {message && <p className="form-message">{message}</p>}
          <button className="dark-button cta form-button" disabled={busy}>Guardar y entrar <ArrowRight size={17} /></button>
        </form>
      </div>
    </main>
  );
}

function NotPartner({ email }: { email: string }) {
  const link = whatsappUrl(`Hola Tripya, quiero acceder al panel de socios con el email ${email}.`);
  return (
    <main className="partner-page partner-gate-page">
      <div className="partner-gate">
        <TripyaLogo className="brand-logo" />
        <PartnerLlama size="lg" message={<>Todavía no encuentro tu cuenta entre nuestros socios.</>} />
        <h1>Tu cuenta aún no está registrada como socio</h1>
        <p className="muted">Este panel es solo para hoteles, dueños de alojamientos y empresas de turismo que trabajan con Tripya. Si ya hablaste con nuestro equipo, pídenos que registremos el email <b>{email}</b>.</p>
        {link && <a className="whatsapp-button whatsapp-block" href={link} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Escribir a Tripya por WhatsApp</a>}
        <button className="modal-secondary" onClick={() => void supabase?.auth.signOut()}>Entrar con otra cuenta</button>
      </div>
    </main>
  );
}

function PartnerShell({ user, partner }: { user: User; partner: PartnerProfile }) {
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [listings, setListings] = useState<PortfolioListing[] | null>(null);
  const [proposals, setProposals] = useState<OpenProposal[]>([]);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [l, p] = await Promise.all([
      supabase.from("partner_listings").select(`${LISTING_SELECT},partner_units(id,is_available,regular_price_minor,room_type)`).eq("provider_id", partner.id).order("updated_at", { ascending: false }),
      supabase.from("partner_proposals").select("id,listing_id,status,countered_at,partner_proposal_items(id,room_type,regular_price_minor,offered_price_minor,counter_price_minor,agreed_price_minor,pricing_unit)")
        .eq("provider_id", partner.id).eq("status", "negotiating")
    ]);
    setListings((l.data ?? []) as unknown as PortfolioListing[]);
    setProposals((p.data ?? []) as OpenProposal[]);
  }, [partner.id]);

  useEffect(() => { void load(); }, [load]);

  const go = (next: Screen) => { setScreen(next); window.scrollTo({ top: 0, behavior: "smooth" }); if (next.name === "home") void load(); };

  return (
    <main className="partner-page">
      <nav className="partner-nav shell">
        <button className="brand" onClick={() => go({ name: "home" })} aria-label="Inicio del panel"><TripyaLogo className="brand-logo" /></button>
        <span className="partner-nav-badge">Panel de socios</span>
        <div className="partner-nav-actions">
          <span className="desktop-only">{partner.trade_name}</span>
          <button onClick={() => void supabase?.auth.signOut()} aria-label="Cerrar sesión" title={user.email ?? ""}><LogOut size={17} /></button>
        </div>
      </nav>
      <section className="shell partner-content">
        {screen.name === "home" && <PartnerHome partner={partner} listings={listings} proposals={proposals} onOpen={(id, step) => go({ name: "listing", id, step })} onNew={() => go({ name: "new" })} />}
        {screen.name === "new" && <NewListing partner={partner} onCancel={() => go({ name: "home" })} onCreated={(id) => go({ name: "listing", id })} />}
        {screen.name === "listing" && <ListingEditor key={`${screen.id}-${screen.step ?? 0}`} listingId={screen.id} initialStep={screen.step} partner={partner} onBack={() => go({ name: "home" })} />}
      </section>
    </main>
  );
}

const OFFER_STEP = 3;
const DETAILS_STEP = 1;

function PartnerHome({ partner, listings, proposals, onOpen, onNew }: {
  partner: PartnerProfile; listings: PortfolioListing[] | null; proposals: OpenProposal[]; onOpen: (id: string, step?: number) => void; onNew: () => void;
}) {
  const name = partner.contact_name?.split(/[ (]/)[0] || partner.trade_name;
  const counters = proposals.filter(hasPendingCounter);
  const counterFor = (listingId: string) => counters.find((proposal) => proposal.listing_id === listingId);
  const draft = listings?.find((listing) => listing.status === "draft");
  const counterListing = counters.length ? listings?.find((listing) => listing.id === counters[0].listing_id) : undefined;
  const tip = !listings ? "Un momento, estoy buscando tus propiedades..."
    : listings.length === 0 ? "Empecemos registrando tu primera propiedad o paquete. Te guío en cada paso."
    : counterListing ? `Tripya te hizo una contraoferta por «${counterListing.name}». Revísala y acéptala con un clic.`
    : listings.some((listing) => listing.status === "negotiating") ? "Tienes una negociación abierta. Entra para ver los mensajes."
    : draft ? `«${draft.name}» todavía no se la ofreciste a Tripya. Ponle tu precio y envíala.`
    : "Todo al día. Puedes registrar otra propiedad cuando quieras.";

  const stats = useMemo(() => {
    const units = (listings ?? []).filter((listing) => listing.kind !== "package").flatMap((listing) => listing.partner_units);
    return {
      properties: listings?.length ?? 0,
      available: units.filter((unit) => unit.is_available).length,
      units: units.length,
      negotiating: (listings ?? []).filter((listing) => ["submitted", "negotiating", "accepted"].includes(listing.status)).length,
      published: (listings ?? []).filter((listing) => listing.status === "published").length
    };
  }, [listings]);

  const points = useMemo<MapPoint[]>(() => (listings ?? [])
    .filter((listing) => listing.latitude !== null && listing.longitude !== null)
    .map((listing) => ({
      id: listing.id, name: listing.name, latitude: Number(listing.latitude), longitude: Number(listing.longitude),
      subtitle: `${KIND_LABELS[listing.kind]} · ${LISTING_STATUS[listing.status].label}`, tone: LISTING_STATUS[listing.status].tone
    })), [listings]);

  return (
    <>
      <div className="partner-hero">
        <PartnerLlama size="lg" message={<><strong>¡Hola, {name}!</strong> {tip}</>} />
        <div>
          <p className="eyebrow warm">{partner.trade_name}</p>
          <h1>Tu panel de <em>socio Tripya.</em></h1>
          <p className="muted">Aquí administras todas tus propiedades: habitaciones, precios y disponibilidad. Que estén aquí no significa que estén publicadas: tú eliges cuáles ofrecer a Tripya y negociamos el precio.</p>
        </div>
      </div>

      {listings && listings.length > 0 && (
        <div className="partner-stats">
          <div><strong>{stats.properties}</strong><span>Propiedades</span></div>
          <div><strong>{stats.available}<small> / {stats.units}</small></strong><span>Habitaciones o unidades disponibles</span></div>
          <div><strong>{stats.negotiating}</strong><span>En negociación</span></div>
          <div><strong>{stats.published}</strong><span>Publicadas en Tripya</span></div>
        </div>
      )}

      {counters.map((proposal) => {
        const listing = listings?.find((item) => item.id === proposal.listing_id);
        if (!listing) return null;
        const best = Math.min(...proposal.partner_proposal_items.map((item) => item.counter_price_minor ?? item.offered_price_minor));
        return (
          <button key={proposal.id} className="counter-banner" onClick={() => onOpen(listing.id, OFFER_STEP)}>
            <Handshake size={22} />
            <span><strong>Contraoferta de Tripya: «{listing.name}»</strong><small>Te proponemos desde {formatBs(best)}. Acéptala con un clic o propón otro precio.</small></span>
            <ChevronRight size={18} />
          </button>
        );
      })}

      <div className="partner-section-head">
        <h2>Mis propiedades</h2>
        <button className="dark-button" onClick={onNew}><Plus size={16} /> Registrar nueva</button>
      </div>
      {!listings ? <LlamaLoader /> : listings.length === 0 ? (
        <>
          <ol className="partner-steps">
            {[
              { title: "Registra tus propiedades", text: "Hoteles, departamentos o paquetes, con sus habitaciones." },
              { title: "Precio y disponibilidad", text: "Lo actualizas cuando quieras: es tu herramienta de gestión." },
              { title: "Ofrécelas a Tripya", text: "Con un clic: tus datos ya están cargados, solo pones el precio." },
              { title: "Negociamos", text: "Aceptamos, te hacemos una contraoferta o lo hablamos por chat." }
            ].map((step, index) => <li key={step.title}><span>{index + 1}</span><div><strong>{step.title}</strong><small>{step.text}</small></div></li>)}
          </ol>
          <button className="partner-empty" onClick={onNew}><BedDouble size={28} /><strong>Registra tu primera propiedad o paquete</strong><span>Te tomará unos minutos.</span></button>
        </>
      ) : (
        <>
          {points.length > 0 && <div className="portfolio-map-wrap"><PortfolioMap points={points} onOpen={(id) => onOpen(id)} /></div>}
          <div className="partner-cards">
            {listings.map((listing) => {
              const Icon = KIND_ICONS[listing.kind];
              const status = LISTING_STATUS[listing.status];
              const units = listing.partner_units;
              const available = units.filter((unit) => unit.is_available).length;
              const price = lowestPrice(units);
              const counter = counterFor(listing.id);
              const canOffer = listing.status === "draft" || listing.status === "rejected";
              return (
                <div key={listing.id} className="partner-card portfolio-card">
                  <button className="portfolio-card-main" onClick={() => onOpen(listing.id)}>
                    <span className="partner-card-icon"><Icon size={22} /></span>
                    <span className="partner-card-body">
                      <strong>{listing.name}</strong>
                      <small>{KIND_LABELS[listing.kind]}{listing.city_text ? ` · ${listing.city_text}` : ""}</small>
                      {listing.kind !== "package" && (
                        <small className="portfolio-card-meta">
                          {listing.kind === "hotel" ? `${available} de ${units.length} habitaciones disponibles` : available ? "Disponible" : "No disponible"}
                          {price ? ` · desde ${formatBs(price)} / noche` : " · sin precio"}
                        </small>
                      )}
                    </span>
                    <span className={`partner-chip ${counter ? "talk" : status.tone}`}>{counter ? "Contraoferta" : status.label}</span>
                    <ChevronRight size={18} />
                  </button>
                  <div className="portfolio-card-actions">
                    {listing.kind !== "package" && <button className="ghost-button outlined" onClick={() => onOpen(listing.id, DETAILS_STEP)}>{listing.kind === "hotel" ? "Habitaciones" : "Precio y disponibilidad"}</button>}
                    {counter
                      ? <button className="dark-button" onClick={() => onOpen(listing.id, OFFER_STEP)}><Handshake size={15} /> Ver contraoferta</button>
                      : canOffer && <button className="dark-button" onClick={() => onOpen(listing.id, OFFER_STEP)}><Handshake size={15} /> Ofrecer a Tripya</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function NewListing({ partner, onCancel, onCreated }: { partner: PartnerProfile; onCancel: () => void; onCreated: (id: string) => void }) {
  const [kind, setKind] = useState<ListingKind>(suggestedKind(partner.partner_type));
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (name.trim().length < 2) { setError("Escribe el nombre."); return; }
    setBusy(true);
    const { data, error: insertError } = await supabase.from("partner_listings")
      .insert({ provider_id: partner.id, kind, name: name.trim(), city_text: partner.city, property_type: kind === "hotel" ? "hotel" : kind === "apartment" ? "apartment" : null })
      .select("id").single();
    if (insertError || !data) { setBusy(false); setError("No pudimos crearlo. Inténtalo de nuevo."); return; }
    // An apartment is a single unit: create it right away so the partner only fills its details.
    if (kind === "apartment") await supabase.from("partner_units").insert({ listing_id: data.id, floor: 1, label: "Unidad", room_type: "Alojamiento completo" });
    onCreated(data.id);
  }

  return (
    <form className="partner-new" onSubmit={create}>
      <PartnerLlama message={<>¿Qué quieres registrar? Elige el tipo y ponle nombre, después te pido los detalles.</>} />
      <div className="partner-kind-grid" role="radiogroup" aria-label="Tipo">
        {(Object.keys(KIND_LABELS) as ListingKind[]).map((value) => {
          const Icon = KIND_ICONS[value];
          return (
            <label key={value} className={`partner-kind ${kind === value ? "active" : ""}`}>
              <input type="radio" name="kind" checked={kind === value} onChange={() => setKind(value)} />
              <Icon size={30} /><strong>{KIND_LABELS[value]}</strong><small>{KIND_HINTS[value]}</small>
            </label>
          );
        })}
      </div>
      <label className="partner-field">{kind === "package" ? "Nombre del paquete o tour" : "Nombre del alojamiento"}
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder={kind === "package" ? "Ej. Circuito Salar de Uyuni 3 días" : "Ej. Hotel Mami Vilma"} />
      </label>
      {error && <p className="form-message">{error}</p>}
      <div className="partner-actions">
        <button type="button" className="ghost-button outlined" onClick={onCancel}>Cancelar</button>
        <button className="dark-button cta" disabled={busy}>Continuar <ArrowRight size={17} /></button>
      </div>
    </form>
  );
}
