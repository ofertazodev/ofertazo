"use client";

import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapPoint = { id: string; name: string; latitude: number; longitude: number; subtitle: string; tone: "ok" | "talk" | "wait" | "draft" | "no" };

const icon = (tone: MapPoint["tone"]) => L.divIcon({ className: "portfolio-pin-wrap", html: `<span class="portfolio-pin ${tone}"></span>`, iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -24] });

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView([points[0].latitude, points[0].longitude], 13);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((point) => [point.latitude, point.longitude])), { padding: [40, 40], maxZoom: 13 });
  }, [map, points]);
  return null;
}

/** Map of the partner's properties (only the ones with a pin set in "Datos"). */
export default function PortfolioMap({ points, onOpen }: { points: MapPoint[]; onOpen: (id: string) => void }) {
  return (
    <MapContainer center={[-16.5, -64.5]} zoom={5} scrollWheelZoom={false} className="portfolio-map">
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitBounds points={points} />
      {points.map((point) => (
        <Marker key={point.id} position={[point.latitude, point.longitude]} icon={icon(point.tone)}>
          <Popup>
            <strong>{point.name}</strong><br />
            <small>{point.subtitle}</small><br />
            <button type="button" className="text-link" onClick={() => onOpen(point.id)}>Abrir</button>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
