"use client";

import { FormEvent, useMemo, useState } from "react";
import { ArrowRight, Handshake, Info } from "lucide-react";
import { Modal } from "@/components/site/Modal";
import { effectivePrice, formatBs, inputToMinor, lowestPrice, minorToInput, partnerError, type PartnerListing, type PartnerProposal, type PartnerUnit, type PricingUnit } from "@/lib/partner";
import { supabase } from "@/lib/supabase-browser";
import { PartnerLlama } from "./PartnerLlama";

type Row = { roomType: string | null; label: string; rooms: number; available: number; regular: string; offered: string; unit: PricingUnit; include: boolean };

const UNIT_LABEL: Record<PricingUnit, string> = { per_night: "por noche", per_person: "por persona", per_stay: "por estadía / paquete" };

type Props = {
  listing: PartnerListing;
  units: PartnerUnit[];
  /** Last proposal: its prices, dates and perks are pre-filled (e.g. answering a counter-offer). */
  previous?: PartnerProposal | null;
  /** Offer only this room type (one click from a room). Undefined = every room type. */
  onlyRoomType?: string | null;
  onClose: () => void;
  onSent: () => void;
};

/** "¡Negociemos!": the partner proposes its best price, dates and perks. Its normal prices come pre-filled from the portfolio. */
export function NegotiationModal({ listing, units, previous, onlyRoomType, onClose, onSent }: Props) {
  const initialRows = useMemo<Row[]>(() => {
    const previousPrice = (roomType: string | null) => {
      const item = previous?.partner_proposal_items.find((candidate) => candidate.room_type === roomType);
      return item ? minorToInput(effectivePrice(item)) : "";
    };
    if (listing.kind === "hotel") {
      const types = new Map<string, PartnerUnit[]>();
      for (const unit of units) if (unit.room_type) types.set(unit.room_type, [...(types.get(unit.room_type) ?? []), unit]);
      return [...types.entries()].map(([type, rooms]) => ({
        roomType: type, label: `Habitación ${type}`, rooms: rooms.length, available: rooms.filter((room) => room.is_available).length,
        regular: minorToInput(lowestPrice(rooms)), offered: previousPrice(type), unit: "per_night",
        include: onlyRoomType === undefined ? rooms.some((room) => room.is_available) : type === onlyRoomType
      }));
    }
    if (listing.kind === "apartment") {
      return [{ roomType: null, label: "Alojamiento completo", rooms: 1, available: units.filter((unit) => unit.is_available).length, regular: minorToInput(lowestPrice(units)), offered: previousPrice(null), unit: "per_night", include: true }];
    }
    return [{ roomType: null, label: listing.name, rooms: 1, available: 1, regular: "", offered: previousPrice(null), unit: "per_person", include: true }];
  }, [listing, units, previous, onlyRoomType]);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [validFrom, setValidFrom] = useState(previous?.valid_from ?? "");
  const [validTo, setValidTo] = useState(previous?.valid_to ?? "");
  const [benefits, setBenefits] = useState(previous?.benefits ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const untyped = listing.kind === "hotel" ? units.filter((unit) => !unit.room_type).length : 0;

  const update = (index: number, patch: Partial<Row>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (rows.length === 0) { setError("Primero indica el tipo de tus habitaciones."); return; }
    const items = rows.filter((row) => row.include).map((row) => ({ room_type: row.roomType, regular_price_minor: inputToMinor(row.regular), offered_price_minor: inputToMinor(row.offered), pricing_unit: row.unit }));
    if (items.length === 0) { setError("Marca al menos una habitación para ofrecer."); return; }
    if (items.some((item) => !item.regular_price_minor || !item.offered_price_minor)) { setError("Completa tu precio normal y el precio para Tripya (solo números, ej. 350 o 350.50)."); return; }
    if (items.some((item) => (item.offered_price_minor ?? 0) > (item.regular_price_minor ?? 0))) { setError("El precio para Tripya no puede ser mayor que tu precio normal."); return; }
    if (validFrom && validTo && validTo < validFrom) { setError("La fecha de fin debe ser posterior a la de inicio."); return; }
    setBusy(true); setError("");
    const { error: rpcError } = await supabase.rpc("submit_partner_proposal", {
      p_listing_id: listing.id, p_items: items, p_valid_from: validFrom || null, p_valid_to: validTo || null, p_benefits: benefits.trim(), p_notes: notes.trim()
    });
    setBusy(false);
    if (rpcError) { setError(partnerError(rpcError.message)); return; }
    setDone(true);
  }

  if (done) return (
    <Modal title="Oferta enviada" onClose={() => { onSent(); onClose(); }} className="negotiation-modal" closeLabel="Cerrar">
      <div className="negotiation-done">
        <PartnerLlama variant="business" size="lg" message={<><strong>¡Trato en marcha!</strong> Recibimos tu oferta. La revisamos y te respondemos aquí mismo.</>} />
        <p className="muted">Si la oferta nos convence la publicamos; si no, te escribimos en el chat de tu panel para negociar.</p>
        <button className="dark-button cta" onClick={() => { onSent(); onClose(); }}>Volver a mi panel <ArrowRight size={17} /></button>
      </div>
    </Modal>
  );

  return (
    <Modal title="Negociemos" onClose={onClose} className="negotiation-modal" closeLabel="Cerrar">
      <PartnerLlama variant="business" size="lg" message={<><strong>¡Negociemos!</strong> ¿Cuál es el mejor precio que nos puedes dar?</>} />
      <div className="negotiation-note"><Info size={18} /><p>Esto es una <strong>propuesta de negociación</strong>, no se publica automáticamente. El equipo de Tripya la revisa: si nos parece buena la publicamos al momento; si no, abrimos una negociación contigo por el chat de tu panel.</p></div>
      {untyped > 0 && <p className="form-message">Tienes {untyped} habitaciones sin tipo: no entran en esta oferta. Puedes completarlas antes de enviar.</p>}

      <form className="negotiation-form" onSubmit={submit}>
        <p className="field-label"><Handshake size={16} /> Tus precios</p>
        {rows.map((row, index) => {
          const regular = inputToMinor(row.regular);
          const offered = inputToMinor(row.offered);
          const pct = regular && offered && offered <= regular ? Math.round((1 - offered / regular) * 100) : null;
          return (
            <div className={`price-row ${row.include ? "" : "excluded"}`} key={row.label}>
              <div className="price-row-head">
                {listing.kind === "hotel"
                  ? <label className="price-row-include"><input type="checkbox" checked={row.include} onChange={(event) => update(index, { include: event.target.checked })} /> <strong>{row.label}</strong></label>
                  : <strong>{row.label}</strong>}
                {listing.kind === "hotel" && <small>{row.available} de {row.rooms} {row.rooms === 1 ? "habitación disponible" : "habitaciones disponibles"}</small>}
                {listing.kind === "apartment" && row.available === 0 && <small className="warn">Marcado como no disponible</small>}
                {listing.kind === "package"
                  ? <select value={row.unit} onChange={(event) => update(index, { unit: event.target.value as PricingUnit })} aria-label="El precio es"><option value="per_person">por persona</option><option value="per_stay">por paquete completo</option></select>
                  : <small>{UNIT_LABEL[row.unit]}</small>}
              </div>
              {row.include && <div className="price-row-fields">
                <label>Tu precio normal (Bs)<input inputMode="decimal" required value={row.regular} onChange={(event) => update(index, { regular: event.target.value })} placeholder="400" /></label>
                <label>Tu mejor precio para Tripya (Bs)<input inputMode="decimal" required value={row.offered} onChange={(event) => update(index, { offered: event.target.value })} placeholder="320" /></label>
                <span className={`price-row-pct ${pct ? "on" : ""}`}>{pct !== null ? `-${pct}%` : "—"}{offered ? <small>{formatBs(offered)}</small> : null}</span>
              </div>}
            </div>
          );
        })}

        <div className="partner-grid">
          <label className="partner-field">Oferta válida desde<input type="date" value={validFrom} onChange={(event) => setValidFrom(event.target.value)} /></label>
          <label className="partner-field">Oferta válida hasta<input type="date" value={validTo} min={validFrom || undefined} onChange={(event) => setValidTo(event.target.value)} /></label>
        </div>
        <label className="partner-field">¿Ofrecerás algo especial a los clientes de Tripya? (uno por línea)
          <textarea rows={3} maxLength={2000} value={benefits} onChange={(event) => setBenefits(event.target.value)} placeholder={"Bebida de bienvenida\nLate check-out\nDesayuno incluido"} />
        </label>
        <label className="partner-field">Algo más que quieras decirnos (opcional)
          <textarea rows={2} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Temporadas, fechas sin disponibilidad, condiciones..." />
        </label>
        {error && <p className="form-message" role="alert">{error}</p>}
        <div className="partner-actions">
          <button type="button" className="ghost-button outlined" onClick={onClose}>Cancelar</button>
          <button className="dark-button cta" disabled={busy}>{busy ? "Enviando..." : "Enviar mi oferta a Tripya"} <ArrowRight size={17} /></button>
        </div>
      </form>
    </Modal>
  );
}
