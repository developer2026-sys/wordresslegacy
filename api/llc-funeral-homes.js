/**
 * Lasting Legacy Cleaners - Funeral Home and Cemetery ZIP Locator API (Vercel Serverless Function)
 *
 * Route:   GET /api/llc-funeral-homes?zip=46038
 * Returns: { ok: true, zip, location: {lat,lng,formatted_address}|null, count, results: [...] }
 * Errors:  { ok: false, code, message }   (codes: invalid_zip, method_not_allowed, no_key,
 *                                           google_denied, rate_limited, timeout, search_failed)
 *
 * Uses only Google Places API (New) Text Search (places:searchText), called from the server so
 * the key never reaches the browser. Three requests run in parallel:
 *   1) "funeral home near <zip>, USA"   includedType funeral_home
 *   2) "cemetery near <zip>, USA"       includedType cemetery
 *   3) "<zip>, USA"                     to find the ZIP's center, used for distance and sorting
 * Results are merged, deduplicated by place id, sorted by distance and capped.
 *
 * The Geocoding API is no longer used. It returned REQUEST_DENIED for the project key, which is
 * why ZIP search failed for every visitor.
 *
 * Environment variables (Vercel > Project wordresslegacy > Settings > Environment Variables):
 *   GOOGLE_PLACES_API_KEY  preferred name; GOOGLE_MAPS_API_KEY (already on the project) also works.
 *                          The key needs "Places API (New)" enabled, billing on, and no HTTP referrer
 *                          restriction (server calls send no referrer).
 *   LLC_RESULTS_LIMIT      optional, max results returned (default 15, range 1 to 20)
 *   LLC_MAX_DISTANCE_MI    optional, drop results farther than this from the ZIP (default 60)
 *
 * vercel.json has a pass-through rewrite for this path ahead of the /api/:path* portal rewrite.
 */

'use strict';

const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';

const PLACE_FIELDS = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.types',
  'places.primaryType',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.rating',
  'places.userRatingCount',
  'places.googleMapsUri',
  'places.websiteUri',
  'places.businessStatus',
].join(',');

// Cheaper field set for the ZIP center lookup.
const CENTER_FIELDS = 'places.location,places.formattedAddress,places.types,places.addressComponents';

const SEARCHES = [
  { kind: 'funeral_home', label: 'Funeral home', query: (zip) => `funeral home near ${zip}, USA` },
  { kind: 'cemetery', label: 'Cemetery', query: (zip) => `cemetery near ${zip}, USA` },
];

const PER_QUERY = 10;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // warm-instance cache, 6 hours
const EDGE_CACHE_SECONDS = 21600; // Vercel edge cache, 6 hours
const CACHE = new Map();

function send(res, status, body, cacheSeconds) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (cacheSeconds) {
    res.setHeader(
      'Cache-Control',
      `public, max-age=300, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`
    );
  } else {
    res.setHeader('Cache-Control', 'no-store');
  }
  res.end(JSON.stringify(body));
}

function fail(res, status, code, message) {
  return send(res, status, { ok: false, code, message });
}

