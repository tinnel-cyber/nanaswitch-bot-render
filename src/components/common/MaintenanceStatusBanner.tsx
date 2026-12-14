import React, { useEffect, useState } from 'react';
import { AlertTriangle, X, MessageCircle } from 'lucide-react';

interface MaintenanceInfo {
  active: boolean;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
}

/**
 * Point 31 : Bandeau de maintenance programmable + lien d'escalade WhatsApp Support officiel (+226 66 78 29 20)
 */
export const MaintenanceStatusBanner: React.FC = () => {
  const [maintenance, setMaintenance] = useState<MaintenanceInfo | null>(null);
  const [supportLink, setSupportLink] = useState<string>('https://wa.me/22666782920');
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/system/status');
        if (!res.ok) return;
        const json = await res.json();
        if (!mounted) return;
        if (json?.supportWhatsappLink) setSupportLink(json.supportWhatsappLink);
        if (json?.maintenance?.active && json?.maintenance?.message) {
          setMaintenance(json.maintenance);
        } else {
          setMaintenance(null);
        }
      } catch {}
    };
    fetchStatus();
    const timer = setInterval(fetchStatus, 180_000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  if (!maintenance || !maintenance.active || dismissed) return null;

  const toneClass =
    maintenance.severity === 'critical'
      ? 'bg-rose-600 text-white border-rose-400/50'
      : maintenance.severity === 'info'
      ? 'bg-blue-700 text-white border-blue-400/50'
      : 'bg-amber-500 text-slate-950 border-amber-300/60';

  return (
    <div
      role="status"
      className={`fixed top-0 left-0 right-0 z-[9995] px-3 py-2 border-b shadow-lg flex items-center justify-between gap-3 text-xs font-bold ${toneClass}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span className="truncate">{maintenance.message}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <a
          href={`${supportLink}?text=${encodeURIComponent('Bonjour Support Nanasore (+226 66 78 29 20), besoin d’assistance urgente.')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1 rounded-lg bg-black/20 hover:bg-black/30 inline-flex items-center gap-1 text-[11px] font-black transition"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Support +226 66 78 29 20</span>
        </a>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Fermer le bandeau"
          className="p-1 rounded-lg hover:bg-black/20 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default MaintenanceStatusBanner;
