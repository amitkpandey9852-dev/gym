import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { gymConfig } from '../config/gymConfig';

interface ResolvedPlace {
  lat: number;
  lng: number;
  title: string;
  address: string;
}

interface PlaceSearchLocation {
  lat: (() => number) | number;
  lng: (() => number) | number;
}

interface PlaceSearchResponse {
  places?: Array<{
    location?: PlaceSearchLocation | null;
    formattedAddress?: string | null;
  }>;
}

const DEFAULT_INDIA_CENTER = { lat: 22.5, lng: 82.8 };

function isQuotaError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');
  return (
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('OVER_QUERY_LIMIT') ||
    message.includes('QuotaExceededError') ||
    message.includes('429')
  );
}

/**
 * Inner map view rendered inside `<APIProvider>`. Resolves the configured gym
 * address dynamically via Places API (New) `Place.searchByText` rather than
 * hardcoding coordinates, and renders an `AdvancedMarker` + `InfoWindow`.
 */
function GymMapCanvas() {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();
  const [markerRef, marker] = useAdvancedMarkerRef();

  const [resolvedPlace, setResolvedPlace] = useState<ResolvedPlace | null>(null);
  const [infoOpen, setInfoOpen] = useState(true);
  const [lookupStatus, setLookupStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  const lastFetchedQueryRef = useRef<string | null>(null);
  const query = gymConfig.contact.mapQuery;

  useEffect(() => {
    if (!placesLib || !query) return;
    if (lastFetchedQueryRef.current === query) return;
    lastFetchedQueryRef.current = query;

    let cancelled = false;
    setLookupStatus('loading');

    placesLib.Place.searchByText({
      textQuery: query,
      fields: ['location', 'displayName', 'formattedAddress'],
      region: 'IN',
      maxResultCount: 1,
    })
      .then((response: PlaceSearchResponse) => {
        if (cancelled) return;
        const first = response?.places?.[0];
        const loc = first?.location;

        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setResolvedPlace({
              lat,
              lng,
              title: gymConfig.identity.name,
              address: first.formattedAddress || gymConfig.identity.fullAddress,
            });
            setLookupStatus('ready');
            return;
          }
        }
        setLookupStatus('error');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setLookupStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, query]);

  // Smoothly pan & zoom to the live API-returned coordinates once resolved
  useEffect(() => {
    if (map && resolvedPlace) {
      map.panTo({ lat: resolvedPlace.lat, lng: resolvedPlace.lng });
      map.setZoom(14);
    }
  }, [map, resolvedPlace]);

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return <MapFallbackCard reason="Interactive map could not be loaded right now." />;
  }

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-lg border border-[#27272E] bg-[#141417] sm:h-[380px]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={DEFAULT_INDIA_CENTER}
        defaultZoom={4}
        gestureHandling="cooperative"
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {resolvedPlace && (
          <>
            <AdvancedMarker
              ref={markerRef}
              position={{ lat: resolvedPlace.lat, lng: resolvedPlace.lng }}
              title={resolvedPlace.title}
              onClick={() => setInfoOpen((prev) => !prev)}
            >
              <Pin
                background="#E11D48"
                borderColor="#881337"
                glyphColor="#FFFFFF"
                scale={1.15}
              />
            </AdvancedMarker>

            {infoOpen && marker && (
              <InfoWindow
                anchor={marker}
                maxWidth={240}
                onCloseClick={() => setInfoOpen(false)}
              >
                <div className="p-0.5 text-[#0A0A0B]">
                  <p className="text-sm font-bold">{resolvedPlace.title}</p>
                  <p className="mt-0.5 text-xs text-neutral-700">
                    {gymConfig.identity.fullAddress}
                  </p>
                  <a
                    href={gymConfig.contact.googleMapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-block text-xs font-semibold text-[#E11D48] underline"
                  >
                    Open Directions
                  </a>
                </div>
              </InfoWindow>
            )}
          </>
        )}
      </GoogleMap>

      {/* Subtle status overlay only while locating address or if lookup failed */}
      {lookupStatus === 'loading' && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-[#27272E] bg-[#0A0A0B]/90 px-3 py-1.5 text-xs text-[#D4D4D8]">
          Locating {gymConfig.identity.shortLocation}...
        </div>
      )}
      {lookupStatus === 'error' && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 rounded-md border border-[#27272E] bg-[#0A0A0B]/95 px-3 py-2 text-xs text-[#D4D4D8]">
          <span>Pin preview unavailable — open direct Google Maps directions.</span>
          <a
            href={gymConfig.contact.googleMapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-semibold text-[#E11D48] hover:underline"
          >
            Open Maps
          </a>
        </div>
      )}
    </div>
  );
}

function MapFallbackCard({ reason }: { reason: string }) {
  return (
    <div className="flex h-[340px] w-full flex-col items-center justify-center rounded-lg border border-[#27272E] bg-[#141417] p-6 text-center sm:h-[380px]">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#3F3F46] bg-[#1B1B20] text-[#E11D48]">
        <MapPin className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="font-display mt-4 text-2xl font-bold text-[#FAFAFA]">
        {gymConfig.identity.name}
      </p>
      <p className="mt-1.5 max-w-sm text-sm text-[#A1A1AA]">
        {gymConfig.identity.fullAddress}
      </p>
      <p className="mt-2 max-w-sm text-xs text-[#71717A]">{reason}</p>
      <a
        href={gymConfig.contact.googleMapsDirectionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md bg-[#E11D48] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#BE123C]"
      >
        <span>Open in Google Maps</span>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}

/**
 * Interactive Google Map wrapper using `@vis.gl/react-google-maps`.
 * Gracefully degrades to a direct Google Maps link card if no API key is set.
 */
export function GymLocationMap() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey || apiKey === 'MY_GOOGLE_MAPS_API_KEY') {
    return (
      <MapFallbackCard reason="Add VITE_GOOGLE_MAPS_API_KEY in your environment to enable the embedded map, or tap below for instant directions." />
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="IN"
      libraries={['places', 'marker']}
    >
      <GymMapCanvas />
    </APIProvider>
  );
}
