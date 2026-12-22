/**
 * Détection automatique de la position du client (Pays, Ville, Proximité GPS)
 * pour trier et filtrer les produits et boutiques du Marketplace par proximité.
 *
 * Stratégie sans blocage :
 * 1. Cache localStorage (6h) pour un tri instantané dès l'ouverture.
 * 2. Détection IP silencieuse (ipwho.is / ipapi.co) sans pop-up navigateur.
 * 3. Repli immédiat par fuseau horaire navigateur (Intl.DateTimeFormat).
 * 4. Raffinement GPS optionnel en 1 clic ("Ma position") avec calcul de distance Haversine.
 */

export interface ClientGeoLocation {
  countryCode: string; // Ex: 'BF', 'CI', 'SN', 'TG', 'BJ', 'ML', 'CM', 'FR'
  countryName: string; // Ex: 'Burkina Faso'
  city: string;        // Ex: 'Ouagadougou'
  lat?: number;
  lng?: number;
  source: 'gps' | 'ip' | 'timezone';
  updatedAt: number;
}

const GEO_CACHE_KEY = 'nana_client_geo_v1';
const GEO_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 heures

export const SUPPORTED_MARKET_COUNTRIES: Array<{
  code: string;
  name: string;
  dial: string;
  capital: string;
  lat: number;
  lng: number;
  cities: string[];
}> = [
  { code: 'BF', name: 'Burkina Faso', dial: '226', capital: 'Ouagadougou', lat: 12.3714, lng: -1.5197, cities: ['ouagadougou', 'ouaga', 'bobo-dioulasso', 'bobo', 'koudougou', 'banfora', 'ouahigouya'] },
  { code: 'CI', name: "Côte d'Ivoire", dial: '225', capital: 'Abidjan', lat: 5.3600, lng: -4.0083, cities: ['abidjan', 'bouaké', 'bouake', 'yamoussoukro', 'san-pedro', 'korhogo', 'daloa'] },
  { code: 'SN', name: 'Sénégal', dial: '221', capital: 'Dakar', lat: 14.7167, lng: -17.4677, cities: ['dakar', 'thiès', 'thies', 'saint-louis', 'touba', 'ziguinchor', 'mbour'] },
  { code: 'TG', name: 'Togo', dial: '228', capital: 'Lomé', lat: 6.1375, lng: 1.2123, cities: ['lomé', 'lome', 'kara', 'sokodé', 'sokode', 'kpalimé'] },
  { code: 'BJ', name: 'Bénin', dial: '229', capital: 'Cotonou', lat: 6.3703, lng: 2.3912, cities: ['cotonou', 'porto-novo', 'parakou', 'abomey-calavi', 'bohicon'] },
  { code: 'ML', name: 'Mali', dial: '223', capital: 'Bamako', lat: 12.6392, lng: -8.0029, cities: ['bamako', 'sikasso', 'ségou', 'segou', 'mopti', 'kayes'] },
  { code: 'NE', name: 'Niger', dial: '227', capital: 'Niamey', lat: 13.5116, lng: 2.1254, cities: ['niamey', 'zinder', 'maradi', 'tahoua', 'agadez'] },
  { code: 'CM', name: 'Cameroun', dial: '237', capital: 'Douala', lat: 4.0511, lng: 9.7679, cities: ['douala', 'yaoundé', 'yaounde', 'bafoussam', 'garoua', 'bamenda', 'kribi'] },
  { code: 'GN', name: 'Guinée', dial: '224', capital: 'Conakry', lat: 9.6412, lng: -13.5784, cities: ['conakry', 'kankan', 'labé', 'nzérékoré'] },
  { code: 'GA', name: 'Gabon', dial: '241', capital: 'Libreville', lat: 0.4162, lng: 9.4673, cities: ['libreville', 'port-gentil', 'franceville'] },
  { code: 'CG', name: 'Congo', dial: '242', capital: 'Brazzaville', lat: -4.2634, lng: 15.2429, cities: ['brazzaville', 'pointe-noire'] },
  { code: 'CD', name: 'RD Congo', dial: '243', capital: 'Kinshasa', lat: -4.4419, lng: 15.2663, cities: ['kinshasa', 'lubumbashi', 'goma', 'mbuji-mayi', 'kisangani'] },
  { code: 'MA', name: 'Maroc', dial: '212', capital: 'Casablanca', lat: 33.5731, lng: -7.5898, cities: ['casablanca', 'rabat', 'marrakech', 'tanger', 'fès'] },
  { code: 'FR', name: 'France', dial: '33', capital: 'Paris', lat: 48.8566, lng: 2.3522, cities: ['paris', 'lyon', 'marseille', 'toulouse', 'bordeaux', 'lille'] },
];

