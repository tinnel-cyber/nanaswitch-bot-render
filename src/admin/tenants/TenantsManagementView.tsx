import React, { useState, useEffect, useMemo } from 'react';
import { 
  Store, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Crown, 
  ShieldCheck, 
  MoreVertical, 
  UserX, 
  UserCheck, 
  Eye, 
  EyeOff,
  ExternalLink,
  RefreshCw,
  Mail,
  Phone
} from 'lucide-react';
import { 
  getSuperAdminSettingsLocal, 
  saveSuperAdminSettings, 
  SuperAdminSettings,
  isDemoStore
} from '../../services/superAdminService';
import { SaasStore, StoreApprovalStatus } from '../../types';
import { 
  fetchOrganizationsAsStoresFromSupabase,
  syncStoreApprovalToSupabase 
} from '../../services/superAdminSupabaseService';

interface MarketModerationReport {
  id: string;
  targetType: 'store' | 'product';
  storeId: string;
  productId?: string | null;
  productName?: string | null;
  reason: string;
  status: string;
  createdAt: string;
}

export const TenantsManagementView: React.FC = () => {
  const [settings, setSettings] = useState<SuperAdminSettings>(() => getSuperAdminSettingsLocal() || {});
  const [liveSupabaseStores, setLiveSupabaseStores] = useState<SaasStore[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'SUSPENDED'>('ALL');
  const [isSaving, setIsSaving] = useState(false);

  // Modération NaNa Market : signalements + masquage produit 1 clic
  const [reports, setReports] = useState<MarketModerationReport[]>([]);
  const [modProductId, setModProductId] = useState('');
  const [modStoreId, setModStoreId] = useState('');
  const [modReason, setModReason] = useState('');
  const [modFeedback, setModFeedback] = useState<string | null>(null);

  const loadModerationReports = async () => {
    try {
      const { supabase } = await import('../../lib/supabase');
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token || '';
      const res = await fetch('/api/admin/moderation/reports', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.reports)) setReports(json.reports);
      }
    } catch {}
  };

  const handleHideOrRestoreProduct = async (productId: string, storeId: string, hide: boolean, reason?: string) => {
    const cleanProd = productId.trim();
    if (!cleanProd) {
      setModFeedback('Veuillez saisir un ID Produit.');
      return;
    }
    setIsSaving(true);
    setModFeedback(null);
    try {
      const { supabase } = await import('../../lib/supabase');
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token || '';
      const res = await fetch('/api/admin/moderation/hide-product', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          productId: cleanProd,
          storeId: storeId.trim(),
          hide,
          reason: (reason || modReason || 'Modération Super Admin').trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setModFeedback(json.message || (hide ? 'Produit masqué instantanément.' : 'Produit rétabli.'));
        setModProductId('');
        setModReason('');
      } else {
        setModFeedback(json?.error || 'Erreur lors de la modération du produit.');
      }
    } catch {
      setModFeedback('Erreur réseau lors de la modération du produit.');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const refreshData = () => {
      fetchOrganizationsAsStoresFromSupabase().then((stores) => {
        setLiveSupabaseStores(stores.filter(s => !isDemoStore(s)));
      });
      setSettings(getSuperAdminSettingsLocal() || {});
      loadModerationReports();
    };

    refreshData();

    window.addEventListener('superAdminUpdated', refreshData);
    window.addEventListener('nana_kyc_submission_created', refreshData);
    window.addEventListener('nana_kyc_status_changed', refreshData);
    return () => {
      window.removeEventListener('superAdminUpdated', refreshData);
      window.removeEventListener('nana_kyc_submission_created', refreshData);
      window.removeEventListener('nana_kyc_status_changed', refreshData);
    };
  }, []);

  const allStores: SaasStore[] = useMemo(() => {
    // Uniquement les boutiques réelles issues de Supabase, zéro boutique hardcodée
    return liveSupabaseStores.filter(s => !isDemoStore(s)).map((store) => {
      const liveStatus = settings.approvalStatuses?.[store.id] || store.approvalStatus || 'APPROVED';
      return { ...store, approvalStatus: liveStatus };
    });
  }, [liveSupabaseStores, settings]);

  const filteredStores = useMemo(() => {
    return allStores.filter((store) => {
      const matchesSearch = 
        store.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        store.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (store.ownerEmail || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesFilter = statusFilter === 'ALL' || store.approvalStatus === statusFilter;
      return matchesSearch && matchesFilter;
    });
  }, [allStores, searchTerm, statusFilter]);

  const handleUpdateStatus = async (storeId: string, newStatus: StoreApprovalStatus) => {
    setIsSaving(true);
    try {
      const currentStatuses = { ...(settings.approvalStatuses || {}) };
      currentStatuses[storeId] = newStatus;

      // Sauvegarde Supabase SQL & Locale + masquage/rétablissement instantané dans NaNa Market
      await syncStoreApprovalToSupabase(storeId, newStatus);
      await saveSuperAdminSettings({ approvalStatuses: currentStatuses });

      if (newStatus === 'SUSPENDED' || newStatus === 'REJECTED' || newStatus === 'APPROVED') {
        try {
          const { supabase } = await import('../../lib/supabase');
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData?.session?.access_token || '';
          await fetch('/api/admin/moderation/hide-store', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              storeId,
              hide: newStatus === 'SUSPENDED' || newStatus === 'REJECTED',
              reason: newStatus === 'SUSPENDED' ? 'Boutique suspendue par le Super Admin' : 'Statut mis à jour',
            }),
          });
        } catch {}
      }

      setSettings((prev) => ({
        ...prev,
        approvalStatuses: currentStatuses
      }));
    } catch (err) {
      console.error('Erreur mise à jour statut boutique:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Title & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <Store className="w-7 h-7 text-indigo-400" />
            <span>Gestion des Marchands & Boutiques</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Gouvernance complète des boutiques connectées : validation KYC, approbations, suspensions et attribution de forfaits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300">
            {allStores.length} Boutiques au Total
          </span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Rechercher par nom de boutique, identifiant ou email marchand..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900/60 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {(['ALL', 'APPROVED', 'PENDING', 'SUSPENDED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {st === 'ALL' ? 'Tous' : st === 'APPROVED' ? 'Approuvés' : st === 'PENDING' ? 'En Attente' : 'Suspendus'}
            </button>
          ))}
        </div>
      </div>

      {/* Stores Table */}
      <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Boutique & Propriétaire</th>
                <th className="py-3.5 px-4">Forfait Actif</th>
                <th className="py-3.5 px-4">Statut Approbation</th>
                <th className="py-3.5 px-4">Ventes & Volume</th>
                <th className="py-3.5 px-4 text-right">Actions de Modération</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {filteredStores.map((store) => (
                <tr key={store.id} className="hover:bg-slate-800/20 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center font-bold text-white uppercase text-xs shrink-0">
                        {store.name.substring(0, 2)}
                      </div>
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{store.name}</span>
                          <span className="text-[10px] text-slate-500 font-mono">({store.id})</span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                          {store.ownerEmail && (
                            <span className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-500" />
                              {store.ownerEmail}
                            </span>
                          )}
                          {store.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-500" />
                              {store.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold text-[11px] uppercase">
                      <Crown className="w-3 h-3" />
                      {store.plan || 'Commerçant'}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] uppercase ${
                      store.approvalStatus === 'APPROVED'
                        ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                        : store.approvalStatus === 'PENDING'
                        ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                        : 'bg-red-500/10 border border-red-500/20 text-red-400'
                    }`}>
                      {store.approvalStatus === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                      {store.approvalStatus === 'PENDING' && <AlertTriangle className="w-3 h-3" />}
                      {store.approvalStatus === 'SUSPENDED' && <XCircle className="w-3 h-3" />}
                      {store.approvalStatus}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-slate-300 font-medium">
                    {store.salesCount || 0} ventes
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {store.approvalStatus !== 'APPROVED' && (
                        <button
                          disabled={isSaving}
                          onClick={() => handleUpdateStatus(store.id, 'APPROVED')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] uppercase tracking-wider transition-all flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Approuver</span>
                        </button>
                      )}

                      {store.approvalStatus !== 'SUSPENDED' && (
                        <button
                          disabled={isSaving}
                          onClick={() => handleUpdateStatus(store.id, 'SUSPENDED')}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white font-bold text-[11px] uppercase tracking-wider transition-all flex items-center gap-1"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Suspendre</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredStores.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Store className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="font-bold text-slate-300">Aucune boutique enregistrée pour le moment</p>
                    <p className="text-xs text-slate-500 mt-1">La plateforme est propre et prête à accueillir vos premiers marchands.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Panneau Modération NaNa Market : Masquage Produit 1 clic & Signalements */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-rose-400" />
              <span>Modération Produits &amp; Signalements NaNa Market</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Masquez instantanément un produit frauduleux du flux public sans suspendre toute la boutique.
            </p>
          </div>
          <button
            type="button"
            onClick={loadModerationReports}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualiser ({reports.length})</span>
          </button>
        </div>

        {/* Formulaire Masquage / Rétablissement Produit direct */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={modProductId}
            onChange={(e) => setModProductId(e.target.value)}
            placeholder="ID du produit à masquer"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-rose-500"
          />
          <input
            type="text"
            value={modStoreId}
            onChange={(e) => setModStoreId(e.target.value)}
            placeholder="ID Boutique (optionnel)"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-rose-500"
          />
          <input
            type="text"
            value={modReason}
            onChange={(e) => setModReason(e.target.value)}
            placeholder="Motif (ex: Contrefaçon / Arnaque)"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-rose-500"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSaving || !modProductId.trim()}
              onClick={() => handleHideOrRestoreProduct(modProductId, modStoreId, true)}
              className="flex-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Masquer</span>
            </button>
            <button
              type="button"
              disabled={isSaving || !modProductId.trim()}
              onClick={() => handleHideOrRestoreProduct(modProductId, modStoreId, false)}
              className="px-3 py-2 rounded-xl bg-emerald-600/80 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Rétablir</span>
            </button>
          </div>
        </div>

        {modFeedback && (
          <div className="text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
            {modFeedback}
          </div>
        )}

        {/* Liste des signalements clients reçus */}
        {reports.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Signalements reçus ({reports.length})
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {reports.slice(0, 20).map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-black uppercase">
                        {r.targetType === 'product' ? 'Produit' : 'Boutique'}
                      </span>
                      <span className="font-mono text-slate-300 truncate">
                        {r.targetType === 'product' ? `${r.productName || r.productId}` : r.storeId}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-1">{r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.targetType === 'product' && r.productId && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleHideOrRestoreProduct(r.productId!, r.storeId, true, r.reason)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Masquer le produit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleUpdateStatus(r.storeId, 'SUSPENDED')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white text-[11px] font-bold cursor-pointer"
                    >
                      Suspendre boutique
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TenantsManagementView;
