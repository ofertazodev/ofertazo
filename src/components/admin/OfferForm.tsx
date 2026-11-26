"use client";

import { FormEvent, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowLeft, ImagePlus, MapPin, Plus, Save, Trash2 } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { es } from "@/i18n/dictionaries/es";
import { compressImage } from "@/lib/image";
import { AMENITIES, PROPERTY_TYPES, type Amenity, type PricingUnit, type ProductType } from "@/lib/listing";
import { supabase } from "@/lib/supabase-browser";
import { LlamaLoader } from "@/components/site/TripyaLogo";

const LocationPicker = dynamic(() => import("@/components/LocationPicker"), { ssr: false });

const MAX_IMAGES = 20;

type Media = { id: string; storage_path: string; public_url: string | null; sort_order: number };
type DestinationOption = { id: string; name: string };
type ExtraDraft = { id: string; name: string; price: string };
type NearbyDraft = { key: string; name: string; minutes: string; mode: "walk" | "car" };
type RoomDraft = { id: string; name: string; description: string; imageUrl: string; features: string; beds: string; sizeM2: string; maxGuests: string; supplement: string };
type DayDraft = { key: string; title: string; description: string; overnight: string; stops: string };

const emptyForm = {
  title: "", slug: "", type: "accommodation" as ProductType, propertyType: "", destinationId: "", newCity: "",
  description: "", durationLabel: "", includes: "",
  originalPrice: "", promotionalPrice: "", pricingUnit: "per_night" as PricingUnit,
  flash: false, startsAt: "", endsAt: "", maxUnits: "", featured: false, published: true,
  capacityMax: "", minNights: "1", maxNights: "", checkInTime: "", checkOutTime: "", stayFrom: "", stayTo: "",
  bookingConditions: "", cancellationPolicy: "",
  address: "", latitude: "", longitude: "",
  sample: false, verified: false, verificationSummary: "", googleRating: "", googleReviewCount: "", googleMapsUrl: "",
  tripadvisorRating: "", tripadvisorReviewCount: "", tripadvisorUrl: "",
  restrictions: "", perks: "", excludes: "", recommendations: "", receptionHours: "", locationNote: "",
  providerName: "", providerEmail: "", providerPhone: "",
  enTitle: "", enDescription: "", frTitle: "", frDescription: ""
};
type FormState = typeof emptyForm;