const TIMEZONE_TO_COUNTRY: Record<string, { code: string; name: string; city: string; lat: number; lng: number }> = {
  'Africa/Ouagadougou': { code: 'BF', name: 'Burkina Faso', city: 'Ouagadougou', lat: 12.3714, lng: -1.5197 },
  'Africa/Abidjan': { code: 'CI', name: "Côte d'Ivoire", city: 'Abidjan', lat: 5.3600, lng: -4.0083 },
  'Africa/Dakar': { code: 'SN', name: 'Sénégal', city: 'Dakar', lat: 14.7167, lng: -17.4677 },
  'Africa/Lome': { code: 'TG', name: 'Togo', city: 'Lomé', lat: 6.1375, lng: 1.2123 },
  'Africa/Porto-Novo': { code: 'BJ', name: 'Bénin', city: 'Cotonou', lat: 6.3703, lng: 2.3912 },
  'Africa/Bamako': { code: 'ML', name: 'Mali', city: 'Bamako', lat: 12.6392, lng: -8.0029 },
  'Africa/Niamey': { code: 'NE', name: 'Niger', city: 'Niamey', lat: 13.5116, lng: 2.1254 },
  'Africa/Douala': { code: 'CM', name: 'Cameroun', city: 'Douala', lat: 4.0511, lng: 9.7679 },
  'Africa/Conakry': { code: 'GN', name: 'Guinée', city: 'Conakry', lat: 9.6412, lng: -13.5784 },
  'Africa/Libreville': { code: 'GA', name: 'Gabon', city: 'Libreville', lat: 0.4162, lng: 9.4673 },
  'Africa/Brazzaville': { code: 'CG', name: 'Congo', city: 'Brazzaville', lat: -4.2634, lng: 15.2429 },
  'Africa/Kinshasa': { code: 'CD', name: 'RD Congo', city: 'Kinshasa', lat: -4.4419, lng: 15.2663 },
  'Africa/Casablanca': { code: 'MA', name: 'Maroc', city: 'Casablanca', lat: 33.5731, lng: -7.5898 },
  'Europe/Paris': { code: 'FR', name: 'France', city: 'Paris', lat: 48.8566, lng: 2.3522 },
};

export function getCachedClientGeo(): ClientGeoLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ClientGeoLocation;
    if (parsed?.countryCode && Date.now() - (parsed.updatedAt || 0) < GEO_CACHE_TTL_MS) {
      return parsed;
    }
  } catch {}
  return null;
}

export function saveClientGeoCache(geo: ClientGeoLocation): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(geo));
  } catch {}
}

export function detectGeoFromTimezone(): ClientGeoLocation | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const hit = tz ? TIMEZONE_TO_COUNTRY[tz] : null;
    if (hit) {
      return {
        countryCode: hit.code,
        countryName: hit.name,
        city: hit.city,
        lat: hit.lat,
        lng: hit.lng,
        source: 'timezone',
        updatedAt: Date.now(),
      };
    }
  } catch {}
  return null;
}

/**
 * Détecte automatiquement le pays et la ville du client sans bloquer l'interface.
 */
export async function detectClientGeoLocation(): Promise<ClientGeoLocation | null> {
  const cached = getCachedClientGeo();
  if (cached) return cached;

  // Tentative 1 : ipwho.is (rapide, gratuit, CORS ouvert)
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch('https://ipwho.is/', { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data?.country_code) {
        const matched = SUPPORTED_MARKET_COUNTRIES.find((c) => c.code === String(data.country_code).toUpperCase());
        const geo: ClientGeoLocation = {
          countryCode: String(data.country_code).toUpperCase(),
          countryName: matched?.name || String(data.country || data.country_code),
          city: String(data.city || matched?.capital || ''),
          lat: typeof data.latitude === 'number' ? data.latitude : matched?.lat,
          lng: typeof data.longitude === 'number' ? data.longitude : matched?.lng,
          source: 'ip',
          updatedAt: Date.now(),
        };
        saveClientGeoCache(geo);
        return geo;
      }
    }
  } catch {}

  // Tentative 2 : repli fuseau horaire
  const tzGeo = detectGeoFromTimezone();
  if (tzGeo) {
    saveClientGeoCache(tzGeo);
    return tzGeo;
  }

  return null;
}

