import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, Navigation, Layers, MapPin, X, ChevronLeft, Route, Eye, Loader2, ArrowLeft } from 'lucide-react';
import { CemeteryPlot, DeceasedRecord } from '../types';
import { getCemeteryPlots } from '../services/api';
import { StreetViewModal } from './StreetViewModal';
import { searchTokenlessStreetView, StreetViewPhoto } from '../services/streetView';
import { searchNearestMapillary, getMapillaryToken, MapillaryImage } from '../services/mapillary';

// Philippines Geographic Center fallback coordinates
const DEFAULT_CEMETERY_COORDS: [number, number] = [12.8797, 121.7740];
const STREET_TILES = 'https://tile.openstreetmap.de/{z}/{x}/{y}.png';
const STREET_TILES_BACKUP = 'https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png';
const SATELLITE_TILES = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';

// Cemetery Road & Pathway Network Graph (for offline & internal campus routing)
interface CemeteryRoadNode {
  id: string;
  lat: number;
  lng: number;
  neighbors: string[];
}

const CEMETERY_ROAD_GRAPH: CemeteryRoadNode[] = [
  { id: 'highway_access', lat: 9.12320, lng: 125.53320, neighbors: ['cemetery_gate'] },
  { id: 'cemetery_gate', lat: 9.12412, lng: 125.53370, neighbors: ['highway_access', 'main_avenue', 'west_path'] },
  { id: 'main_avenue', lat: 9.12435, lng: 125.53395, neighbors: ['cemetery_gate', 'central_rotunda'] },
  { id: 'central_rotunda', lat: 9.124501, lng: 125.53412, neighbors: ['main_avenue', 'north_avenue', 'east_crossway', 'south_avenue'] },
  { id: 'north_avenue', lat: 9.12480, lng: 125.53420, neighbors: ['central_rotunda', 'north_walkway'] },
  { id: 'north_walkway', lat: 9.12520, lng: 125.53430, neighbors: ['north_avenue'] },
  { id: 'east_crossway', lat: 9.12455, lng: 125.53455, neighbors: ['central_rotunda', 'east_walkway'] },
  { id: 'east_walkway', lat: 9.12460, lng: 125.53495, neighbors: ['east_crossway'] },
  { id: 'south_avenue', lat: 9.12415, lng: 125.53415, neighbors: ['central_rotunda', 'south_walkway'] },
  { id: 'south_walkway', lat: 9.12375, lng: 125.53420, neighbors: ['south_avenue'] },
  { id: 'west_path', lat: 9.12445, lng: 125.53375, neighbors: ['cemetery_gate', 'west_north_path'] },
  { id: 'west_north_path', lat: 9.12485, lng: 125.53385, neighbors: ['west_path', 'north_avenue'] }
];

