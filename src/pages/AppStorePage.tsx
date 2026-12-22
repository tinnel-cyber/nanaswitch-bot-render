import React, { useState } from 'react';
import { ArrowLeft, Wrench } from 'lucide-react';
import { ThemeMarketplaceModal } from '../components/storeBuilder/ThemeMarketplaceModal';

interface AppStorePageProps {
  defaultAuthorName?: string;
  onBackToDashboard?: () => void;
  onOpenBuilder?: () => void;
}

export const AppStorePage: React.FC<AppStorePageProps> = ({
  defaultAuthorName = 'Mon Studio',
  onBackToDashboard,
  onOpenBuilder
}) => {
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const triggerNotify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  return (
    <div className="min-h-screen w-full bg-[#08080c] text-white flex flex-col">
      {/* Barre supérieure de navigation dédiée /app-store */}
      <div className="bg-[#0e0e16] border-b border-white/10 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (onBackToDashboard) {
                onBackToDashboard();
              } else if (typeof window !== 'undefined') {
                window.location.href = '/dashboard';
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour Dashboard</span>
          </button>
          <span className="text-xs text-slate-400 hidden sm:inline">
            Route dédiée <code className="text-blue-400 font-semibold">/app-store</code> • FlexMarket Pro
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onOpenBuilder) {
              onOpenBuilder();
            } else if (typeof window !== 'undefined') {
              window.location.href = '/dashboard';
            }
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white transition"
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>Ouvrir mon Builder</span>
        </button>
      </div>

      {/* Toast flottant */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[10000] bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-2xl border border-emerald-400/40">
          {toastMsg}
        </div>
      )}

      {/* FlexMarket Pro en mode pleine page */}
      <div className="flex-1">
        <ThemeMarketplaceModal
          isOpen={true}
          isPageMode={true}
          onClose={() => {
            if (onBackToDashboard) {
              onBackToDashboard();
            } else if (typeof window !== 'undefined') {
              window.location.href = '/dashboard';
            }
          }}
          defaultAuthorName={defaultAuthorName}
          currentProject={{
            title: 'Mon Projet FlexStudio',
            subtitle: 'Projet créé depuis FlexMarket Pro',
            primaryColor: '#1d4ed8',
            accentColor: '#6366f1',
            bgColor: '#08080c',
            pages: [{ id: 'home', name: 'Accueil' }],
            stepsData: {}
          }}
          onNotify={triggerNotify}
          onInstallTheme={(theme) => {
            try {
              localStorage.setItem('nana_pending_cloned_kit_v1', JSON.stringify(theme));
            } catch {}
            triggerNotify(`🚀 "${theme.name}" prêt ! Redirection vers votre Builder...`);
            setTimeout(() => {
              if (onOpenBuilder) {
                onOpenBuilder();
              } else if (typeof window !== 'undefined') {
                window.location.href = '/dashboard';
              }
            }, 600);
          }}
        />
      </div>
    </div>
  );
};

export default AppStorePage;
