'use client';

import { useEffect, useMemo } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function workerPinIcon(arrived: boolean) {
  return L.divIcon({
    html: `<span class="inline-flex items-center justify-center rounded-full shadow-lg ${
      arrived
        ? 'bg-emerald-600 ring-4 ring-emerald-500/30'
        : 'bg-primary ring-4 ring-primary/30'
    } text-white" style="width:36px;height:36px;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M2 12h4"/><path d="M18 12h4"/></svg></span>`,
    className: 'border-0 bg-transparent',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function destinationPinIcon() {
  return L.divIcon({
    html: `<span class="inline-flex items-center justify-center rounded-full bg-slate-900 text-white shadow-lg ring-4 ring-slate-900/20" style="width:34px;height:34px;"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></span>`,
    className: 'border-0 bg-transparent',
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  });
}

function FitTrackingBounds({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 15);
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
  }, [map, points]);

  return null;
}

export interface LiveTrackingMapProps {
  workerLat?: number | null;
  workerLng?: number | null;
  serviceLat?: number | null;
  serviceLng?: number | null;
  workerName?: string;
  arrived?: boolean;
  className?: string;
}

export function LiveTrackingMap({
  workerLat,
  workerLng,
  serviceLat,
  serviceLng,
  workerName = 'Professional',
  arrived = false,
  className = 'h-64 w-full',
}: LiveTrackingMapProps) {
  const workerPos = useMemo<[number, number] | null>(
    () =>
      workerLat != null && workerLng != null ? [workerLat, workerLng] : null,
    [workerLat, workerLng],
  );
  const servicePos = useMemo<[number, number] | null>(
    () =>
      serviceLat != null && serviceLng != null
        ? [serviceLat, serviceLng]
        : null,
    [serviceLat, serviceLng],
  );

  const points = useMemo<[number, number][]>(() => {
    const list: [number, number][] = [];
    if (workerPos) list.push(workerPos);
    if (servicePos) list.push(servicePos);
    return list;
  }, [workerPos, servicePos]);

  const center = points[0] ?? [20.5937, 78.9629];

  if (points.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground ${className}`}
      >
        <p className="font-medium text-foreground">
          Waiting for live GPS coordinates
        </p>
        <p className="mt-1 text-xs">
          Location will appear on the map as soon as the professional shares
          their GPS signal.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-xl border border-border ${className}`}
    >
      <MapContainer
        center={center}
        zoom={14}
        className="h-full w-full"
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitTrackingBounds points={points} />
        {workerPos && (
          <Marker position={workerPos} icon={workerPinIcon(arrived)}>
            <Popup>
              {arrived ? `${workerName} (Arrived)` : `${workerName} (Live)`}
            </Popup>
          </Marker>
        )}
        {servicePos && (
          <Marker position={servicePos} icon={destinationPinIcon()}>
            <Popup>Service location</Popup>
          </Marker>
        )}
        {workerPos && servicePos && (
          <Polyline
            positions={[workerPos, servicePos]}
            pathOptions={{
              color: '#4f46e5',
              weight: 3,
              dashArray: '6 8',
              opacity: 0.75,
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