function clampNum(value, def, min, max) {
  const n = Number(value);
  if (value === undefined || value === '' || !Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

function readZip(req) {
  let zip = '';
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    zip = url.searchParams.get('zip') || '';
  } catch (e) {
    zip = '';
  }
  if (!zip && req.body) {
    if (typeof req.body === 'string') {
      try {
        zip = JSON.parse(req.body).zip || '';
      } catch (e) {
        zip = new URLSearchParams(req.body).get('zip') || '';
      }
    } else if (typeof req.body === 'object') {
      zip = req.body.zip || '';
    }
  }
  return String(zip).trim();
}

class GoogleError extends Error {
  constructor(message, httpStatus, googleStatus) {
    super(message);
    this.httpStatus = httpStatus;
    this.googleStatus = googleStatus || '';
  }
}

async function textSearch(body, fieldMask, key, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 10000);
  try {
    const r = await fetch(TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': fieldMask,
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    let data = null;
    try {
      data = await r.json();
    } catch (e) {
      data = null;
    }
    if (!r.ok) {
      const err = (data && data.error) || {};
      throw new GoogleError(String(err.message || `HTTP ${r.status}`).slice(0, 300), r.status, err.status);
    }
    return (data && Array.isArray(data.places)) ? data.places : [];
  } finally {
    clearTimeout(timer);
  }
}

function milesBetween(a, b) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Pick the result that really is this ZIP code, so distances are measured from the right place.
function pickZipCenter(places, zip) {
  for (const p of places) {
    if (!p || !p.location) continue;
    const comps = Array.isArray(p.addressComponents) ? p.addressComponents : [];
    const pc = comps.find((c) => Array.isArray(c.types) && c.types.includes('postal_code'));
    const cc = comps.find((c) => Array.isArray(c.types) && c.types.includes('country'));
    const isZip = Array.isArray(p.types) && p.types.includes('postal_code');
    const zipMatches = pc && (pc.longText === zip || pc.shortText === zip);
    const inUS = !cc || cc.shortText === 'US';
    if (isZip && zipMatches && inUS) {
      return {
        lat: Number(p.location.latitude),
        lng: Number(p.location.longitude),
        formatted_address: p.formattedAddress || '',
      };
    }
  }
  return null;
}

function normalize(p, search) {
  const lat = p.location ? Number(p.location.latitude) : null;
  const lng = p.location ? Number(p.location.longitude) : null;
  const types = Array.isArray(p.types) ? p.types : [];
  let kind = search.kind;
  if (types.includes('cemetery') && !types.includes('funeral_home')) kind = 'cemetery';
  else if (types.includes('funeral_home') && !types.includes('cemetery')) kind = 'funeral_home';
  return {
    id: p.id || '',
    name: (p.displayName && p.displayName.text) || (kind === 'cemetery' ? 'Cemetery' : 'Funeral Home'),
    kind,
    kindLabel: kind === 'cemetery' ? 'Cemetery' : 'Funeral home',
    address: p.formattedAddress || '',
    phone: p.nationalPhoneNumber || p.internationalPhoneNumber || '',
    rating: typeof p.rating === 'number' ? p.rating : null,
    ratingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : 0,
    website: p.websiteUri || '',
    mapsUri: p.googleMapsUri
      || (lat != null && lng != null ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : ''),
    lat,
    lng,
    distanceMiles: null,
  };
}

async function findPlaces(zip, key, limit, maxMiles) {
  const typedSearches = SEARCHES.map((s) =>
    textSearch(
      {
        textQuery: s.query(zip),
        includedType: s.kind,
        strictTypeFiltering: true,
        regionCode: 'US',
        languageCode: 'en',
        pageSize: PER_QUERY,
      },
      PLACE_FIELDS,
      key
    )
  );
  const centerSearch = textSearch(
    { textQuery: `${zip}, USA`, regionCode: 'US', languageCode: 'en', pageSize: 3 },
    CENTER_FIELDS,
    key,
    8000
  );

  const settled = await Promise.allSettled([...typedSearches, centerSearch]);
  const typed = settled.slice(0, SEARCHES.length);
  const centerResult = settled[SEARCHES.length];

  // If every place search failed, surface the first error.
  if (typed.every((s) => s.status === 'rejected')) throw typed[0].reason;
  typed.forEach((s, i) => {
    if (s.status === 'rejected') {
      console.error('[llc-funeral-homes]', zip, SEARCHES[i].kind, 'search failed:', s.reason && s.reason.message);
    }
  });

  const center = centerResult.status === 'fulfilled' ? pickZipCenter(centerResult.value, zip) : null;
  if (centerResult.status === 'rejected') {
    console.error('[llc-funeral-homes]', zip, 'center lookup failed:', centerResult.reason && centerResult.reason.message);
  }

  const seen = new Map();
  typed.forEach((s, i) => {
    if (s.status !== 'fulfilled') return;
    s.value.forEach((p, rank) => {
      if (!p || (p.businessStatus && p.businessStatus !== 'OPERATIONAL')) return;
      const item = normalize(p, SEARCHES[i]);
      const dedupeKey = item.id || `${item.name}|${item.address}`.toLowerCase();
      if (seen.has(dedupeKey)) return;
      item._rank = rank;
      seen.set(dedupeKey, item);
    });
  });

  let results = Array.from(seen.values());
  if (center) {
    results.forEach((r) => {
      if (r.lat != null && r.lng != null) {
        r.distanceMiles = Math.round(milesBetween(center, { lat: r.lat, lng: r.lng }) * 10) / 10;
      }
    });
    results = results.filter((r) => r.distanceMiles == null || r.distanceMiles <= maxMiles);
    results.sort((a, b) => (a.distanceMiles ?? 1e9) - (b.distanceMiles ?? 1e9));
  } else {
    // No center: interleave by Google's own relevance rank.
    results.sort((a, b) => a._rank - b._rank);
  }
  results.forEach((r) => { delete r._rank; });
  return { center, results: results.slice(0, limit) };
}

async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.end();
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return fail(res, 405, 'method_not_allowed', 'Method not allowed.');
  }

  const zip = readZip(req);
  if (!/^\d{5}$/.test(zip) || zip === '00000') {
    return fail(res, 400, 'invalid_zip', 'Please enter a valid 5-digit US ZIP code.');
  }

  const key = (
    process.env.GOOGLE_PLACES_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.FZL_GOOGLE_API_KEY ||
    ''
  ).trim();
  if (!key) {
    console.error('[llc-funeral-homes] no Google API key env var is set (GOOGLE_PLACES_API_KEY)');
    return fail(res, 503, 'no_key', 'The funeral home search is not set up yet.');
  }

  const limit = Math.round(clampNum(process.env.LLC_RESULTS_LIMIT, 15, 1, 20));
  const maxMiles = clampNum(process.env.LLC_MAX_DISTANCE_MI, 60, 5, 200);

  const cached = CACHE.get(zip);
  if (cached && Date.now() - cached.t < CACHE_TTL_MS) {
    return send(res, 200, cached.payload, EDGE_CACHE_SECONDS);
  }

  try {
    const { center, results } = await findPlaces(zip, key, limit, maxMiles);
    const payload = { ok: true, zip, location: center, count: results.length, results };
    CACHE.set(zip, { t: Date.now(), payload });
    if (CACHE.size > 500) CACHE.delete(CACHE.keys().next().value);
    // Cache empty results for less time, in case it was a hiccup.
    return send(res, 200, payload, results.length ? EDGE_CACHE_SECONDS : 600);
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    console.error(
      '[llc-funeral-homes]', zip,
      aborted ? 'timeout' : `google ${err && err.httpStatus} ${err && err.googleStatus}: ${err && err.message}`
    );
    if (aborted) return fail(res, 504, 'timeout', 'The search took too long. Please try again.');
    const s = err && err.httpStatus;
    if (s === 400 || s === 401 || s === 403) {
      return fail(res, 502, 'google_denied', 'The funeral home search is not available right now.');
    }
    if (s === 429) {
      return fail(res, 503, 'rate_limited', 'The search is busy right now. Please try again in a minute.');
    }
    return fail(res, 502, 'search_failed', 'Something went wrong while searching. Please try again.');
  }
}

module.exports = handler;
module.exports._internals = { pickZipCenter, normalize, milesBetween, readZip, CACHE };