// --- conversions (prices are integers in minor units; never parse money as float) ---
function minorToInput(minor: number) {
  const cents = minor % 100;
  return `${Math.floor(minor / 100)}${cents ? `.${String(cents).padStart(2, "0")}` : ""}`;
}
function inputToMinor(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
function isoToLocalInput(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
function slugify(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}
const intOrNull = (value: string) => (value.trim() === "" ? null : Number.parseInt(value, 10));
const textOrNull = (value: string) => value.trim() || null;
const lines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);
const decimalOrNull = (value: string) => (value.trim() === "" ? null : Number(value.replace(",", ".")));

/** Itinerary stops are typed one per line: "Nombre | latitud | longitud". */
function parseStops(text: string) {
  return lines(text).map((line) => {
    const [name = "", lat = "", lng = ""] = line.split("|").map((part) => part.trim());
    return { name, lat: Number(lat.replace(",", ".")), lng: Number(lng.replace(",", ".")) };
  });
}

type Props = { user: User; offerId: string | null; onClose: (savedMessage?: string) => void; /** New offer for this partner (from admin → Socios). */ presetProviderId?: string | null };
type PartnerOption = { id: string; trade_name: string; city: string | null };

export function OfferForm({ user, offerId, onClose, presetProviderId = null }: Props) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [extras, setExtras] = useState<ExtraDraft[]>([]);
  const [nearby, setNearby] = useState<NearbyDraft[]>([]);
  const [rooms, setRooms] = useState<RoomDraft[]>([]);
  const [days, setDays] = useState<DayDraft[]>([]);
  const [destinations, setDestinations] = useState<DestinationOption[]>([]);
  const [partners, setPartners] = useState<PartnerOption[]>([]);
  /** Translations as stored (may include fields this form doesn't edit, e.g. includes); merged on save. */
  const [savedTranslations, setSavedTranslations] = useState<Record<string, Record<string, unknown>>>({});
  /** Selected partner id, or "new" to create one with the quick fields below. */
  const [partnerChoice, setPartnerChoice] = useState<string>(presetProviderId ?? "new");
  const [media, setMedia] = useState<Media[]>([]);
  const [removedMedia, setRemovedMedia] = useState<Media[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [ids, setIds] = useState<{ productId: string | null; providerId: string | null; verifiedAt: string | null; wasSample: boolean }>({ productId: null, providerId: null, verifiedAt: null, wasSample: false });
  const [loading, setLoading] = useState(Boolean(offerId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    void client.from("destinations").select("id,name").eq("kind", "city").eq("is_published", true).not("slug", "like", "%-destination").order("sort_order").then(({ data }) => setDestinations((data ?? []) as DestinationOption[]));
    void client.from("providers").select("id,trade_name,city").order("trade_name").then(({ data }) => setPartners((data ?? []) as PartnerOption[]));
    if (!offerId) return;
    void (async () => {
      const { data, error: loadError } = await client
        .from("offers")
        .select("id,kind,title,original_price_minor,promotional_price_minor,starts_at,ends_at,max_units,featured,is_published,product:products(*,provider:providers(id,trade_name,email,phone),product_media(id,storage_path,public_url,sort_order))")
        .eq("id", offerId)
        .single();
      setLoading(false);
      if (loadError || !data) { setError(loadError?.message ?? "No se encontró la oferta."); return; }
      // Shape defined by the select above.
      const offer = data as unknown as {
        kind: "normal" | "flash"; title: string; original_price_minor: number; promotional_price_minor: number; starts_at: string | null; ends_at: string | null; max_units: number | null; featured: boolean; is_published: boolean;
        product: Record<string, unknown> & { id: string; provider: { id: string; trade_name: string; email: string; phone: string | null } | null; product_media: Media[] };
      };
      const p = offer.product;
      const tr = (p.translations ?? {}) as Record<string, { title?: string; description?: string }>;
      setSavedTranslations((p.translations ?? {}) as Record<string, Record<string, unknown>>);
      if (p.provider?.id) setPartnerChoice(p.provider.id);
      setIds({ productId: p.id, providerId: p.provider?.id ?? null, verifiedAt: (p.verified_at as string | null) ?? null, wasSample: Boolean(p.is_sample) });
      setForm({
        title: String(p.title ?? offer.title), slug: String(p.slug ?? ""), type: p.type as ProductType, propertyType: String(p.property_type ?? ""), destinationId: String(p.destination_id ?? ""), newCity: "",
        description: String(p.description ?? ""), durationLabel: String(p.duration_label ?? ""), includes: ((p.includes as string[] | null) ?? []).join(", "),
        originalPrice: minorToInput(offer.original_price_minor), promotionalPrice: minorToInput(offer.promotional_price_minor), pricingUnit: (p.pricing_unit as PricingUnit) ?? "per_stay",
        flash: offer.kind === "flash", startsAt: isoToLocalInput(offer.starts_at), endsAt: isoToLocalInput(offer.ends_at), maxUnits: offer.max_units?.toString() ?? "", featured: offer.featured, published: offer.is_published,
        capacityMax: p.capacity_max?.toString() ?? "", minNights: String(p.min_nights ?? 1), maxNights: p.max_nights?.toString() ?? "", checkInTime: String(p.check_in_time ?? ""), checkOutTime: String(p.check_out_time ?? ""),
        stayFrom: String(p.stay_available_from ?? ""), stayTo: String(p.stay_available_to ?? ""),
        bookingConditions: String(p.booking_conditions ?? ""), cancellationPolicy: String(p.cancellation_policy ?? ""),
        address: String(p.address ?? ""), latitude: p.latitude?.toString() ?? "", longitude: p.longitude?.toString() ?? "",
        sample: Boolean(p.is_sample), verified: Boolean(p.verified_at), verificationSummary: String(p.verification_summary ?? ""), googleRating: p.google_rating?.toString() ?? "", googleReviewCount: p.google_review_count?.toString() ?? "", googleMapsUrl: String(p.google_maps_url ?? ""),
        tripadvisorRating: p.tripadvisor_rating?.toString() ?? "", tripadvisorReviewCount: p.tripadvisor_review_count?.toString() ?? "", tripadvisorUrl: String(p.tripadvisor_url ?? ""),
        restrictions: ((p.restrictions as string[] | null) ?? []).join("\n"), perks: ((p.perks as string[] | null) ?? []).join("\n"), excludes: ((p.excludes as string[] | null) ?? []).join("\n"), locationNote: String(p.location_note ?? ""),
        recommendations: ((p.recommendations as string[] | null) ?? []).join("\n"), receptionHours: String(p.reception_hours ?? ""),
        providerName: p.provider?.trade_name ?? "", providerEmail: p.provider?.email ?? "", providerPhone: p.provider?.phone ?? "",
        enTitle: tr.en?.title ?? "", enDescription: tr.en?.description ?? "", frTitle: tr.fr?.title ?? "", frDescription: tr.fr?.description ?? ""
      });
      setAmenities(((p.amenities as string[] | null) ?? []).filter((item): item is Amenity => AMENITIES.includes(item as Amenity)));
      setExtras(((p.extras as { id: string; name: string; price_minor: number }[] | null) ?? []).map((extra) => ({ id: extra.id, name: extra.name, price: minorToInput(extra.price_minor) })));
      // Shapes documented on the products columns (see the 20261028 migration).
      setNearby(((p.nearby_places as { name: string; minutes: number; mode: string }[] | null) ?? []).map((place, index) => ({ key: `nearby-${index}`, name: place.name, minutes: String(place.minutes), mode: place.mode === "walk" ? "walk" : "car" })));
      setRooms(((p.room_options as { id: string; name: string; description?: string; image_url?: string; features?: string[]; beds?: string; size_m2?: number; max_guests?: number; supplement_minor?: number }[] | null) ?? []).map((room) => ({
        id: room.id, name: room.name, description: room.description ?? "", imageUrl: room.image_url ?? "", features: (room.features ?? []).join(", "), beds: room.beds ?? "",
        sizeM2: room.size_m2?.toString() ?? "", maxGuests: room.max_guests?.toString() ?? "", supplement: minorToInput(room.supplement_minor ?? 0)
      })));
      setDays(((p.itinerary as { title: string; description?: string; overnight?: string | null; stops?: { name: string; lat: number; lng: number }[] }[] | null) ?? []).map((day, index) => ({
        key: `day-${index}`, title: day.title, description: day.description ?? "", overnight: day.overnight ?? "", stops: (day.stops ?? []).map((stop) => `${stop.name} | ${stop.lat} | ${stop.lng}`).join("\n")
      })));
      setMedia([...(p.product_media ?? [])].sort((a, b) => a.sort_order - b.sort_order));
    })();
  }, [offerId]);

  async function addFiles(files: FileList | null) {
    const available = MAX_IMAGES - media.length - newFiles.length;
    const selected = Array.from(files ?? []).slice(0, Math.max(available, 0));
    const compressed = await Promise.all(selected.map((file) => compressImage(file)));
    setNewFiles((current) => [...current, ...compressed]);
  }

  function validate(): string | null {
    const original = inputToMinor(form.originalPrice);
    const promo = inputToMinor(form.promotionalPrice);
    if (form.title.trim().length < 3) return "Escribe un título.";
    if (original === null || promo === null) return "Los precios deben ser números (ej. 450 o 450.50).";
    if (promo > original) return "El precio Tripya no puede ser mayor que el precio habitual.";
    if (!form.destinationId && !form.newCity.trim()) return "Elige el destino (ciudad).";
    if (form.flash && !form.endsAt) return "Una Oferta Flash necesita fecha de fin para mostrar el contador.";
    if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) return "La fecha de fin de la oferta debe ser posterior al inicio.";
    if (form.stayFrom && form.stayTo && form.stayTo <= form.stayFrom) return "Las fechas disponibles no son válidas.";
    if (form.maxNights && Number(form.maxNights) < Number(form.minNights || 1)) return "Las noches máximas deben ser ≥ que las mínimas.";
    if (form.type === "accommodation" && !form.propertyType) return "Elige el tipo de alojamiento (se usa en los filtros de búsqueda).";
    if (form.type === "accommodation" && (!form.latitude || !form.longitude)) return "Para un alojamiento marca la ubicación en el mapa.";
    if (form.googleRating && (Number(form.googleRating) < 0 || Number(form.googleRating) > 5)) return "La valoración de Google debe estar entre 0 y 5.";
    if (extras.some((extra) => !extra.name.trim() || inputToMinor(extra.price) === null)) return "Revisa los servicios adicionales (nombre y precio).";
    if (form.tripadvisorRating && !(Number(form.tripadvisorRating.replace(",", ".")) >= 0 && Number(form.tripadvisorRating.replace(",", ".")) <= 5)) return "La nota de TripAdvisor debe estar entre 0 y 5.";
    if (nearby.some((place) => !place.name.trim() || !/^\d{1,3}$/.test(place.minutes.trim()))) return "Revisa los lugares cercanos (nombre y minutos).";
    if (rooms.some((room) => !room.name.trim() || inputToMinor(room.supplement || "0") === null)) return "Revisa las habitaciones (nombre y diferencia de precio).";
    if (days.some((day) => !day.title.trim() || parseStops(day.stops).some((stop) => !stop.name || !Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)))) return "Revisa el itinerario: cada día necesita título y cada parada «Nombre | latitud | longitud».";
    if (media.length + newFiles.length === 0) return "Sube al menos una foto.";
    return null;
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    const problem = validate();
    if (problem) { setError(problem); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setSaving(true); setError("");
    try {
      // 1. Destination (existing city or a new one)
      let destinationId = form.destinationId;
      if (!destinationId) {
        const created = await supabase.from("destinations").insert({ country_code: "BO", name: form.newCity.trim(), slug: slugify(form.newCity), kind: "city", is_published: true }).select("id").single();
        if (created.error) throw created.error;
        destinationId = created.data.id;
      }

      // 2. Partner (the property / business behind the offer). Existing partners are edited in admin → Socios.
      let providerId = partnerChoice === "new" ? null : partnerChoice;
      if (!providerId) {
        const providerName = form.providerName.trim() || form.title.trim();
        const created = await supabase.from("providers").insert({
          trade_name: providerName, legal_name: providerName, email: form.providerEmail.trim() || user.email || "", phone: textOrNull(form.providerPhone),
          partner_type: form.type === "accommodation" ? "hotel" : "agency", city: destinations.find((item) => item.id === destinationId)?.name ?? (form.newCity.trim() || null),
          owner_id: user.id, country_code: "BO", status: "approved"
        }).select("id").single();
        if (created.error) throw created.error;
        providerId = created.data.id;
      }

      // 3. Product
      let slug = slugify(form.slug || form.title);
      if (!ids.productId) {
        const taken = await supabase.from("products").select("id").eq("slug", slug).maybeSingle();
        if (taken.data) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
      }
      const translations: Record<string, Record<string, unknown>> = { ...savedTranslations };
      for (const [locale, title, description] of [["en", form.enTitle, form.enDescription], ["fr", form.frTitle, form.frDescription]] as const) {
        const merged: Record<string, unknown> = { ...(savedTranslations[locale] ?? {}) };
        if (title.trim()) merged.title = title.trim(); else delete merged.title;
        if (description.trim()) merged.description = description.trim(); else delete merged.description;
        if (Object.keys(merged).length) translations[locale] = merged; else delete translations[locale];
      }
      const productPayload = {
        provider_id: providerId,
        destination_id: destinationId,
        type: form.type,
        slug,
        title: form.title.trim(),
        description: form.description.trim(),
        currency_code: "BOB",
        base_price_minor: inputToMinor(form.promotionalPrice),
        duration_label: textOrNull(form.durationLabel),
        includes: form.includes.split(",").map((item) => item.trim()).filter(Boolean),
        property_type: form.type === "accommodation" ? textOrNull(form.propertyType) : null,
        pricing_unit: form.pricingUnit,
        capacity_max: intOrNull(form.capacityMax),
        min_nights: intOrNull(form.minNights) ?? 1,
        max_nights: intOrNull(form.maxNights),
        amenities,
        extras: extras.map((extra) => ({ id: slugify(extra.name) || extra.id, name: extra.name.trim(), price_minor: inputToMinor(extra.price) })),
        booking_conditions: form.bookingConditions.trim(),
        cancellation_policy: form.cancellationPolicy.trim(),
        check_in_time: textOrNull(form.checkInTime),
        check_out_time: textOrNull(form.checkOutTime),
        stay_available_from: textOrNull(form.stayFrom),
        stay_available_to: textOrNull(form.stayTo),
        address: textOrNull(form.address),
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        verified_at: form.verified ? ids.verifiedAt ?? new Date().toISOString() : null,
        verification_summary: textOrNull(form.verificationSummary),
        google_rating: form.googleRating ? Number(form.googleRating) : null,
        google_review_count: intOrNull(form.googleReviewCount),
        google_maps_url: textOrNull(form.googleMapsUrl),
        tripadvisor_rating: decimalOrNull(form.tripadvisorRating),
        tripadvisor_review_count: intOrNull(form.tripadvisorReviewCount),
        tripadvisor_url: textOrNull(form.tripadvisorUrl),
        restrictions: lines(form.restrictions),
        perks: lines(form.perks),
        excludes: lines(form.excludes),
        recommendations: lines(form.recommendations),
        reception_hours: textOrNull(form.receptionHours),
        location_note: textOrNull(form.locationNote),
        nearby_places: nearby.map((place) => ({ name: place.name.trim(), minutes: Number(place.minutes), mode: place.mode })),
        room_options: rooms.map((room) => ({
          // Saved rooms keep their id: bookings and translations refer to it.
          id: room.id.startsWith("room-") ? slugify(room.name) || room.id : room.id, name: room.name.trim(), description: room.description.trim(), image_url: textOrNull(room.imageUrl),
          features: room.features.split(",").map((item) => item.trim()).filter(Boolean), beds: textOrNull(room.beds),
          size_m2: intOrNull(room.sizeM2), max_guests: intOrNull(room.maxGuests), supplement_minor: inputToMinor(room.supplement || "0")
        })),
        itinerary: days.map((day, index) => ({ day: index + 1, title: day.title.trim(), description: day.description.trim(), overnight: textOrNull(day.overnight), stops: parseStops(day.stops) })),
        translations,
        is_published: form.published,
        // Only sent when editing a sample, so saving never depends on the is_sample migration.
        ...(ids.wasSample ? { is_sample: form.sample } : {}),
        updated_at: new Date().toISOString()
      };
      let productId = ids.productId;
      if (productId) {
        const updated = await supabase.from("products").update(productPayload).eq("id", productId);
        if (updated.error) throw updated.error;
      } else {
        const created = await supabase.from("products").insert(productPayload).select("id").single();
        if (created.error) throw created.error;
        productId = created.data.id;
      }

      // 4. Offer
      const offerPayload = {
        product_id: productId,
        kind: form.flash ? "flash" : "normal",
        title: form.title.trim(),
        original_price_minor: inputToMinor(form.originalPrice),
        promotional_price_minor: inputToMinor(form.promotionalPrice),
        currency_code: "BOB",
        starts_at: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        ends_at: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        max_units: intOrNull(form.maxUnits),
        featured: form.featured,
        is_published: form.published
      };
      const offerResult = offerId ? await supabase.from("offers").update(offerPayload).eq("id", offerId) : await supabase.from("offers").insert(offerPayload);
      if (offerResult.error) throw offerResult.error;

      // 5. Photos: remove deleted, re-number kept, upload new
      for (const item of removedMedia) {
        await supabase.from("product_media").delete().eq("id", item.id);
        // Sample offers use external photos (storage_path "external/..."): nothing to delete from storage.
        if (!item.storage_path.startsWith("external/")) await supabase.storage.from("offer-media").remove([item.storage_path]);
      }
      for (const [index, item] of media.entries()) {
        if (item.sort_order !== index) await supabase.from("product_media").update({ sort_order: index }).eq("id", item.id);
      }
      for (const [index, file] of newFiles.entries()) {
        const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        const path = `${user.id}/${productId}/${Date.now()}-${index}.${extension}`;
        const upload = await supabase.storage.from("offer-media").upload(path, file, { contentType: file.type });
        if (upload.error) throw upload.error;
        const publicUrl = supabase.storage.from("offer-media").getPublicUrl(path).data.publicUrl;
        const inserted = await supabase.from("product_media").insert({ product_id: productId, storage_path: path, public_url: publicUrl, alt_text: form.title.trim(), sort_order: media.length + index });
        if (inserted.error) throw inserted.error;
      }

      onClose(`«${form.title.trim()}» guardada. Enlace: /es/ofertas/${slug}`);
    } catch (caught) {
      const text = caught instanceof Error ? caught.message : typeof caught === "object" && caught && "message" in caught ? String((caught as { message: unknown }).message) : "No se pudo guardar.";
      setError(text.includes("products_slug_key") ? "Ese enlace (slug) ya lo usa otra oferta." : text);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  function moveMedia(index: number, delta: number) {
    setMedia((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  if (loading) return <LlamaLoader label="Cargando oferta..." />;

  return (
    <form className="admin-offer-form full" onSubmit={save}>
      <div className="admin-toolbar">
        <button type="button" className="admin-action-link" onClick={() => onClose()}><ArrowLeft size={15} /> Volver</button>
        <h1>{offerId ? "Editar oferta" : "Nueva oferta"}</h1>
        <button className="dark-button" disabled={saving}><Save size={16} /> {saving ? "Guardando..." : "Guardar"}</button>
      </div>
      {error && <p className="form-message">{error}</p>}
      <div className="form-guide">
        <b>Cómo llenar este formulario</b>
        <p>Ve de arriba a abajo. Los campos con <span className="req">*</span> son obligatorios; el resto es opcional pero hace la oferta más atractiva. Debajo de cada campo verás qué poner y dónde lo verá el viajero. Para preparar la oferta sin que se vea en la web, desmarca «Publicada» antes de guardar.</p>
      </div>

      <fieldset>
        <legend>Básico</legend>
        <SectionHelp>Lo esencial: qué es, dónde está y cómo se presenta al viajero.</SectionHelp>
        <div className="admin-form-grid">
          <label><span>Título<Req /></span><input required value={form.title} onChange={(event) => set("title", event.target.value)} placeholder="Ej. Hotel Mami Vilma" /><Hint>Nombre comercial, tal como lo verá el viajero en la tarjeta y en la ficha.</Hint></label>
          <label>Enlace (slug)<input value={form.slug} onChange={(event) => set("slug", slugify(event.target.value))} placeholder={slugify(form.title) || "se-genera-del-titulo"} /><small>tripya.com/es/ofertas/<b>{form.slug || slugify(form.title)}</b></small><Hint>Se crea solo a partir del título. No lo cambies después de publicar: los enlaces ya compartidos dejarían de funcionar.</Hint></label>
        </div>
        <div className="admin-form-grid three">
          <label><span>Tipo de producto<Req /></span><select value={form.type} onChange={(event) => set("type", event.target.value as ProductType)}><option value="accommodation">Alojamiento</option><option value="package">Escapada / paquete</option><option value="tour">Experiencia / tour</option></select><Hint>Alojamiento: hotel, hostal, depto. Escapada: varios servicios juntos. Tour: actividad con guía.</Hint></label>
          {form.type === "accommodation" && <label><span>Tipo de alojamiento<Req /></span><select value={form.propertyType} onChange={(event) => set("propertyType", event.target.value)}><option value="">—</option>{PROPERTY_TYPES.map((type) => <option key={type} value={type}>{es.propertyTypes[type]}</option>)}</select><Hint>Se usa en los filtros de búsqueda («Hoteles», «Hostales»...).</Hint></label>}
          <label><span>Destino<Req /></span><select value={form.destinationId} onChange={(event) => set("destinationId", event.target.value)}><option value="">Otra ciudad...</option>{destinations.map((destination) => <option key={destination.id} value={destination.id}>{destination.name}</option>)}</select><Hint>Ciudad donde está. Si no aparece en la lista, elige «Otra ciudad...».</Hint></label>
          {!form.destinationId && <label>Nueva ciudad<input value={form.newCity} onChange={(event) => set("newCity", event.target.value)} placeholder="Ej. Samaipata" /><Hint>Se crea como destino nuevo al guardar. Revisa que esté bien escrita (con tildes).</Hint></label>}
        </div>
        <label>Descripción completa<textarea rows={6} value={form.description} onChange={(event) => set("description", event.target.value)} placeholder="Cómo es el alojamiento, qué lo hace especial, qué se puede hacer cerca..." /><Hint>Escribe para que den ganas de ir: ambiente, para quién es ideal, qué hay cerca y qué hacer. Usa párrafos cortos y menciona solo servicios reales. Se muestra en «Sobre este alojamiento».</Hint></label>
        <div className="admin-form-grid three">
          <label>Lo que negociamos para ti (uno por línea)<textarea value={form.perks} onChange={(event) => set("perks", event.target.value)} placeholder={"Bebida de bienvenida\nRegalito Tripya al llegar"} /><Hint>Beneficios exclusivos acordados con el socio. Se muestran en un recuadro naranja destacado. Solo lo que esté confirmado.</Hint></label>
          <label>Restricciones (una por línea)<textarea value={form.restrictions} onChange={(event) => set("restrictions", event.target.value)} placeholder={"Prohibido fumar en la habitación\nNo se admiten mascotas"} /><Hint>Normas de la casa. Los horarios (recepción, check-in) van en «Estadía», no aquí.</Hint></label>
          <label>No incluye (uno por línea)<textarea value={form.excludes} onChange={(event) => set("excludes", event.target.value)} placeholder={"Entradas a parques\nPropinas"} /><Hint>Lo que el viajero tendrá que pagar aparte.</Hint></label>
        </div>
        <label>Recomendaciones para el viajero (una por línea)<textarea value={form.recommendations} onChange={(event) => set("recommendations", event.target.value)} placeholder={"Protector solar y crema para la piel\nRepelente de insectos\nZapatos cómodos"} /><Hint>Qué llevar o preparar para el viaje. Se muestra en la sección «Recomendaciones» de la ficha.</Hint></label>
        <div className="admin-form-grid">
          <label>Resumen corto<input value={form.durationLabel} onChange={(event) => set("durationLabel", event.target.value)} placeholder="Ej. Desayuno incluido · hasta 6 personas" /><Hint>Una línea que resume la oferta en las tarjetas de búsqueda. En alojamientos por noche, la duración («1 noche») se calcula sola.</Hint></label>
          <label>Incluye (separado por comas)<input value={form.includes} onChange={(event) => set("includes", event.target.value)} placeholder="Agua caliente, Ropa de cama, Limpieza diaria" /><Hint>Lo incluido además de los servicios que marcas más abajo. Separa con comas.</Hint></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Precio y oferta</legend>
        <SectionHelp>Precios en bolivianos de la opción más barata (por ejemplo, la habitación base). Si el precio Tripya es menor que el habitual, la web muestra el % de descuento y cuánto ahorra el viajero.</SectionHelp>
        <div className="admin-form-grid three">
          <label><span>Precio habitual (Bs)<Req /></span><input required inputMode="decimal" value={form.originalPrice} onChange={(event) => set("originalPrice", event.target.value)} placeholder="Ej. 330" /><Hint>Precio público del socio, sin Tripya. Solo números: 330 o 330.50.</Hint></label>
          <label><span>Precio Tripya (Bs)<Req /></span><input required inputMode="decimal" value={form.promotionalPrice} onChange={(event) => set("promotionalPrice", event.target.value)} placeholder="Ej. 250" /><Hint>Precio negociado que paga el viajero. Igual o menor que el habitual.</Hint></label>
          <label>El precio es<select value={form.pricingUnit} onChange={(event) => set("pricingUnit", event.target.value as PricingUnit)}><option value="per_night">por noche</option><option value="per_stay">por estadía / paquete completo</option><option value="per_person">por persona</option></select><Hint>Alojamientos: por noche. Paquetes y tours: por estadía o por persona.</Hint></label>
        </div>
        <div className="admin-form-grid three">
          <label>Oferta válida desde<input type="datetime-local" value={form.startsAt} onChange={(event) => set("startsAt", event.target.value)} /><Hint>Vacío = disponible desde que se publica.</Hint></label>
          <label>Oferta válida hasta<input type="datetime-local" value={form.endsAt} onChange={(event) => set("endsAt", event.target.value)} /><Hint>Vacío = sin fecha de fin. Ese día deja de poder reservarse. Para promociones se recomienda 1 a 1,5 semanas.</Hint></label>
          <label>Cupos (reservas máximas)<input type="number" min={1} value={form.maxUnits} onChange={(event) => set("maxUnits", event.target.value)} placeholder="Sin límite" /><Hint>Cuántas reservas se aceptan como máximo. Vacío = sin límite.</Hint></label>
        </div>
        <div className="admin-checks">
          <label className="check-row"><input type="checkbox" checked={form.flash} onChange={(event) => set("flash", event.target.checked)} /> Oferta Flash (contador visible)</label>
          <label className="check-row"><input type="checkbox" checked={form.featured} onChange={(event) => set("featured", event.target.checked)} /> Destacada en la portada</label>
          <label className="check-row"><input type="checkbox" checked={form.published} onChange={(event) => set("published", event.target.checked)} /> Publicada</label>
        </div>
        <Hint><b>Flash:</b> muestra un contador y necesita fecha de fin. <b>Destacada:</b> aparece en la página de inicio. <b>Publicada:</b> desmárcala para guardar como borrador (no se ve en la web).</Hint>
      </fieldset>

      <fieldset>
        <legend>Estadía y disponibilidad</legend>
        <SectionHelp>Reglas de la estadía. Las fechas y el número de personas que elija el viajero deben cumplirlas.</SectionHelp>
        <div className="admin-form-grid four">
          <label>Capacidad máx. (personas)<input type="number" min={1} value={form.capacityMax} onChange={(event) => set("capacityMax", event.target.value)} placeholder="Ej. 6" /><Hint>Máximo de personas en la habitación más grande.</Hint></label>
          <label>Noches mínimas<input type="number" min={1} value={form.minNights} onChange={(event) => set("minNights", event.target.value)} /><Hint>Normalmente 1.</Hint></label>
          <label>Noches máximas<input type="number" min={1} value={form.maxNights} onChange={(event) => set("maxNights", event.target.value)} placeholder="Sin límite" /><Hint>Vacío = sin límite. Si es igual a las mínimas, el paquete tiene noches fijas.</Hint></label>
          <label>Check-in / check-out<span className="inline-pair"><input value={form.checkInTime} onChange={(event) => set("checkInTime", event.target.value)} placeholder="14:00" /><input value={form.checkOutTime} onChange={(event) => set("checkOutTime", event.target.value)} placeholder="11:00" /></span><Hint>Hora de entrada y de salida.</Hint></label>
          <label>Horario de recepción<input value={form.receptionHours} onChange={(event) => set("receptionHours", event.target.value)} placeholder="06:00 – 23:00" /><Hint>Se muestra en «Detalles». Vacío = no se muestra.</Hint></label>
        </div>
        <div className="admin-form-grid">
          <label>Fechas disponibles desde (llegada)<input type="date" value={form.stayFrom} onChange={(event) => set("stayFrom", event.target.value)} /><Hint>Primer día de llegada que acepta el socio. Vacío = cualquier fecha.</Hint></label>
          <label>Fechas disponibles hasta (salida)<input type="date" value={form.stayTo} onChange={(event) => set("stayTo", event.target.value)} /><Hint>Último día de salida. Vacío = sin límite.</Hint></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Servicios</legend>
        <SectionHelp>Toca cada servicio que tiene el alojamiento (queda resaltado). Marca solo lo real: los viajeros filtran por estos servicios y se muestran en «Servicios incluidos».</SectionHelp>
        <div className="chip-grid">{AMENITIES.map((amenity) => <button type="button" key={amenity} className={`chip ${amenities.includes(amenity) ? "active" : ""}`} onClick={() => setAmenities(amenities.includes(amenity) ? amenities.filter((item) => item !== amenity) : [...amenities, amenity])}>{es.amenities[amenity]}</button>)}</div>
        <p className="field-label">Servicios adicionales con costo (el cliente los elige al reservar; precio por estadía)</p>
        {extras.map((extra, index) => (
          <div className="extra-row" key={extra.id}>
            <input value={extra.name} placeholder="Ej. Cena romántica" onChange={(event) => setExtras(extras.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))} />
            <input value={extra.price} inputMode="decimal" placeholder="Bs" onChange={(event) => setExtras(extras.map((item, i) => (i === index ? { ...item, price: event.target.value } : item)))} />
            <button type="button" aria-label="Quitar" onClick={() => setExtras(extras.filter((_, i) => i !== index))}><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" className="admin-action-link" onClick={() => setExtras([...extras, { id: `extra-${Date.now()}`, name: "", price: "" }])}><Plus size={15} /> Añadir servicio adicional</button>
      </fieldset>

      {form.type === "accommodation" && (
        <fieldset>
          <legend>Habitaciones (el cliente elige una al reservar)</legend>
          <SectionHelp>La primera es la tarifa base (diferencia 0). En las demás escribe cuánto más cuestan que la base{form.pricingUnit === "per_night" ? " por noche: el cliente ve directamente el precio de cada habitación (ej. base Bs 250 + diferencia Bs 600 = «Bs 850 / noche»)" : ", una vez por reserva"}.</SectionHelp>
          {rooms.map((room, index) => {
            const update = (patch: Partial<RoomDraft>) => setRooms(rooms.map((item, i) => (i === index ? { ...item, ...patch } : item)));
            return (
              <div className="admin-subcard" key={room.id}>
                <div className="admin-form-grid four">
                  <label>Nombre<input value={room.name} onChange={(event) => update({ name: event.target.value })} placeholder="Habitación doble superior" /><Hint>Como lo llama el hotel.</Hint></label>
                  <label>Diferencia con el precio Tripya (Bs)<input inputMode="decimal" value={room.supplement} onChange={(event) => update({ supplement: event.target.value })} placeholder="0" /><Hint>{index === 0 ? "Habitación base: 0." : "Cuánto más cuesta que el precio Tripya."}</Hint></label>
                  <label>Camas<input value={room.beds} onChange={(event) => update({ beds: event.target.value })} placeholder="1 cama queen" /><Hint>Ej. 2 camas individuales.</Hint></label>
                  <label>m² / máx. personas<span className="inline-pair"><input type="number" min={1} value={room.sizeM2} onChange={(event) => update({ sizeM2: event.target.value })} placeholder="m²" /><input type="number" min={1} value={room.maxGuests} onChange={(event) => update({ maxGuests: event.target.value })} placeholder="pers." /></span><Hint>Si el grupo no cabe, la habitación se desactiva sola al reservar.</Hint></label>
                </div>
                <div className="admin-form-grid">
                  <label>Lo que tiene (separado por comas)<input value={room.features} onChange={(event) => update({ features: event.target.value })} placeholder="Baño privado, Calefacción, Vista al lago" /><Hint>Se muestra como lista con ✓ junto a la foto.</Hint></label>
                  <label>Foto<select value={room.imageUrl} onChange={(event) => update({ imageUrl: event.target.value })}>
                    <option value="">Sin foto</option>
                    {room.imageUrl && !media.some((item) => item.public_url === room.imageUrl) && <option value={room.imageUrl}>Foto actual</option>}
                    {media.map((item, photoIndex) => item.public_url && <option key={item.id} value={item.public_url}>Foto {photoIndex + 1} de la galería</option>)}
                  </select><small>Sube primero la foto en «Fotos» y guarda; luego elígela aquí.</small></label>
                </div>
                <label>Descripción corta<input value={room.description} onChange={(event) => update({ description: event.target.value })} placeholder="Ej. Ideal para parejas" /><Hint>Una frase.</Hint></label>
                <button type="button" className="admin-action-link" onClick={() => setRooms(rooms.filter((_, i) => i !== index))}><Trash2 size={15} /> Quitar habitación</button>
              </div>
            );
          })}
          <button type="button" className="admin-action-link" onClick={() => setRooms([...rooms, { id: `room-${Date.now()}`, name: "", description: "", imageUrl: "", features: "", beds: "", sizeM2: "", maxGuests: "", supplement: rooms.length ? "" : "0" }])}><Plus size={15} /> Añadir habitación</button>
        </fieldset>
      )}

      {form.type !== "accommodation" && (
        <fieldset>
          <legend>Itinerario día a día (circuitos y escapadas)</legend>
          <SectionHelp>Las paradas se dibujan en el mapa de la ruta, en orden. Copia las coordenadas desde Google Maps (clic derecho en el lugar).</SectionHelp>
          {days.map((day, index) => {
            const update = (patch: Partial<DayDraft>) => setDays(days.map((item, i) => (i === index ? { ...item, ...patch } : item)));
            return (
              <div className="admin-subcard" key={day.key}>
                <div className="admin-form-grid">
                  <label>Día {index + 1}: título<input value={day.title} onChange={(event) => update({ title: event.target.value })} placeholder="Salar de Uyuni e Isla Incahuasi" /></label>
                  <label>Noche en (opcional)<input value={day.overnight} onChange={(event) => update({ overnight: event.target.value })} placeholder="Hotel de sal" /></label>
                </div>
                <label>Qué se hace<textarea value={day.description} onChange={(event) => update({ description: event.target.value })} /></label>
                <label>Paradas (una por línea: Nombre | latitud | longitud)<textarea value={day.stops} onChange={(event) => update({ stops: event.target.value })} placeholder={"Cementerio de Trenes | -20.4806 | -66.8361"} /></label>
                <button type="button" className="admin-action-link" onClick={() => setDays(days.filter((_, i) => i !== index))}><Trash2 size={15} /> Quitar día</button>
              </div>
            );
          })}
          <button type="button" className="admin-action-link" onClick={() => setDays([...days, { key: `day-${Date.now()}`, title: "", description: "", overnight: "", stops: "" }])}><Plus size={15} /> Añadir día</button>
        </fieldset>
      )}

      <fieldset>
        <legend>Condiciones</legend>
        <SectionHelp>Escríbelas con las palabras del acuerdo con el socio. El viajero las lee antes de reservar.</SectionHelp>
        <label>Condiciones de reserva<textarea value={form.bookingConditions} onChange={(event) => set("bookingConditions", event.target.value)} placeholder="Ej. Se requiere un anticipo del 50 %. Pagos en efectivo, QR o transferencia." /><Hint>Anticipo, formas de pago, documentos y cambios.</Hint></label>
        <label>Política de cancelación<textarea value={form.cancellationPolicy} onChange={(event) => set("cancellationPolicy", event.target.value)} placeholder="Ej. Cancelación gratis hasta 48 horas antes. Después se cobra la primera noche." /><Hint>Hasta cuándo se cancela gratis y qué se cobra después.</Hint></label>
      </fieldset>

      <fieldset>
        <legend>Ubicación</legend>
        <SectionHelp>Obligatoria para alojamientos: toca el mapa para poner el pin. El viajero ve el mapa, la dirección y un botón para abrir Google Maps.</SectionHelp>
        <div className="admin-form-grid">
          <label>Dirección o referencia<input value={form.address} onChange={(event) => set("address", event.target.value)} placeholder="Ej. Av. Ingavi N.º 250, Roboré" /><Hint>Calle y número, o una referencia clara.</Hint></label>
          <label>Distancia al centro<input value={form.locationNote} onChange={(event) => set("locationNote", event.target.value)} placeholder="A 15 min a pie del centro" /><Hint>Se muestra destacado junto al mapa.</Hint></label>
        </div>
        <div className="map-picker-field"><LocationPicker latitude={form.latitude} longitude={form.longitude} onChange={(latitude, longitude) => setForm((current) => ({ ...current, latitude, longitude }))} /></div>
        <div className="admin-form-grid">
          <label><span>Latitud<Req /></span><input type="number" step="any" value={form.latitude} onChange={(event) => set("latitude", event.target.value)} /></label>
          <label><span>Longitud<Req /></span><input type="number" step="any" value={form.longitude} onChange={(event) => set("longitude", event.target.value)} /></label>
        </div>
        <div className="map-hint"><MapPin size={17} /> El pin del mapa actualiza estas coordenadas. También puedes pegarlas desde Google Maps (clic derecho sobre el lugar → copiar coordenadas).</div>
        <p className="field-label">Lugares turísticos cercanos (tiempo aproximado)</p>
        <Hint>Plaza, atractivos, terminal, bancos... con minutos aproximados y si es a pie o en auto.</Hint>
        {nearby.map((place, index) => (
          <div className="extra-row nearby-row" key={place.key}>
            <input value={place.name} placeholder="Ej. Plaza 25 de Mayo" onChange={(event) => setNearby(nearby.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))} />
            <input value={place.minutes} inputMode="numeric" placeholder="min" onChange={(event) => setNearby(nearby.map((item, i) => (i === index ? { ...item, minutes: event.target.value } : item)))} />
            <select value={place.mode} onChange={(event) => setNearby(nearby.map((item, i) => (i === index ? { ...item, mode: event.target.value === "walk" ? "walk" : "car" } : item)))}><option value="walk">a pie</option><option value="car">en auto</option></select>
            <button type="button" aria-label="Quitar" onClick={() => setNearby(nearby.filter((_, i) => i !== index))}><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" className="admin-action-link" onClick={() => setNearby([...nearby, { key: `nearby-${Date.now()}`, name: "", minutes: "", mode: "walk" }])}><Plus size={15} /> Añadir lugar cercano</button>
      </fieldset>

      <fieldset>
        <legend>Confianza</legend>
        <SectionHelp>Señales que dan seguridad al viajero. Copia solo datos reales y comprobados.</SectionHelp>
        {ids.wasSample && <label className="check-row"><input type="checkbox" checked={form.sample} onChange={(event) => set("sample", event.target.checked)} /> Oferta de ejemplo (se muestra con la etiqueta «Ejemplo» y no se puede reservar). Desmárcala si la conviertes en una oferta real.</label>}
        <label className="check-row"><input type="checkbox" checked={form.verified} onChange={(event) => set("verified", event.target.checked)} /> Verificado por Tripya (identidad, ubicación, fotos, servicios y condiciones comprobados)</label>
        <label>Qué verificamos (visible para el cliente)<input value={form.verificationSummary} onChange={(event) => set("verificationSummary", event.target.value)} placeholder="Ej. Visitado en persona el 12/10/2026. Fotos tomadas por Tripya." /><Hint>Aparece junto al sello «Verificado» si lo marcas.</Hint></label>
        <div className="admin-form-grid three">
          <label>Valoración en Google (0-5)<input inputMode="decimal" value={form.googleRating} onChange={(event) => set("googleRating", event.target.value)} placeholder="4.5" /></label>
          <label>Nº de opiniones en Google<input type="number" min={0} value={form.googleReviewCount} onChange={(event) => set("googleReviewCount", event.target.value)} /></label>
          <label>Enlace a Google Maps<input type="url" value={form.googleMapsUrl} onChange={(event) => set("googleMapsUrl", event.target.value)} placeholder="https://maps.app.goo.gl/..." /></label>
        </div>
        <div className="admin-form-grid three">
          <label>Nota en TripAdvisor (0-5)<input inputMode="decimal" value={form.tripadvisorRating} onChange={(event) => set("tripadvisorRating", event.target.value)} placeholder="4.5" /></label>
          <label>Nº de comentarios en TripAdvisor<input type="number" min={0} value={form.tripadvisorReviewCount} onChange={(event) => set("tripadvisorReviewCount", event.target.value)} placeholder="800" /></label>
          <label>Enlace a TripAdvisor<input type="url" value={form.tripadvisorUrl} onChange={(event) => set("tripadvisorUrl", event.target.value)} placeholder="https://www.tripadvisor.com/..." /></label>
        </div>
        <Hint>Copia la nota real de las fichas de Google Maps y TripAdvisor. No inventes valoraciones. La nota de TripAdvisor se muestra en un cuadrado junto al título («4,5 / 5 · 800 comentarios»); si la dejas vacía, no aparece.</Hint>
      </fieldset>

      <fieldset>
        <legend>Socio (empresa o dueño del alojamiento · no se publica)</legend>
        <SectionHelp>Quién está detrás del alojamiento. Sirve para el contacto y los pagos; el viajero no ve estos datos.</SectionHelp>
        <label>Socio<select value={partnerChoice} onChange={(event) => setPartnerChoice(event.target.value)}>
          <option value="new">+ Registrar un socio nuevo</option>
          {partners.map((partner) => <option key={partner.id} value={partner.id}>{partner.trade_name}{partner.city ? ` · ${partner.city}` : ""}</option>)}
        </select><small>Sus datos de contacto se editan en la pestaña «Socios».</small></label>
        {partnerChoice === "new" && (
          <div className="admin-form-grid three">
            <label>Nombre del negocio<input value={form.providerName} onChange={(event) => set("providerName", event.target.value)} placeholder={form.title} /><Hint>Nombre con el que trabajamos con él. Vacío = se usa el título.</Hint></label>
            <label>Email<input type="email" value={form.providerEmail} onChange={(event) => set("providerEmail", event.target.value)} placeholder="reservas@hotel.com" /><Hint>Para contactarlo y darle acceso a su panel (pestaña «Socios»).</Hint></label>
            <label>Teléfono / WhatsApp<input value={form.providerPhone} onChange={(event) => set("providerPhone", event.target.value)} placeholder="+591 7..." /><Hint>Con código de país.</Hint></label>
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend>Fotos ({media.length + newFiles.length}/{MAX_IMAGES}) · la primera es la portada<Req /></legend>
        <SectionHelp>Al menos 1 foto, hasta {MAX_IMAGES} (JPG, PNG o WebP; se optimizan solas). La primera es la portada de la tarjeta y de la ficha: ordénalas con las flechas. Usa fotos propias del alojamiento con autorización del socio.</SectionHelp>
        <div className="admin-photos editable">
          {media.map((item, index) => item.public_url && (
            <figure key={item.id}>
              <Image src={item.public_url} alt="" width={160} height={120} unoptimized />
              <figcaption>
                <button type="button" onClick={() => moveMedia(index, -1)} aria-label="Mover antes">←</button>
                <button type="button" onClick={() => moveMedia(index, 1)} aria-label="Mover después">→</button>
                <button type="button" aria-label="Eliminar" onClick={() => { setRemovedMedia([...removedMedia, item]); setMedia(media.filter((other) => other.id !== item.id)); }}><Trash2 size={14} /></button>
              </figcaption>
            </figure>
          ))}
          {newFiles.map((file, index) => (
            <figure key={`${file.name}-${index}`} className="pending">
              <span>{file.name}</span>
              <figcaption><button type="button" aria-label="Quitar" onClick={() => setNewFiles(newFiles.filter((_, i) => i !== index))}><Trash2 size={14} /></button></figcaption>
            </figure>
          ))}
        </div>
        {media.length + newFiles.length < MAX_IMAGES && <label className="upload-box"><ImagePlus size={20} /> Añadir fotos (se optimizan automáticamente)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => { void addFiles(event.target.files); event.target.value = ""; }} /></label>}
      </fieldset>

      <fieldset>
        <legend>Traducciones (opcional)</legend>
        <SectionHelp>Si las dejas vacías, la oferta se muestra en español en /en y /fr.</SectionHelp>
        <div className="admin-form-grid">
          <label>Título en inglés<input value={form.enTitle} onChange={(event) => set("enTitle", event.target.value)} /></label>
          <label>Título en francés<input value={form.frTitle} onChange={(event) => set("frTitle", event.target.value)} /></label>
        </div>
        <div className="admin-form-grid">
          <label>Descripción en inglés<textarea value={form.enDescription} onChange={(event) => set("enDescription", event.target.value)} /></label>
          <label>Descripción en francés<textarea value={form.frDescription} onChange={(event) => set("frDescription", event.target.value)} /></label>
        </div>
      </fieldset>

      <button className="dark-button form-button" disabled={saving}><Save size={16} /> {saving ? "Guardando..." : "Guardar oferta"}</button>
    </form>
  );
}

/** Help text under a field: what to write and where the traveler sees it. */
function Hint({ children }: { children: ReactNode }) {
  return <small className="field-hint">{children}</small>;
}

/** Marks a required field. */
function Req() {
  return <span className="req" aria-hidden="true"> *</span>;
}

/** Short explanation at the top of a form section. */
function SectionHelp({ children }: { children: ReactNode }) {
  return <p className="section-help">{children}</p>;
}
