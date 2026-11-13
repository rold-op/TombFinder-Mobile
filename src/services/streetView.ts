/**
 * Tokenless Free & Open-Source Street View Service
 * Zero API keys or authentication tokens required.
 * Primary: KartaView (OpenStreetCam) Public API
 * Secondary: Wikimedia Commons Geosearch API
 */

export interface StreetViewPhoto {
  id: string;
  provider: 'kartaview' | 'wikimedia';
  imageUrl: string;
  thumbnailUrl?: string;
  lat: number;
  lng: number;
  distanceMeters?: number;
  heading?: number;
  capturedAt?: string;
  sequenceId?: string;
  sequenceIndex?: number;
  title?: string;
  author?: string;
  license?: string;
  externalUrl?: string;
}

export interface StreetViewSearchResult {
  success: boolean;
  photos: StreetViewPhoto[];
  currentIndex: number;
  provider?: 'kartaview' | 'wikimedia';
  radiusUsedMeters?: number;
  message?: string;
}

/**
 * Searches for street-level imagery around coordinates using tokenless open-source APIs
 */
export async function searchTokenlessStreetView(
  lat: number,
  lng: number,
  radiusMeters: number = 100
): Promise<StreetViewSearchResult> {
  // Clamp radius for KartaView (range 1-500)
  const kvRadius = Math.min(Math.max(radiusMeters, 25), 500);

  // ===================== 1. PRIMARY PROVIDER: KartaView / OpenStreetCam API =====================
  const kvEndpoints = [
    `https://api.kartaview.org/2.0/photo/?lat=${lat}&lng=${lng}&radius=${kvRadius}`
  ];

  for (const kvUrl of kvEndpoints) {
    try {
      const kvRes = await fetch(kvUrl);

      if (kvRes.ok) {
        const kvData = await kvRes.json();
        const rawList = kvData?.result?.data;

        if (Array.isArray(rawList) && rawList.length > 0) {
          const photos: StreetViewPhoto[] = rawList
            .map((p: any) => {
              // Direct photo URLs from KartaView / OSC CDN
              const directUrl =
                p.imageProcUrl ||
                p.fileurlProc ||
                p.imageLthUrl ||
                p.fileurlLTh ||
                p.fileurl;

              if (!directUrl) return null;

              return {
                id: String(p.id),
                provider: 'kartaview' as const,
                imageUrl: directUrl,
                thumbnailUrl: p.imageThUrl || p.fileurlTh || directUrl,
                lat: parseFloat(p.lat) || lat,
                lng: parseFloat(p.lng) || lng,
                distanceMeters: parseFloat(p.distance) || undefined,
                heading: parseFloat(p.heading) || 0,
                capturedAt: p.shotDate || p.dateAdded || undefined,
                sequenceId: p.sequenceId ? String(p.sequenceId) : undefined,
                sequenceIndex: p.sequenceIndex ? parseInt(p.sequenceIndex, 10) : undefined,
                title: p.name || `KartaView Photo #${p.id}`,
                author: p.orgCode || 'KartaView Contributor',
                license: 'CC-BY-SA 4.0 Open Source',
                externalUrl: p.sequenceId && p.sequenceIndex
                  ? `https://kartaview.org/details/${p.sequenceId}/${p.sequenceIndex}`
                  : undefined
              };
            })
            .filter(Boolean) as StreetViewPhoto[];

          if (photos.length > 0) {
            return {
              success: true,
              photos,
              currentIndex: 0,
              provider: 'kartaview',
              radiusUsedMeters: kvRadius
            };
          }
        }
      }
    } catch (err) {
      // Continue to next endpoint fallback
    }
  }

  // ===================== 2. SECONDARY PROVIDER: Wikimedia Commons Geosearch =====================
  try {
    const wmRadius = Math.min(Math.max(radiusMeters * 2, 200), 2000);
    const geoUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gsprimary=all&gsnamespace=6&gscoord=${lat}|${lng}&gsradius=${wmRadius}&gslimit=10&format=json&origin=*`;
    const geoRes = await fetch(geoUrl);

    if (geoRes.ok) {
      const geoData = await geoRes.json();
      const items = geoData?.query?.geosearch;

      if (Array.isArray(items) && items.length > 0) {
        const pageIds = items.map((x: any) => x.pageid).join('|');
        const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&pageids=${pageIds}&prop=imageinfo&iiprop=url|size|extmetadata&format=json&origin=*`;
        const infoRes = await fetch(infoUrl);

        if (infoRes.ok) {
          const infoData = await infoRes.json();
          const pages = infoData?.query?.pages || {};

          const photos: StreetViewPhoto[] = items
            .map((item: any) => {
              const page = pages[String(item.pageid)];
              const info = page?.imageinfo?.[0];
              if (!info?.url) return null;

              const meta = info.extmetadata || {};
              const author = meta.Artist?.value?.replace(/<[^>]*>/g, '') || 'Wikimedia Contributor';
              const license = meta.LicenseShortName?.value || 'Creative Commons Open License';
              const date = meta.DateTimeOriginal?.value || meta.DateTime?.value;

              return {
                id: String(item.pageid),
                provider: 'wikimedia' as const,
                imageUrl: info.url,
                thumbnailUrl: info.thumburl || info.url,
                lat: item.lat,
                lng: item.lon,
                distanceMeters: item.dist,
                heading: undefined,
                capturedAt: date,
                title: item.title?.replace(/^File:/, '') || 'Street / Landmark Photo',
                author,
                license,
                externalUrl: info.descriptionurl || `https://commons.wikimedia.org/?curid=${item.pageid}`
              };
            })
            .filter(Boolean) as StreetViewPhoto[];

          if (photos.length > 0) {
            return {
              success: true,
              photos,
              currentIndex: 0,
              provider: 'wikimedia',
              radiusUsedMeters: wmRadius
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn('Wikimedia Commons geosearch failed:', err);
  }

  // ===================== 3. GRACEFUL EMPTY STATE FALLBACK =====================
  return {
    success: false,
    photos: [],
    currentIndex: 0,
    radiusUsedMeters: radiusMeters,
    message: 'No open-source street-level imagery available at this location yet'
  };
}

