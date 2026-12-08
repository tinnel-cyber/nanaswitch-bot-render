import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Info,
  Store,
  Calendar,
  MapPin,
  Globe,
  Phone,
  MessageCircle,
  Navigation,
  ShieldCheck,
  Copy,
  Check,
  Loader2
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

export interface StoreInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeId?: string;
  storeSlug?: string;
  storeConfig?: any;
  customConfig?: any;
}

interface ResolvedStoreDetails {
  name: string;
  logoUrl?: string;
  description?: string;
  category?: string;
  createdAt?: string;
  whatsappPhone?: string;
  country?: string;
  city?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  verified?: boolean;
}

function formatFrenchDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export const StoreInfoModal: React.FC<StoreInfoModalProps> = ({
  isOpen,
  onClose,
  storeId,
  storeSlug,
  storeConfig,
  customConfig
}) => {
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [cloudMeta, setCloudMeta] = useState<Partial<ResolvedStoreDetails>>({});
  const [geocodedCoords, setGeocodedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geocoding, setGeocoding] = useState(false);

  // Fusion initiale depuis storeConfig + customConfig
  const baseDetails = useMemo<ResolvedStoreDetails>(() => {
    const cfg = storeConfig || {};
    const cust = customConfig || cfg.themeCustomization || {};
    const site = cust.siteSettings || {};
    const rawLat = Number(cfg.latitude ?? cfg.lat ?? cust.latitude ?? cust.lat ?? site.latitude ?? NaN);
    const rawLng = Number(cfg.longitude ?? cfg.lng ?? cust.longitude ?? cust.lng ?? site.longitude ?? NaN);

    return {
      name: cust.storeName || cfg.storeName || cfg.name || 'Boutique Officielle',
      logoUrl: cust.logoUrl || cfg.logoUrl || cfg.logo_url || '',
      description: cust.heroDescription || cust.heroSubtitle || cfg.welcomeText || cfg.description || '',
      category: cfg.category || cfg.sector || cust.category || '',
      createdAt: cfg.createdAt || cfg.created_at || cust.createdAt || '',
      whatsappPhone: cust.whatsappNumber || cfg.whatsappPhone || cfg.wPhone || cfg.phone || '',
      country: cfg.merchantCountry || cfg.country || cust.merchantCountry || cust.country || site.merchantCountry || '',
      city: cfg.city || cust.city || site.city || '',
      address: cfg.address || cfg.location || cust.address || site.address || '',
      lat: Number.isFinite(rawLat) ? rawLat : null,
      lng: Number.isFinite(rawLng) ? rawLng : null,
      verified: cfg.verified !== false
    };
  }, [storeConfig, customConfig]);

  // Chargement complémentaire temps réel depuis Supabase (date de création, pays, ville, adresse, GPS)
  useEffect(() => {
    if (!isOpen) return;
    const cleanSlug = String(storeSlug || storeConfig?.slug || '')
      .trim()
      .replace(/^store-/, '');
    const cleanId = String(storeId || storeConfig?.id || '').trim();
    if (!cleanSlug && !cleanId) return;

    let cancelled = false;
    setLoadingCloud(true);

    (async () => {
      const merged: Partial<ResolvedStoreDetails> = {};
      const lookupIds = Array.from(
        new Set([cleanId, cleanSlug, cleanSlug ? `store-${cleanSlug}` : ''].filter(Boolean))
      );

      try {
        // 1. Table tenants
        const { data: tenantRows } = await supabase
          .from('tenants')
          .select('name, logo_url, created_at, settings, slug')
          .or(
            [
              cleanSlug ? `slug.eq.${cleanSlug}` : '',
              cleanId ? `id.eq.${cleanId}` : ''
            ]
              .filter(Boolean)
              .join(',')
          )
          .limit(1);

        const tenant = tenantRows?.[0] as any;
        if (tenant) {
          if (tenant.name) merged.name = tenant.name;
          if (tenant.logo_url) merged.logoUrl = tenant.logo_url;
          if (tenant.created_at) merged.createdAt = tenant.created_at;
          const st = tenant.settings || {};
          if (st.city) merged.city = st.city;
          if (st.country || st.merchantCountry) merged.country = st.country || st.merchantCountry;
          if (st.address) merged.address = st.address;
          if (st.whatsappPhone || st.phone) merged.whatsappPhone = st.whatsappPhone || st.phone;
          if (Number.isFinite(Number(st.latitude)) && Number.isFinite(Number(st.longitude))) {
            merged.lat = Number(st.latitude);
            merged.lng = Number(st.longitude);
          }
        }
      } catch {}

      try {
        // 2. Table merchants / universes (date création, KYC ville/pays/adresse, GPS)
        if (lookupIds.length > 0) {
          const { data: merchRows } = await supabase
            .from('merchants')
            .select('name, created_at, sector, kyc, city, country, address, phone')
            .in('id', lookupIds)
            .limit(1);
          const m = merchRows?.[0] as any;
          if (m) {
            if (!merged.createdAt && m.created_at) merged.createdAt = m.created_at;
            if (!merged.category && m.sector) merged.category = m.sector;
            const k = m.kyc || {};
            if (!merged.city && (m.city || k.city)) merged.city = m.city || k.city;
            if (!merged.country && (m.country || k.country)) merged.country = m.country || k.country;
            if (!merged.address && (m.address || k.address || k.neighborhood)) {
              merged.address = m.address || k.address || k.neighborhood;
            }
            if (!merged.whatsappPhone && (m.phone || k.phone)) merged.whatsappPhone = m.phone || k.phone;
            if (Number.isFinite(Number(k.latitude)) && Number.isFinite(Number(k.longitude))) {
              merged.lat = Number(k.latitude);
              merged.lng = Number(k.longitude);
            }
          }
        }
      } catch {}

      try {
        // 3. app_registry theme_config (created_at fallback)
        if (!merged.createdAt && lookupIds.length > 0) {
          const { data: regRows } = await supabase
            .from('app_registry')
            .select('created_at, config_json')
            .eq('module_key', 'theme_config')
            .in('tenant_id', lookupIds)
            .limit(1);
          const r = regRows?.[0] as any;
          if (r) {
            if (r.created_at) merged.createdAt = r.created_at;
            const c = r.config_json?.customConfig || {};
            if (!merged.city && c.city) merged.city = c.city;
            if (!merged.country && (c.merchantCountry || c.country)) merged.country = c.merchantCountry || c.country;
            if (!merged.address && c.address) merged.address = c.address;
          }
        }
      } catch {}

      if (!cancelled) {
        setCloudMeta(merged);
        setLoadingCloud(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, storeId, storeSlug, storeConfig?.id, storeConfig?.slug]);

  const details = useMemo<ResolvedStoreDetails>(
    () => ({
      name: cloudMeta.name || baseDetails.name,
      logoUrl: cloudMeta.logoUrl || baseDetails.logoUrl,
      description: cloudMeta.description || baseDetails.description,
      category: cloudMeta.category || baseDetails.category,
      createdAt: cloudMeta.createdAt || baseDetails.createdAt,
      whatsappPhone: cloudMeta.whatsappPhone || baseDetails.whatsappPhone,
      country: cloudMeta.country || baseDetails.country,
      city: cloudMeta.city || baseDetails.city,
      address: cloudMeta.address || baseDetails.address,
      lat: cloudMeta.lat ?? baseDetails.lat ?? null,
      lng: cloudMeta.lng ?? baseDetails.lng ?? null,
      verified: cloudMeta.verified ?? baseDetails.verified
    }),
    [baseDetails, cloudMeta]
  );

  const locationQuery = useMemo(() => {
    const parts = [details.address, details.city, details.country]
      .map((s) => String(s || '').trim())
      .filter((s) => s && !/^en ligne$/i.test(s));
    return Array.from(new Set(parts)).join(', ');
  }, [details.address, details.city, details.country]);

  // Géocodage automatique via API OpenStreetMap Nominatim si Ville/Adresse/Pays renseignés sans coordonnées GPS
  useEffect(() => {
    if (!isOpen) return;
    if (details.lat !== null && details.lng !== null) {
      setGeocodedCoords({ lat: details.lat, lng: details.lng });
      return;
    }
    if (!locationQuery) {
      setGeocodedCoords(null);
      return;
    }

    let cancelled = false;
    setGeocoding(true);
    fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(locationQuery)}`,
      { headers: { Accept: 'application/json' } }
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (cancelled) return;
        const first = Array.isArray(rows) ? rows[0] : null;
        const lat = Number(first?.lat);
        const lng = Number(first?.lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          setGeocodedCoords({ lat, lng });
        } else {
          setGeocodedCoords(null);
        }
      })
      .catch(() => {
        if (!cancelled) setGeocodedCoords(null);
      })
      .finally(() => {
        if (!cancelled) setGeocoding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, details.lat, details.lng, locationQuery]);

  if (!isOpen) return null;

  const cleanPhone = String(details.whatsappPhone || '').replace(/[^0-9+]/g, '');
  const cleanWaDigits = cleanPhone.replace(/^\+/, '');
  const formattedCreatedAt = formatFrenchDate(details.createdAt);

  const hasCoords = Boolean(geocodedCoords);
  const mapEmbedUrl = hasCoords
    ? `https://maps.google.com/maps?q=${geocodedCoords!.lat},${geocodedCoords!.lng}&z=15&output=embed`
    : locationQuery
      ? `https://maps.google.com/maps?q=${encodeURIComponent(locationQuery)}&z=13&output=embed`
      : null;

  const directionsUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${geocodedCoords!.lat},${geocodedCoords!.lng}`
    : locationQuery
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationQuery)}`
      : null;

  const handleCopyPhone = async () => {
    if (!details.whatsappPhone) return;
    try {
      await navigator.clipboard.writeText(details.whatsappPhone);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[240] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bleu Royal */}
        <div className="px-4 py-3.5 bg-[#0056D2] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {details.logoUrl ? (
              <img
                src={details.logoUrl}
                alt={details.name}
                className="w-10 h-10 rounded-xl object-cover bg-white border border-white/25 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-black truncate">{details.name}</h3>
                {details.verified && <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />}
              </div>
              <p className="text-[11px] text-blue-100 truncate">
                {details.category || 'Informations officielles de la boutique'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les informations"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corps scrollable */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {details.description && (
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-2xl p-3">
              {details.description}
            </p>
          )}

          {/* Fiche d'identité de la boutique */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5">
              <Store className="w-4 h-4 text-[#0056D2] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nom de la boutique</div>
                <div className="text-xs font-extrabold text-slate-900 truncate">{details.name}</div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-[#0056D2] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Date de création</div>
                <div className="text-xs font-extrabold text-slate-900">
                  {loadingCloud && !formattedCreatedAt
                    ? 'Chargement...'
                    : formattedCreatedAt || 'Boutique active'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5">
              <Globe className="w-4 h-4 text-[#0056D2] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pays</div>
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {details.country || 'Non renseigné'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#0056D2] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ville / Adresse</div>
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {[details.city, details.address].filter(Boolean).join(' — ') || 'Boutique en ligne'}
                </div>
              </div>
            </div>
          </div>

          {/* Numéro WhatsApp & Appel */}
          {cleanPhone && (
            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">WhatsApp &amp; Appel</div>
                  <div className="text-xs sm:text-sm font-black text-slate-900 font-mono truncate">
                    {details.whatsappPhone}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="p-2 rounded-xl bg-white border border-emerald-200 text-slate-700 hover:text-[#0056D2] transition cursor-pointer"
                  title="Copier le numéro"
                >
                  {copiedPhone ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
                <a
                  href={`tel:${cleanPhone}`}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition"
                  title="Appeler"
                  aria-label="Appeler la boutique"
                >
                  <Phone className="w-4 h-4" />
                </a>
                {cleanWaDigits && (
                  <a
                    href={`https://wa.me/${cleanWaDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-black flex items-center gap-1 transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Carte interactive de localisation de la boutique (si renseignée) */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
            <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                <MapPin className="w-4 h-4 text-[#0056D2]" />
                <span>Localisation de la boutique</span>
              </div>
              {directionsUrl && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0056D2] hover:bg-[#0044A8] text-white text-[10.5px] font-bold transition"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Itinéraire GPS</span>
                </a>
              )}
            </div>

            {mapEmbedUrl ? (
              <div className="relative w-full h-52 sm:h-56 bg-slate-200">
                {geocoding && (
                  <div className="absolute inset-0 z-10 bg-white/70 flex items-center justify-center gap-2 text-xs font-bold text-slate-600">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0056D2]" />
                    <span>Localisation sur la carte...</span>
                  </div>
                )}
                <iframe
                  title={`Carte de ${details.name}`}
                  src={mapEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="p-5 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
                <Info className="w-5 h-5 text-slate-400" />
                <span>Localisation physique non renseignée par le marchand (boutique en ligne).</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoreInfoModal;