/**
 * Raffine la position exacte via le GPS du téléphone (appelé au clic utilisateur).
 */
export function requestGpsClientLocation(fallbackGeo?: ClientGeoLocation | null): Promise<ClientGeoLocation | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return resolve(fallbackGeo || null);
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        // Trouver le pays/ville le plus proche si non encore connu
        let nearest = SUPPORTED_MARKET_COUNTRIES[0];
        let bestDist = Infinity;
        for (const c of SUPPORTED_MARKET_COUNTRIES) {
          const d = haversineKm(lat, lng, c.lat, c.lng);
          if (d < bestDist) {
            bestDist = d;
            nearest = c;
          }
        }
        const geo: ClientGeoLocation = {
          countryCode: fallbackGeo?.countryCode || nearest.code,
          countryName: fallbackGeo?.countryName || nearest.name,
          city: fallbackGeo?.city || nearest.capital,
          lat,
          lng,
          source: 'gps',
          updatedAt: Date.now(),
        };
        saveClientGeoCache(geo);
        resolve(geo);
      },
      () => resolve(fallbackGeo || null),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 600_000 }
    );
  });
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeStr(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Déduit le code pays ISO2 d'un produit ou d'une boutique à partir de son pays,
 * sa ville, ou l'indicatif de son numéro WhatsApp.
 */
export function inferItemCountryCode(item: {
  country?: string;
  countryCode?: string;
  city?: string;
  whatsappPhone?: string;
}): string | null {
  if (item.countryCode && item.countryCode.length === 2) {
    return item.countryCode.toUpperCase();
  }
  const cNorm = normalizeStr(item.country || '');
  if (cNorm) {
    const byName = SUPPORTED_MARKET_COUNTRIES.find(
      (c) => normalizeStr(c.name) === cNorm || c.code.toLowerCase() === cNorm
    );
    if (byName) return byName.code;
  }
  const cityNorm = normalizeStr(item.city || '');
  if (cityNorm) {
    const byCity = SUPPORTED_MARKET_COUNTRIES.find((c) =>
      c.cities.some((ct) => cityNorm.includes(normalizeStr(ct)))
    );
    if (byCity) return byCity.code;
  }
  const phoneDigits = String(item.whatsappPhone || '').replace(/[^0-9]/g, '');
  if (phoneDigits.length >= 8) {
    const byDial = SUPPORTED_MARKET_COUNTRIES.find((c) => phoneDigits.startsWith(c.dial));
    if (byDial) return byDial.code;
  }
  return null;
}

/**
 * Calcule le score de proximité entre un article/boutique et la position du client.
 * - Même ville : +1000
 * - Même pays : +500
 * - Distance GPS / capitale : bonus progressif
 */
export function computeProximityScore(
  item: { country?: string; countryCode?: string; city?: string; whatsappPhone?: string; lat?: number; lng?: number },
  clientGeo: ClientGeoLocation | null
): {
  score: number;
  isSameCity: boolean;
  isSameCountry: boolean;
  distanceKm: number | null;
} {
  if (!clientGeo) {
    return { score: 0, isSameCity: false, isSameCountry: false, distanceKm: null };
  }

  const itemCountry = inferItemCountryCode(item);
  const isSameCountry = Boolean(itemCountry && itemCountry === clientGeo.countryCode);

  const itemCityNorm = normalizeStr(item.city || '');
  const clientCityNorm = normalizeStr(clientGeo.city || '');
  const isSameCity = Boolean(
    itemCityNorm &&
      clientCityNorm &&
      (itemCityNorm.includes(clientCityNorm) || clientCityNorm.includes(itemCityNorm))
  );

  let distanceKm: number | null = null;
  if (
    typeof clientGeo.lat === 'number' &&
    typeof clientGeo.lng === 'number' &&
    typeof item.lat === 'number' &&
    typeof item.lng === 'number'
  ) {
    distanceKm = Math.round(haversineKm(clientGeo.lat, clientGeo.lng, item.lat, item.lng));
  }

  let score = 0;
  if (isSameCity) score += 1000;
  else if (isSameCountry) score += 500;

  if (distanceKm !== null) {
    score += Math.max(0, 300 - Math.min(300, distanceKm));
  }

  return { score, isSameCity, isSameCountry, distanceKm };
}
