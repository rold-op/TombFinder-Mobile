/**
 * Mapillary 360° Street View Service
 * Secure token management: retrieves token strictly from environment variables.
 * Never hardcoded in source.
 */

export interface MapillaryImage {
  id: string;
  lat: number;
  lng: number;
  compassAngle?: number;
  capturedAt?: string;
  isPano: boolean;
  thumbUrl?: string;
  distanceMeters?: number;
  sequenceId?: string;
}

export interface MapillarySearchResult {
  success: boolean;
  images: MapillaryImage[];
  selectedImage?: MapillaryImage;
  tokenConfigured: boolean;
  message?: string;
}

/**
 * Retrieves the Mapillary access token securely from environment.
 */
export function getMapillaryToken(): string {
  const metaEnv = (import.meta as any).env || {};
  const token = metaEnv.VITE_MAPILLARY_ACCESS_TOKEN || metaEnv.MAPILLARY_ACCESS_TOKEN || '';
  return String(token).trim();
}

/**
 * Checks whether Mapillary token is configured
 */
export function isMapillaryConfigured(): boolean {
  return Boolean(getMapillaryToken());
}

/**
 * Converts meters to approximate delta degrees for bounding box
 */
function metersToDeltaDeg(meters: number): { dLat: number; dLng: number } {
  // ~111,320 meters per degree latitude
  const dLat = meters / 111320;
  // approximate at ~8-15 deg latitude (Philippines)
  const dLng = meters / 108000;
  return { dLat, dLng };
}

/**
 * Computes haversine distance in meters
 */
function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Searches for 360° panoramas or nearest street view images around coordinates
 * Expands bounding box if initial radius returns no images.
 */
export async function searchNearestMapillary(
  lat: number,
  lng: number,
  initialRadiusMeters: number = 250
): Promise<MapillarySearchResult> {
  const token = getMapillaryToken();

  if (!token) {
    return {
      success: false,
      images: [],
      tokenConfigured: false,
      message: 'Mapillary access token is not configured in .env'
    };
  }

  // Progressive radii to search: initial radius, then 500m, then 2000m
  const radii = [initialRadiusMeters, 500, 2000];

  for (const radius of radii) {
    const { dLat, dLng } = metersToDeltaDeg(radius);
    const minLat = lat - dLat;
    const maxLat = lat + dLat;
    const minLng = lng - dLng;
    const maxLng = lng + dLng;

    // Mapillary Graph API v4 endpoint
    const url = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(
      token
    )}&fields=id,geometry,compass_angle,captured_at,is_pano,thumb_1024_url,sequence&bbox=${minLng},${minLat},${maxLng},${maxLat}&limit=20`;

    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) {
        console.warn(`[Mapillary API] HTTP ${response.status}: ${response.statusText}`);
        continue;
      }

      const json = await response.json();
      const rawData = Array.isArray(json.data) ? json.data : [];

      if (rawData.length > 0) {
        const parsedImages: MapillaryImage[] = rawData.map((item: any) => {
          const coords = item.geometry?.coordinates || [lng, lat];
          const imgLng = coords[0];
          const imgLat = coords[1];
          const dist = haversineMeters(lat, lng, imgLat, imgLng);

          return {
            id: String(item.id),
            lat: imgLat,
            lng: imgLng,
            compassAngle: item.compass_angle,
            capturedAt: item.captured_at,
            isPano: Boolean(item.is_pano),
            thumbUrl: item.thumb_1024_url,
            distanceMeters: dist,
            sequenceId: item.sequence
          };
        });

        // Prioritize 360° panoramas first, then sort by proximity
        parsedImages.sort((a, b) => {
          if (a.isPano && !b.isPano) return -1;
          if (!a.isPano && b.isPano) return 1;
          return (a.distanceMeters || 0) - (b.distanceMeters || 0);
        });

        return {
          success: true,
          images: parsedImages,
          selectedImage: parsedImages[0],
          tokenConfigured: true,
          message: `Found ${parsedImages.length} Mapillary photo(s) within ${radius}m`
        };
      }
    } catch (err: any) {
      console.warn(`[Mapillary search failed for radius ${radius}m]`, err?.message || err);
    }
  }

  return {
    success: false,
    images: [],
    tokenConfigured: true,
    message: `No Mapillary street view coverage found within 2km of this location.`
  };
}
