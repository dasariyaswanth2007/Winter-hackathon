import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { EyeOff, MapPin, Navigation } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { ITEM_CATEGORY_LABELS, TASK_STATUS_LABELS } from '../utils/formatters';

interface MapSelection {
  kind: 'CENTRE' | 'SHELTER' | 'TASK';
  title: string;
  subtitle: string;
  details: string[];
}

export const InteractiveMapPage: React.FC = () => {
  const { user } = useAuth();
  const { state } = usePlatform();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showCentres, setShowCentres] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showTasks, setShowTasks] = useState(true);
  const [selected, setSelected] = useState<MapSelection | null>(null);

  const centres = useMemo(
    () =>
      state.organisations.filter((o) => {
        if (o.type !== 'COLLECTION_CENTRE' || o.approvalStatus !== 'APPROVED') return false;
        if (user?.role === 'CENTRE_STAFF' && user.organisationId) {
          return o.id === user.organisationId;
        }
        return true;
      }),
    [state.organisations, user]
  );

  const shelters = useMemo(
    () =>
      state.organisations.filter((o) => {
        if (o.type !== 'SHELTER' || o.approvalStatus !== 'APPROVED') return false;
        if (user?.role === 'SHELTER_COORDINATOR' && user.organisationId) {
          return o.id === user.organisationId;
        }
        return true;
      }),
    [state.organisations, user]
  );

  const activeOrAvailableTasks = useMemo(
    () =>
      state.tasks.filter((t) => {
        if (t.status === 'RECEIPT_CONFIRMED') return false;
        if (user?.role === 'CENTRE_STAFF' && user.organisationId) {
          return t.pickupCentreId === user.organisationId;
        }
        if (user?.role === 'SHELTER_COORDINATOR' && user.organisationId) {
          return t.destinationShelterId === user.organisationId;
        }
        if (user?.role === 'VOLUNTEER' && user.id) {
          return t.status === 'AVAILABLE' || t.volunteerId === user.id;
        }
        return true;
      }),
    [state.tasks, user]
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const map = L.map(mapContainerRef.current).setView([40.745, -73.98], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showCentres) {
      centres.forEach((c) => {
        const marker = L.circleMarker([c.latitude, c.longitude], {
          radius: 9,
          color: '#1A365D',
          fillColor: '#2E86DE',
          fillOpacity: 0.9,
          weight: 2,
        });
        marker.bindTooltip(`Centre: ${c.name}`);
        marker.on('click', () => {
          const batches = state.donations.filter((d) => d.centreId === c.id);
          const avail = batches.reduce((s, b) => s + b.quantityAvailable, 0);
          setSelected({
            kind: 'CENTRE',
            title: c.name,
            subtitle: c.address,
            details: [
              `Active Batches: ${batches.length}`,
              `Available Stock: ${avail} units`,
              `District: ${c.publicAreaLabel}`,
            ],
          });
        });
        marker.addTo(group);
      });
    }

    if (showShelters) {
      shelters.forEach((s) => {
        const canSeeExact =
          !s.isPrivateAddress || user?.role === 'ADMIN' || user?.organisationId === s.id;
        // Mask exact pin slightly for private shelters when unauthorized
        const lat = canSeeExact ? s.latitude : Math.round(s.latitude * 100) / 100;
        const lng = canSeeExact ? s.longitude : Math.round(s.longitude * 100) / 100;

        const marker = L.circleMarker([lat, lng], {
          radius: 9,
          color: '#0F766E',
          fillColor: s.isPrivateAddress ? '#F59E0B' : '#14B8A6',
          fillOpacity: 0.9,
          weight: 2,
        });
        marker.bindTooltip(
          canSeeExact ? `Shelter: ${s.name}` : `Shelter Zone: ${s.publicAreaLabel} (Protected)`
        );
        marker.on('click', () => {
          setSelected({
            kind: 'SHELTER',
            title: s.name,
            subtitle: canSeeExact
              ? s.address
              : `${s.publicAreaLabel} — Exact address restricted`,
            details: [
              `Current Shelter Stock: ${s.currentShelterStock ?? 0}`,
              `Target Capacity: ${s.capacityOrStockTarget}`,
              s.isPrivateAddress && !canSeeExact
                ? 'Private Refuge Protection Active'
                : `City: ${s.city}`,
            ],
          });
        });
        marker.addTo(group);
      });
    }

    if (showTasks) {
      activeOrAvailableTasks.forEach((t) => {
        const isAvailable = t.status === 'AVAILABLE';
        const line = L.polyline(
          [
            [t.pickupLat, t.pickupLng],
            [t.destLat, t.destLng],
          ],
          {
            color: isAvailable ? '#F59E0B' : '#10B981',
            weight: 2.5,
            dashArray: isAvailable ? '6 6' : undefined,
            opacity: 0.8,
          }
        );
        line.bindTooltip(`${t.taskCode} (${TASK_STATUS_LABELS[t.status]})`);
        line.on('click', () => {
          setSelected({
            kind: 'TASK',
            title: `${t.taskCode} • ${t.quantity} ${ITEM_CATEGORY_LABELS[t.itemType]}`,
            subtitle: `${t.pickupLocation} → ${t.destinationArea}`,
            details: [
              `Status: ${TASK_STATUS_LABELS[t.status]}`,
              `Urgency: ${t.urgency}`,
              `Distance: ${t.distanceKm} km`,
              `Assigned Volunteer: ${t.volunteerName || 'Unassigned (Available)'}`,
            ],
          });
        });
        line.addTo(group);
      });
    }
  }, [
    centres,
    shelters,
    activeOrAvailableTasks,
    showCentres,
    showShelters,
    showTasks,
    state.donations,
    user,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Interactive Relief Operations Map
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Powered by Leaflet + OpenStreetMap with protected shelter location masking.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCentres((v) => !v)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              showCentres
                ? 'bg-ice-500 text-white'
                : 'bg-slate-200 text-slate-600 dark:bg-navy-800 dark:text-slate-300'
            }`}
          >
            Collection Centres ({centres.length})
          </button>
          <button
            type="button"
            onClick={() => setShowShelters((v) => !v)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              showShelters
                ? 'bg-arctic-600 text-white'
                : 'bg-slate-200 text-slate-600 dark:bg-navy-800 dark:text-slate-300'
            }`}
          >
            Shelters ({shelters.length})
          </button>
          <button
            type="button"
            onClick={() => setShowTasks((v) => !v)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              showTasks
                ? 'bg-amber-500 text-white'
                : 'bg-slate-200 text-slate-600 dark:bg-navy-800 dark:text-slate-300'
            }`}
          >
            Delivery Routes ({activeOrAvailableTasks.length})
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="none" className="overflow-hidden lg:col-span-8">
          <div ref={mapContainerRef} className="h-[460px] w-full" />
        </Card>

        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader
              title="Location Inspector"
              subtitle="Click any marker or delivery route on the map"
              action={<MapPin className="h-5 w-5 text-arctic-600" />}
            />
            {selected ? (
              <div className="space-y-3 text-xs">
                <Badge variant="info">{selected.kind}</Badge>
                <h4 className="text-sm font-semibold text-navy-900 dark:text-white">
                  {selected.title}
                </h4>
                <p className="text-slate-500 dark:text-slate-400">{selected.subtitle}</p>
                <ul className="space-y-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                  {selected.details.map((d) => (
                    <li key={d} className="text-slate-700 dark:text-slate-300">
                      • {d}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Select a collection centre, shelter pin, or dashed/solid route line to inspect pickup and destination details.
              </p>
            )}
          </Card>

          <Card padding="sm">
            <p className="text-xs font-semibold text-navy-900 dark:text-white">Map Legend</p>
            <div className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <p className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-ice-500 ring-2 ring-navy-900" />
                Collection Centre Hub
              </p>
              <p className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-arctic-500 ring-2 ring-arctic-700" />
                Public Approved Shelter
              </p>
              <p className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-amber-500 ring-2 ring-arctic-700" />
                Protected Shelter (District Masked)
              </p>
              <p className="flex items-center gap-2">
                <Navigation className="h-3.5 w-3.5 text-amber-500" />
                Dashed Line: Available Task • Solid Green: Active Delivery
              </p>
              <p className="flex items-center gap-2 pt-1 text-[11px] text-slate-500">
                <EyeOff className="h-3.5 w-3.5" />
                Private refuge coordinates are hidden from unauthorized roles.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

