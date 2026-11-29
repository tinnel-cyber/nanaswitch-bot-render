'use client';

import React, { useState, useEffect } from 'react';
import {
  Mail,
  Layout,
  Send,
  CreditCard,
  Zap,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Clock,
  Award
} from 'lucide-react';
import { EmailBuilderStudio } from '@/components/tenant/email/EmailBuilderStudio';
import { CampaignDispatcher } from '@/components/tenant/email/CampaignDispatcher';
import { QuotaMonetizationStore } from '@/components/tenant/email/QuotaMonetizationStore';
import { CampaignAnalyticsHub } from '@/components/tenant/email/CampaignAnalyticsHub';
import { supabase } from '@/src/lib/supabase';
import { fetchLiveApiWithFailover } from '@/src/config/liveStreamConfig';

type TabType = 'studio' | 'dispatch' | 'store' | 'analytics';

export default function TenantEmailingDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabType>('studio');
  const [tenantId, setTenantId] = useState<string>('');
  const [emailCredits, setEmailCredits] = useState<number>(0);
  const [isLoadingCredits, setIsLoadingCredits] = useState<boolean>(true);
  const [savedTemplateHtml, setSavedTemplateHtml] = useState<string>('');
  const [savedSubject, setSavedSubject] = useState<string>('');
  const [savedSenderName, setSavedSenderName] = useState<string>('Ma Boutique Pro');
  const [savedSenderEmail, setSavedSenderEmail] = useState<string>('contact@nanasore.com');
  const [flashBanner, setFlashBanner] = useState<string | null>(null);

  // Charger le vrai tenantId (priorité à l'Univers actif) & le vrai solde `email_credits` depuis Supabase
  useEffect(() => {
    let active = true;
    const loadTenantAndCredits = async () => {
      try {
        const { data: authData } = await supabase.auth.getUser();
        const user = authData?.user;
        if (!active) return;

        if (user) {
          const activeUniverseId =
            typeof window !== 'undefined' ? localStorage.getItem('nana_current_app_id') : null;
          const resolvedTid =
            (activeUniverseId && activeUniverseId !== 'store-nana-1')
              ? activeUniverseId
              : String(user.user_metadata?.tenant_id || user.user_metadata?.store_id || user.id);
          setTenantId(resolvedTid);
          if (user.email) setSavedSenderEmail(user.email);
          if (user.user_metadata?.store_name || user.user_metadata?.full_name) {
            setSavedSenderName(String(user.user_metadata.store_name || user.user_metadata.full_name));
          }

          const { data: tenantRow } = await supabase
            .from('tenants')
            .select('email_credits')
            .eq('id', resolvedTid)
            .maybeSingle();

          if (active) {
            setEmailCredits(typeof tenantRow?.email_credits === 'number' ? tenantRow.email_credits : 0);
          }
        }
      } catch {
        // non-blocking
      } finally {
        if (active) setIsLoadingCredits(false);
      }
    };

    loadTenantAndCredits();

    const onUniverseChanged = () => {
      loadTenantAndCredits();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('nana_active_universe_changed', onUniverseChanged);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('nana_active_universe_changed', onUniverseChanged);
      }
    };
  }, []);

  const handleTemplateSave = (html: string, subject: string, senderName?: string, senderEmail?: string) => {
    setSavedTemplateHtml(html);
    setSavedSubject(subject);
    if (senderName) setSavedSenderName(senderName);
    if (senderEmail) setSavedSenderEmail(senderEmail);
    setFlashBanner(`Modèle "${subject || 'Sans titre'}" enregistré avec succès ! Vous pouvez maintenant le diffuser.`);
    setActiveTab('dispatch');
    setTimeout(() => setFlashBanner(null), 5000);
  };

  const handleCreditsDrained = (amount: number, serverRemaining?: number) => {
    const remaining = typeof serverRemaining === 'number' ? serverRemaining : Math.max(0, emailCredits - amount);
    setEmailCredits(remaining);
  };

  const handleRecharge = async (
    amount: number,
    packName: string,
    paymentMeta?: { transactionId?: string; paymentMethod?: string; amountPaid?: number }
  ) => {
    try {
      const resp = await fetchLiveApiWithFailover('/api/campaigns/credits/recharge', {
        method: 'POST',
        body: JSON.stringify({
          tenantId,
          creditsToAdd: amount,
          packName,
          transactionId: paymentMeta?.transactionId,
          paymentMethod: paymentMeta?.paymentMethod,
          amountPaid: paymentMeta?.amountPaid,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        if (typeof data.remainingCredits === 'number') {
          setEmailCredits(data.remainingCredits);
        } else {
          setEmailCredits((prev) => prev + amount);
        }
        setFlashBanner(
          `Paiement validé (${paymentMeta?.transactionId || 'UltimateCheckout'}) ! ${amount.toLocaleString('fr-FR')} crédits (${packName}) ajoutés à votre univers.`
        );
      } else {
        setFlashBanner(data?.error || 'Erreur lors du créditement serveur. Contactez le support avec votre référence.');
      }
    } catch {
      setFlashBanner('Erreur réseau lors de la validation serveur des crédits.');
    }
    setTimeout(() => setFlashBanner(null), 6000);
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-slate-900 pb-20">
      {/* Barre de navigation supérieure Tenant */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <a
              href="/dashboard"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-blue-600 transition-colors p-2 rounded-xl hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Tableau de Bord Marchand</span>
            </a>

            <div className="h-5 w-[1px] bg-slate-200 hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black shadow-md shadow-blue-500/20">
                <Mail className="w-4.5 h-4.5" />
              </div>
              <div>
                <h1 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                  Studio d'E-mailing & Campagnes
                  <span className="text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                    Tenant SaaS
                  </span>
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  Éditeur visuel sans code, segmentation avancée et revente de quotas Pro.
                </p>
              </div>
            </div>
          </div>

          {/* Solde & bouton recharger */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 bg-[#FBF9F5] border border-blue-200/80 rounded-2xl px-3.5 py-2 shadow-xs">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider leading-none">Crédits</p>
                <p className="text-sm font-black text-slate-900 mt-0.5 leading-none">
                  {emailCredits.toLocaleString('fr-FR')}
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('store')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center gap-1.5 cursor-pointer hover:-translate-y-0.5"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Acheter des Crédits</span>
              <span className="sm:hidden">Recharger</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Flash Banner d'action */}
        {flashBanner && (
          <div className="p-4 bg-blue-50 border border-blue-200 text-blue-950 text-xs font-bold rounded-2xl flex items-center justify-between gap-3 shadow-sm animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{flashBanner}</span>
            </div>
            {activeTab !== 'dispatch' && (
              <button
                onClick={() => setActiveTab('dispatch')}
                className="text-xs font-black text-blue-700 underline flex items-center gap-1 hover:text-blue-900 cursor-pointer"
              >
                Passer à la diffusion <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Barre d'onglets principale */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-1.5 flex items-center gap-1.5 shadow-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('studio')}
            className={`flex-1 min-w-[160px] py-3 px-4 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#FBF9F5]'
            }`}
          >
            <Layout className="w-4 h-4" />
            <span>1. Studio de Composition</span>
          </button>

          <button
            onClick={() => setActiveTab('dispatch')}
            className={`flex-1 min-w-[160px] py-3 px-4 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'dispatch'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#FBF9F5]'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>2. Diffusion & Ciblage</span>
          </button>

          <button
            onClick={() => setActiveTab('store')}
            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'store'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#FBF9F5]'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>3. Boutique de Quotas</span>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex-1 min-w-[170px] py-3 px-4 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#FBF9F5]'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>4. Analytics &amp; Domaines Pro</span>
          </button>
        </div>

        {/* Affichage du bloc actif */}
        <div className="transition-all duration-300">
          {activeTab === 'studio' && (
            <div className="space-y-4">
              <EmailBuilderStudio
                onTemplateSave={handleTemplateSave}
                initialSubject={savedSubject}
                initialSenderName={savedSenderName}
                initialSenderEmail={savedSenderEmail}
              />
            </div>
          )}

          {activeTab === 'dispatch' && (
            <div className="space-y-4">
              <CampaignDispatcher
                tenantId={tenantId}
                emailCredits={emailCredits}
                onCreditsDrained={handleCreditsDrained}
                savedTemplateHtml={savedTemplateHtml}
                savedSubject={savedSubject}
                savedSenderName={savedSenderName}
                savedSenderEmail={savedSenderEmail}
                onNavigateToStudio={() => setActiveTab('studio')}
                onNavigateToStore={() => setActiveTab('store')}
              />
            </div>
          )}

          {activeTab === 'store' && (
            <div className="space-y-4">
              <QuotaMonetizationStore
                tenantId={tenantId}
                storeName={savedSenderName}
                currentCredits={emailCredits}
                onRecharge={handleRecharge}
              />
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-4">
              <CampaignAnalyticsHub tenantId={tenantId} />
            </div>
          )}
        </div>

        {/* Pied de page informatif Tenant */}
        <footer className="mt-12 pt-8 border-t border-slate-200 text-center text-xs text-slate-400 space-y-2">
          <p className="font-semibold text-slate-500">
            Nanasore Suite E-mailing Marchand • Infrastructure SMTP Pro Haute Délivrabilité
          </p>
          <p className="text-[11px] text-slate-400">
            Conforme aux normes RGPD et directives anti-spam internationales. Vos données clients restent isolées et protégées sous chiffrement AES-256.
          </p>
        </footer>
      </main>
    </div>
  );
}
