import React, { useState } from 'react';
import {
  Award,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
  Wallet,
  MessageCircle,
  Zap,
  Lock,
} from 'lucide-react';
import { playTapBeep, playValidationBeep } from '../../utils/audio';

export interface AmbassadorLandingPageProps {
  onStartAmbassadorSignup: () => void;
  onBackToMarketplace?: () => void;
}

export const AmbassadorLandingPage: React.FC<AmbassadorLandingPageProps> = ({
  onStartAmbassadorSignup,
  onBackToMarketplace,
}) => {
  const [storesCount, setStoresCount] = useState<number>(15);
  const setupFeePerStore = 10000; // 10 000 FCFA facturé au commerçant par l'ambassadeur
  const monthlyCommissionPerStore = 3000; // 20% de commission récurrente sur abonnement Pro

  const immediateSetupRevenue = storesCount * setupFeePerStore;
  const recurringMonthlyRevenue = storesCount * monthlyCommissionPerStore;
  const firstMonthTotal = immediateSetupRevenue + recurringMonthlyRevenue;

  const handleJoinClick = () => {
    playValidationBeep();
    try {
      localStorage.setItem(
        'nana_pending_onboarding_choice',
        JSON.stringify({
          track: 'agency_pro',
          ambassadorIntent: true,
        })
      );
    } catch {}
    onStartAmbassadorSignup();
  };

  const shareText = `🚀 Opportunité 0 FCFA : gagnez de l'argent chaque mois en créant des vraies boutiques pro (façon Shopify + WhatsApp + Live Shopping) pour les commerçants de votre ville !\n\nSimulateur de gains et inscription gratuite ici : ${
    typeof window !== 'undefined' ? `${window.location.origin}/ambassadeur` : 'https://nanasore.com/ambassadeur'
  }`;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              if (onBackToMarketplace) {
                onBackToMarketplace();
              } else if (typeof window !== 'undefined') {
                window.location.href = '/marketplace';
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white cursor-pointer transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Marketplace</span>
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[11px] font-black">
            <Award className="w-3.5 h-3.5" />
            <span>Programme Ambassadeurs 20%</span>
          </div>

          <button
            type="button"
            onClick={handleJoinClick}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition"
          >
            Rejoindre
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 space-y-10">
        {/* HERO */}
        <section className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>0 FCFA d&apos;investissement • Démarrage immédiat</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            Gagnez chaque mois en créant des{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-emerald-300 to-sky-300">
              vraies boutiques pro
            </span>{' '}
            pour les commerçants de votre ville
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mx-auto">
            Des milliers de vendeurs sur WhatsApp, Facebook et TikTok veulent une vraie boutique façon Shopify mais n&apos;ont pas le temps de la créer. Créez-la pour eux en <strong>5 minutes</strong>, transférez-leur la propriété en 1 clic et touchez <strong>20 % de commission récurrente</strong> chaque mois.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleJoinClick}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20 cursor-pointer transition active:scale-95"
            >
              <Zap className="w-4 h-4" />
              <span>Devenir Ambassadeur Gratuitement</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Partager sur WhatsApp</span>
            </a>
          </div>
        </section>

        {/* SIMULATEUR DE GAINS INTERACTIF */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/80 border border-white/15 p-5 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-amber-400" />
                <span>Simulateur de revenus Ambassadeur</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Faites glisser le curseur selon le nombre de boutiques clients que vous créez.
              </p>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-300 font-black text-sm self-start sm:self-auto">
              {storesCount} {storesCount > 1 ? 'boutiques créées' : 'boutique créée'}
            </div>
          </div>

          <div className="space-y-2">
            <input
              type="range"
              min={1}
              max={100}
              value={storesCount}
              onChange={(e) => setStoresCount(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer h-2 rounded-lg bg-white/15"
            />
            <div className="flex justify-between text-[11px] font-bold text-slate-400">
              <span>1 boutique</span>
              <span>25 boutiques</span>
              <span>50 boutiques</span>
              <span>100 boutiques</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">
                Prestation de création (direct)
              </div>
              <div className="text-xl sm:text-2xl font-black text-white tabular-nums">
                {immediateSetupRevenue.toLocaleString('fr-FR')} FCFA
              </div>
              <div className="text-[11px] text-slate-400">
                Base 10 000 F facturés par boutique au commerçant
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-1">
              <div className="text-[11px] font-bold text-emerald-300 uppercase">
                Commission récurrente (20% / mois)
              </div>
              <div className="text-xl sm:text-2xl font-black text-emerald-300 tabular-nums">
                {recurringMonthlyRevenue.toLocaleString('fr-FR')} FCFA/mois
              </div>
              <div className="text-[11px] text-emerald-200/80">
                Versée chaque mois tant que vos clients sont actifs
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 space-y-1">
              <div className="text-[11px] font-bold text-amber-300 uppercase">
                Potentiel 1er mois cumulé
              </div>
              <div className="text-xl sm:text-2xl font-black text-amber-300 tabular-nums">
                {firstMonthTotal.toLocaleString('fr-FR')} FCFA
              </div>
              <div className="text-[11px] text-amber-200/80">
                Créations + commissions récurrentes
              </div>
            </div>
          </div>
        </section>

        {/* COMMENT ÇA MARCHE EN 3 ÉTAPES */}
        <section className="space-y-4">
          <h2 className="text-lg sm:text-2xl font-black text-center">
            Comment ça fonctionne en 3 étapes simples
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                icon: Users,
                title: 'Inscription gratuite (30s)',
                desc: 'Activez votre espace Ambassadeur / Agence sans aucun frais ni carte bancaire.',
              },
              {
                step: '02',
                icon: Store,
                title: 'Créez la boutique du client',
                desc: 'Depuis Clients & Équipe → Créer pour un client, choisissez un vrai thème pro et ajoutez ses premiers produits avec l’IA.',
              },
              {
                step: '03',
                icon: ShieldCheck,
                title: 'Transférez & Encaissez',
                desc: 'Envoyez le lien de transfert en 1 clic au commerçant. Il garde 100 % de ses fonds, vous touchez votre prestation + 20 % chaque mois.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-black text-slate-500 font-mono">ÉTAPE {item.step}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-white">{item.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* GARANTIE SÉCURITÉ DÉLÉGATION */}
        <section className="rounded-3xl bg-white/[0.04] border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">
                Zéro risque pour les commerçants (Architecture Sécurisée)
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Un gestionnaire/ambassadeur peut configurer les thèmes, produits et commandes mais n&apos;a jamais accès au portefeuille ni aux retraits du propriétaire. C&apos;est ce qui rassure les commerçants immédiatement.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleJoinClick}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Commencer maintenant</span>
          </button>
        </section>
      </main>
    </div>
  );
};

export default AmbassadorLandingPage;