function calculateHaversineDistance(p1: [number, number], p2: [number, number]): number {
  const R = 6371000;
  const dLat = ((p2[0] - p1[0]) * Math.PI) / 180;
  const dLng = ((p2[1] - p1[1]) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((p1[0] * Math.PI) / 180) *
      Math.cos((p2[0] * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function findOfflineCemeteryPath(start: [number, number], dest: [number, number]): [number, number][] {
  let closestStart = CEMETERY_ROAD_GRAPH[0];
  let minStartD = Infinity;
  let closestDest = CEMETERY_ROAD_GRAPH[0];
  let minDestD = Infinity;

  for (const node of CEMETERY_ROAD_GRAPH) {
    const dS = calculateHaversineDistance(start, [node.lat, node.lng]);
    if (dS < minStartD) {
      minStartD = dS;
      closestStart = node;
    }
    const dD = calculateHaversineDistance(dest, [node.lat, node.lng]);
    if (dD < minDestD) {
      minDestD = dD;
      closestDest = node;
    }
  }

  const queue: string[][] = [[closestStart.id]];
  const visited = new Set<string>([closestStart.id]);
  let pathIds: string[] = [closestStart.id];

  while (queue.length > 0) {
    const curPath = queue.shift()!;
    const currId = curPath[curPath.length - 1];
    if (currId === closestDest.id) {
      pathIds = curPath;
      break;
    }
    const node = CEMETERY_ROAD_GRAPH.find(n => n.id === currId);
    if (node) {
      for (const neighbor of node.neighbors) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push([...curPath, neighbor]);
        }
      }
    }
  }

  const intermediate: [number, number][] = pathIds.map(id => {
    const n = CEMETERY_ROAD_GRAPH.find(x => x.id === id)!;
    return [n.lat, n.lng];
  });

  return [start, ...intermediate, dest];
}

interface CemeteryMapProps {
  focusedPlotNumber?: string | null;
  targetRecord?: DeceasedRecord | null;
  onSelectPlot?: (plot: CemeteryPlot) => void;
  onBack?: () => void;
}

export const CemeteryMap: React.FC<CemeteryMapProps> = ({
  focusedPlotNumber,
  targetRecord,
  onSelectPlot,
  onBack
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const plotLayersRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const targetLayerRef = useRef<L.LayerGroup | null>(null);

  const [plots, setPlots] = useState<CemeteryPlot[]>([]);
  const [selectedPlot, setSelectedPlot] = useState<CemeteryPlot | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; accuracy: number; label?: string } | null>(null);
  const [distanceMeters, setDistanceMeters] = useState<number | null>(null);
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null);
  const [isRoadPath, setIsRoadPath] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSatellite, setIsSatellite] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Street View State (Mapillary 360° + Open-Source Fallbacks)
  const [isSearchingStreetView, setIsSearchingStreetView] = useState(false);
  const [mapillaryImage, setMapillaryImage] = useState<MapillaryImage | null>(null);
  const [streetViewPhotos, setStreetViewPhotos] = useState<StreetViewPhoto[]>([]);
  const [streetViewModalOpen, setStreetViewModalOpen] = useState(false);
  const [streetViewLocationLabel, setStreetViewLocationLabel] = useState<string>('');
  const [streetViewRadius, setStreetViewRadius] = useState<number>(100);

  const handleOpenStreetView = async () => {
    let lat: number | null = null;
    let lng: number | null = null;
    let label = 'Map Location';

    if (selectedPlot && Number.isFinite(selectedPlot.latitude) && Number.isFinite(selectedPlot.longitude)) {
      lat = selectedPlot.latitude;
      lng = selectedPlot.longitude;
      label = selectedPlot.occupant_name || (selectedPlot.id ? `Plot #${selectedPlot.id}` : 'Memorial Location');
    } else if (targetRecord && Number.isFinite(targetRecord.latitude) && Number.isFinite(targetRecord.longitude)) {
      lat = targetRecord.latitude;
      lng = targetRecord.longitude;
      label = targetRecord.full_name;
    } else if (userLocation) {
      lat = userLocation.lat;
      lng = userLocation.lng;
      label = 'Current GPS Position';
    } else if (mapRef.current) {
      const center = mapRef.current.getCenter();
      lat = center.lat;
      lng = center.lng;
      label = `Map Center (${lat.toFixed(4)}°, ${lng.toFixed(4)}°)`;
    }

    if (lat === null || lng === null) {
      setNotice('Please select a memorial plot or locate your position on the map.');
      return;
    }

    setIsSearchingStreetView(true);
    try {
      const [mapillaryRes, tokenlessRes] = await Promise.allSettled([
        searchNearestMapillary(lat, lng, 250),
        searchTokenlessStreetView(lat, lng, 100)
      ]);

      const mapillaryData = mapillaryRes.status === 'fulfilled' ? mapillaryRes.value : null;
      const tokenlessData = tokenlessRes.status === 'fulfilled' ? tokenlessRes.value : null;

      setMapillaryImage(mapillaryData?.selectedImage || null);
      setStreetViewPhotos(tokenlessData?.photos || []);
      setStreetViewLocationLabel(label);
      setStreetViewRadius(tokenlessData?.radiusUsedMeters || 100);
      setStreetViewModalOpen(true);
    } catch (err: any) {
      setMapillaryImage(null);
      setStreetViewPhotos([]);
      setStreetViewLocationLabel(label);
      setStreetViewRadius(100);
      setStreetViewModalOpen(true);
    } finally {
      setIsSearchingStreetView(false);
    }
  };

  // Helper to place user/calibration marker on map and fly to it
  const placeUserPin = (latitude: number, longitude: number, accuracy: number, label: string) => {
    setUserLocation({
      lat: latitude,
      lng: longitude,
      accuracy,
      label
    });

    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer) return;

    userLayer.clearLayers();

    // Live Pulsing User Location Marker
    const userIcon = L.divIcon({
      className: 'leaflet-user-live-marker',
      html: `
        <div style="position:relative; width:34px; height:34px; display:flex; align-items:center; justify-content:center;">
          <div style="position:absolute; width:32px; height:32px; border-radius:50%; background:rgba(37,99,235,0.22); box-shadow:0 0 10px rgba(37,99,235,0.35); animation:pulse 2s infinite;"></div>
          <div style="position:relative; width:16px; height:16px; border-radius:50%; background:rgba(37,99,235,0.78); border:2.5px solid #ffffff; box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });

    const userMarker = L.marker([latitude, longitude], {
      icon: userIcon,
      zIndexOffset: 1000
    });

    userMarker.bindTooltip(`<strong>${label}</strong>`, {
      direction: 'top',
      offset: [0, -12],
      permanent: true
    });
    userMarker.addTo(userLayer);

    // Accuracy Circle
    L.circle([latitude, longitude], {
      radius: Math.max(accuracy, 5),
      color: '#2563eb',
      weight: 1.5,
      opacity: 0.6,
      fillColor: '#3b82f6',
      fillOpacity: 0.12
    }).addTo(userLayer);

    // Smoothly pan & zoom to target
    map.flyTo([latitude, longitude], 18, {
      animate: true,
      duration: 1.2
    });
  };

  // Initialize Leaflet 2D Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CEMETERY_COORDS,
      zoom: 17,
      minZoom: 3,
      maxZoom: 20,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    plotLayersRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    targetLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Apply Street or Satellite Tiles
    const applyTiles = (satellite: boolean) => {
      if (tileLayerRef.current) {
        map.removeLayer(tileLayerRef.current);
      }
      const url = satellite ? SATELLITE_TILES : STREET_TILES;
      const tileLayer = L.tileLayer(url, {
        maxZoom: 20,
        attribution: satellite ? '© Google' : '© OpenStreetMap'
      });
      tileLayer.on('tileerror', (e: any) => {
        const img = e.tile as HTMLImageElement;
        if (img && !img.dataset.fallback && !satellite) {
          img.dataset.fallback = '1';
          const { z, x, y } = e.coords;
          img.src = STREET_TILES_BACKUP.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
        }
      });
      tileLayer.addTo(map);
      tileLayerRef.current = tileLayer;
    };

    applyTiles(isSatellite);

    // Tap map to manually place pin
    map.on('click', (e: L.LeafletMouseEvent) => {
      placeUserPin(e.latlng.lat, e.latlng.lng, 8, 'Pinned Location');
    });

    // ResizeObserver ensures map adjusts to mobile viewports cleanly
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(mapContainerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      plotLayersRef.current = null;
      userLayerRef.current = null;
      routeLayerRef.current = null;
      targetLayerRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Update tile layer on satellite toggle
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }
    const url = isSatellite ? SATELLITE_TILES : STREET_TILES;
    const tileLayer = L.tileLayer(url, {
      maxZoom: 20,
      attribution: isSatellite ? '© Google' : '© OpenStreetMap'
    });
    tileLayer.addTo(mapRef.current);
    tileLayerRef.current = tileLayer;
  }, [isSatellite]);

  // Fetch cemetery plots from server
  const fetchPlots = async () => {
    try {
      const data = await getCemeteryPlots();
      if (Array.isArray(data) && data.length > 0) {
        setPlots(data);
      }
    } catch (e) {
      console.warn('Could not load plots from server:', e);
    }
  };

  useEffect(() => {
    fetchPlots();
  }, []);

  // Center map on available memorial plots if no specific record target
  useEffect(() => {
    if (plots.length > 0 && !targetRecord && !focusedPlotNumber && mapRef.current) {
      const validPlots = plots.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
      if (validPlots.length > 0) {
        const bounds = L.latLngBounds(validPlots.map(p => [p.latitude, p.longitude]));
        mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 17 });
      }
    }
  }, [plots, targetRecord, focusedPlotNumber]);

  // Render Plot Markers on 2D map
  useEffect(() => {
    const layer = plotLayersRef.current;
    if (!layer || !mapRef.current) return;
    layer.clearLayers();

    const filtered = plots.filter(
      p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude)
    );

    filtered.forEach(p => {
      const isSelected = selectedPlot?.id !== undefined ? selectedPlot.id === p.id : selectedPlot === p;

      // Unified theme color for all plot markers with softened opacity
      const fillColor = 'rgba(37, 99, 235, 0.72)';

      const marker = L.circleMarker([p.latitude, p.longitude], {
        radius: isSelected ? 8 : 5.5,
        color: isSelected ? '#ffffff' : 'rgba(255,255,255,0.7)',
        weight: isSelected ? 2.5 : 1.5,
        fillColor,
        fillOpacity: 0.75
      });

      marker.bindTooltip(
        `<div style="font-family:sans-serif; font-size:11px;">
          <strong>${p.occupant_name || 'Memorial Location'}</strong><br/>
          <span>${p.lifespan || ''}</span>
        </div>`,
        { direction: 'top', offset: [0, -6] }
      );

      marker.on('click', () => {
        setSelectedPlot(p);
        if (onSelectPlot) onSelectPlot(p);
      });

      marker.addTo(layer);
      if (isSelected) marker.bringToFront();
    });
  }, [plots, selectedPlot]);

  // Center on focused plot if provided
  useEffect(() => {
    if (!focusedPlotNumber || plots.length === 0 || !mapRef.current) return;
    const target = plots.find(
      p => String(p.id) === String(focusedPlotNumber) || (p.occupant_name && p.occupant_name.toLowerCase() === String(focusedPlotNumber).toLowerCase())
    );
    if (target && Number.isFinite(target.latitude) && Number.isFinite(target.longitude)) {
      setSelectedPlot(target);
      mapRef.current.flyTo([target.latitude, target.longitude], 19, {
        animate: true,
        duration: 1.2
      });
    }
  }, [focusedPlotNumber, plots]);

  // Handle Target Deceased Record (Get Directions)
  useEffect(() => {
    const map = mapRef.current;
    const targetLayer = targetLayerRef.current;
    if (!map || !targetLayer || !targetRecord) return;

    targetLayer.clearLayers();

    if (Number.isFinite(targetRecord.latitude) && Number.isFinite(targetRecord.longitude)) {
      const targetIcon = L.divIcon({
        className: 'leaflet-target-tomb-marker',
        html: `
          <div style="position:relative; width:38px; height:38px; display:flex; align-items:center; justify-content:center;">
            <div style="position:absolute; width:36px; height:36px; border-radius:50%; background:rgba(239,68,68,0.35); animation:pulse 1.8s infinite;"></div>
            <div style="position:relative; width:20px; height:20px; border-radius:50%; background:#ef4444; border:2.5px solid #ffffff; box-shadow:0 2px 8px rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center;">
              <div style="width:6px; height:6px; border-radius:50%; background:#ffffff;"></div>
            </div>
          </div>
        `,
        iconSize: [38, 38],
        iconAnchor: [19, 19]
      });

      const marker = L.marker([targetRecord.latitude, targetRecord.longitude], {
        icon: targetIcon,
        zIndexOffset: 1200
      });

      marker.bindTooltip(`<strong>${targetRecord.full_name}</strong><br/><span style="font-size:10px;">Resting Place</span>`, {
        direction: 'top',
        offset: [0, -12],
        permanent: true
      });

      marker.addTo(targetLayer);

      // Automatically trigger user location to calculate path from current position
      handleLocateMe();
    }
  }, [targetRecord]);

  // Draw directions route from User Location to Target Deceased Location following exact roads
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();

    if (
      !userLocation ||
      !targetRecord ||
      !Number.isFinite(targetRecord.latitude) ||
      !Number.isFinite(targetRecord.longitude)
    ) {
      setDistanceMeters(null);
      setDurationMinutes(null);
      setIsRoadPath(false);
      return;
    }

    let active = true;
    setIsRouting(true);

    const startLat = userLocation.lat;
    const startLng = userLocation.lng;
    const destLat = targetRecord.latitude;
    const destLng = targetRecord.longitude;

    const renderPath = (
      coords: [number, number][],
      dist: number,
      duration: number,
      isRoad: boolean
    ) => {
      if (!active || !mapRef.current || !routeLayerRef.current) return;
      routeLayerRef.current.clearLayers();

      // Outer road casing for high visibility over all map backgrounds
      L.polyline(coords, {
        color: '#1e3a8a',
        weight: 7,
        opacity: 0.45,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(routeLayerRef.current);

      // Inner exact road navigation line
      L.polyline(coords, {
        color: '#2563eb',
        weight: 4.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(routeLayerRef.current);

      // Directional walking dashes along the road
      L.polyline(coords, {
        color: '#93c5fd',
        weight: 2,
        dashArray: '6, 10',
        opacity: 0.9,
        lineCap: 'round'
      }).addTo(routeLayerRef.current);

      setDistanceMeters(dist);
      setDurationMinutes(duration);
      setIsRoadPath(isRoad);
      setIsRouting(false);

      // Smoothly fit bounds so both user and deceased location are visible with road context
      mapRef.current.fitBounds(coords, {
        padding: [60, 60],
        maxZoom: 18,
        animate: true
      });
    };

    const calculateRoadRoute = async () => {
      // 1. Try OSRM Walking Route (Follows municipal streets, alleys, and walkways)
      try {
        const walkingUrl = `https://router.project-osrm.org/route/v1/walking/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson`;
        const res = await fetch(walkingUrl, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const data = await res.json();
          if (data.routes && data.routes[0]?.geometry?.coordinates?.length > 1) {
            const rawCoords: [number, number][] = data.routes[0].geometry.coordinates.map(
              (c: [number, number]) => [c[1], c[0]]
            );
            const coords: [number, number][] = [
              [startLat, startLng],
              ...rawCoords,
              [destLat, destLng]
            ];
            const dist = Math.round(data.routes[0].distance);
            const dur = Math.max(1, Math.round(data.routes[0].duration / 60));
            renderPath(coords, dist, dur, true);
            return;
          }
        }
      } catch (err) {
        // Continue to driving fallback
      }

      // 2. Try OSRM Driving Route (Follows paved roads and highways)
      try {
        const drivingUrl = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${destLng},${destLat}?overview=full&geometries=geojson`;
        const res = await fetch(drivingUrl, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const data = await res.json();
          if (data.routes && data.routes[0]?.geometry?.coordinates?.length > 1) {
            const rawCoords: [number, number][] = data.routes[0].geometry.coordinates.map(
              (c: [number, number]) => [c[1], c[0]]
            );
            const coords: [number, number][] = [
              [startLat, startLng],
              ...rawCoords,
              [destLat, destLng]
            ];
            const dist = Math.round(data.routes[0].distance);
            const dur = Math.max(1, Math.round(data.routes[0].duration / 60));
            renderPath(coords, dist, dur, true);
            return;
          }
        }
      } catch (err) {
        // Continue to offline campus pathway graph
      }

      // 3. Fallback: Internal Cemetery Pathway & Road Network Graph
      // Connects from user GPS -> cemetery entrance / access road -> central avenue -> walkway -> exact memorial location
      const offlineCoords = findOfflineCemeteryPath([startLat, startLng], [destLat, destLng]);
      let totalDist = 0;
      for (let i = 0; i < offlineCoords.length - 1; i++) {
        totalDist += calculateHaversineDistance(offlineCoords[i], offlineCoords[i + 1]);
      }
      const dist = Math.round(totalDist);
      const dur = Math.max(1, Math.round(dist / 70)); // ~4.2 km/h walking speed
      renderPath(offlineCoords, dist, dur, true);
    };

    calculateRoadRoute();

    return () => {
      active = false;
    };
  }, [userLocation, targetRecord]);

  // Locate Me: Trigger high-accuracy Geolocation
  const handleLocateMe = async () => {
    setIsLocating(true);
    setNotice(null);

    // 1. Try Capacitor Geolocation (Native Android / iOS GPS)
    try {
      const { Geolocation } = await import('@capacitor/geolocation');
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted') {
        await Geolocation.requestPermissions({ permissions: ['location'] });
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      });
      if (pos && pos.coords) {
        placeUserPin(
          pos.coords.latitude,
          pos.coords.longitude,
          Math.round(pos.coords.accuracy || 10),
          'My Location'
        );
        setIsLocating(false);
        return;
      }
    } catch (e: any) {
      console.warn('Native GPS fallback:', e);
    }

    // 2. Standard HTML5 Geolocation fallback
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          setIsLocating(false);
          placeUserPin(
            pos.coords.latitude,
            pos.coords.longitude,
            Math.round(pos.coords.accuracy || 10),
            'My Location'
          );
        },
        err => {
          setIsLocating(false);
          setNotice(`Could not detect live GPS (${err.message}). Centered at Cemetery.`);
          placeUserPin(DEFAULT_CEMETERY_COORDS[0], DEFAULT_CEMETERY_COORDS[1], 25, 'Cemetery Grounds');
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    } else {
      setIsLocating(false);
      setNotice('GPS is not supported on this device.');
      placeUserPin(DEFAULT_CEMETERY_COORDS[0], DEFAULT_CEMETERY_COORDS[1], 25, 'Cemetery Grounds');
    }
  };

  return (
    <div className="pb-24 pt-2 px-3 max-w-lg mx-auto flex flex-col h-[calc(100vh-125px)]">
      {/* Notice Banner */}
      {notice && (
        <div className="p-2.5 mb-2 rounded-xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/30 text-[11px] text-blue-700 dark:text-[#60a5fa] flex items-start justify-between gap-2 animate-in fade-in">
          <div className="flex items-start gap-1.5 leading-tight">
            <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6] shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="text-slate-400 hover:text-slate-700 dark:text-[#9b9a97] dark:hover:text-white p-0.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dedicated Top App Bar / Header Bar strictly ABOVE the Map Viewport */}
      <div className="shrink-0 mb-2 px-3 py-2 rounded-2xl bg-white/95 dark:bg-[#202022]/95 backdrop-blur-md shadow-xs flex items-center justify-between gap-2.5 select-none">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white transition-colors cursor-pointer shrink-0"
              title="Return to Search"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs font-bold text-slate-900 dark:text-white truncate leading-tight">
                {targetRecord ? targetRecord.full_name : 'Cemetery Map & Navigation'}
              </h2>
              {targetRecord && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300">
                  <Route className="w-2.5 h-2.5" />
                  <span>Road Path</span>
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate leading-tight mt-0.5">
              {targetRecord
                ? `${targetRecord.cemetery_name || 'Philippine Memorial Park'}${targetRecord.id ? ` • Record #${targetRecord.id}` : ''}`
                : 'Philippine Memorial Registry & Geospatial Coordinates'}
            </p>
          </div>
        </div>

        {/* Right side controls: Telemetry or Street View button */}
        <div className="flex items-center gap-1.5 shrink-0">
          {distanceMeters !== null && (
            <div className="flex flex-col items-end">
              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-[10px] font-bold shadow-xs">
                {distanceMeters > 1000 ? `${(distanceMeters / 1000).toFixed(1)}km` : `${distanceMeters}m`}
              </span>
              {durationMinutes !== null && (
                <span className="text-[9px] font-medium text-slate-500 dark:text-zinc-400">
                  ~{durationMinutes}m walk
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenStreetView}
            disabled={isSearchingStreetView}
            className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
            title="Open Tokenless Street View"
          >
            {isSearchingStreetView ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>Street View</span>
          </button>
        </div>
      </div>

      {/* 2D Interactive Map Container (Completely Unobstructed) */}
      <div className="flex-1 rounded-2xl bg-[#191919] relative overflow-hidden shadow-inner flex flex-col">
        {/* Leaflet Map Div */}
        <div ref={mapContainerRef} className="w-full h-full min-h-[320px] z-10" />

        {/* Map Overlays: Street View Button */}
        <button
          type="button"
          onClick={handleOpenStreetView}
          disabled={isSearchingStreetView}
          className="absolute bottom-12 left-3 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#202020]/95 backdrop-blur-md text-[11px] font-bold text-slate-800 dark:text-[#ebebeb] hover:bg-slate-100 dark:hover:bg-[#262626] flex items-center gap-1.5 shadow-md ios-press cursor-pointer disabled:opacity-60"
          title="Open Tokenless Street View"
        >
          {isSearchingStreetView ? (
            <Loader2 className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6] animate-spin" />
          ) : (
            <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6]" />
          )}
          <span>{isSearchingStreetView ? 'Searching...' : 'Street View'}</span>
        </button>

        {/* Map Overlays: Map Style Switcher (2D Street / Satellite) */}
        <button
          onClick={() => setIsSatellite(!isSatellite)}
          className="absolute bottom-3 left-3 z-20 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-[#202020]/90 backdrop-blur-md text-[11px] font-semibold text-slate-800 dark:text-[#ebebeb] hover:bg-slate-100 dark:hover:bg-[#262626] flex items-center gap-1.5 shadow-md ios-press cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6]" />
          <span>{isSatellite ? '2D Streets' : 'Satellite'}</span>
        </button>

        {/* Re-center Map / Overview Button */}
        <button
          type="button"
          onClick={() => {
            if (plots.length > 0 && mapRef.current) {
              const validPlots = plots.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
              if (validPlots.length > 0) {
                const bounds = L.latLngBounds(validPlots.map(p => [p.latitude, p.longitude]));
                mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
                return;
              }
            }
            mapRef.current?.flyTo(DEFAULT_CEMETERY_COORDS, 6, { animate: true });
          }}
          className="absolute bottom-3 right-3 z-20 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-[#202020]/90 backdrop-blur-md text-[11px] font-semibold text-slate-800 dark:text-[#ebebeb] hover:bg-slate-100 dark:hover:bg-[#262626] flex items-center gap-1.5 shadow-md ios-press cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-[#10b981]" />
          <span>Center Map</span>
        </button>
      </div>

      {/* Locate Me Action Button - Moved Underneath the Map */}
      <div className="mt-2.5 space-y-2">
        <button
          onClick={handleLocateMe}
          disabled={isLocating}
          className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-blue-500/25 ios-press transition-all cursor-pointer"
        >
          <Navigation className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
          <span>{isLocating ? 'Acquiring GPS Location...' : 'Locate Me'}</span>
        </button>

        {/* Live Coordinates Display */}
        {userLocation && (
          <div className="p-2 rounded-xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/30 text-[11px] text-blue-700 dark:text-[#60a5fa] flex items-center justify-between animate-ios-alert">
            <span className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-[#3b82f6] shrink-0" />
              <span className="font-mono">
                {userLocation.lat.toFixed(5)}°, {userLocation.lng.toFixed(5)}° (±{userLocation.accuracy}m)
              </span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-[#3b82f6]">
              GPS Found
            </span>
          </div>
        )}
      </div>

      {/* Selected Marker Drawer Card */}
      {selectedPlot && (
        <div className="mt-2 p-3 rounded-xl bg-white dark:bg-[#202020] border border-slate-200 dark:border-[#2f2f2f] shadow-xl animate-in slide-in-from-bottom duration-150">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold text-sm text-slate-900 dark:text-[#ebebeb]">
              {selectedPlot.occupant_name || 'Memorial Location'}
            </span>
            <span className="font-mono text-[11px] text-blue-600 dark:text-[#38bdf8]">
              {selectedPlot.latitude.toFixed(4)}°, {selectedPlot.longitude.toFixed(4)}°
            </span>
          </div>

          {selectedPlot.lifespan && (
            <div className="text-xs text-slate-500 dark:text-[#9b9a97] mt-0.5">
              <span className="font-mono text-[11px]">{selectedPlot.lifespan}</span>
            </div>
          )}

          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#2a2a2a] flex items-center justify-between">
            <button
              onClick={handleOpenStreetView}
              disabled={isSearchingStreetView}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
            >
              {isSearchingStreetView ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Eye className="w-3 h-3" />
              )}
              <span>Street View</span>
            </button>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500">
              Plot #{selectedPlot.id || selectedPlot.record_id || 'N/A'}
            </span>
          </div>
        </div>
      )}

      {/* 360° Mapillary & Street View Interactive Viewer Modal */}
      <StreetViewModal
        isOpen={streetViewModalOpen}
        onClose={() => setStreetViewModalOpen(false)}
        photos={streetViewPhotos}
        mapillaryImage={mapillaryImage}
        mapillaryToken={getMapillaryToken()}
        locationLabel={streetViewLocationLabel}
        radiusUsedMeters={streetViewRadius}
      />
    </div>
  );
};
