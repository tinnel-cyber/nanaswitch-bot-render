import React, { useState } from 'react';
import { PlatformLegalConfig } from '../../types';
import { ESCROW_USAGE_CLAUSES_TEXT } from '../../utils/supabaseDataService';
import { playTapBeep } from '../../utils/audio';
import {
  FileText,
  ShieldCheck,
  X,
  Printer,
  Calendar,
  Scale,
  Award
} from 'lucide-react';

export type LegalDocTab = 'LEGAL_MENTIONS' | 'PRIVACY_POLICY' | 'ESCROW_CLAUSES' | 'AMBASSADOR_RULES';

const AMBASSADOR_RULES_TEXT = `# Règles du Programme Ambassadeurs & Agences Locales Nanasore (Version 2026.1)

## 1. Rôle et Périmètre de l'Ambassadeur
L'Ambassadeur (ou Agence Locale) accompagne les commerçants, formateurs et entreprises dans la création, la configuration du catalogue et le démarrage de leur boutique Nanasore. L'Ambassadeur agit en qualité de partenaire indépendant.

## 2. Rémunération & Commissions Conditionnées
- **Prime d'acquisition (50 % cash)** : créditée exclusivement après encaissement réel et vérifié du premier paiement d'abonnement du marchand parrainé.
- **Revenu récurrent (20 % mensuels)** : versé sur les renouvellements tant que l'Ambassadeur conserve le statut **Ambassadeur Actif** (accompagnement effectif et boutiques actives).
- **Seuil minimal de retrait** : 5 000 F CFA sur compte Mobile Money vérifié.

## 3. Onboarding 90 Jours (4 Jalons Obligatoires)
Chaque marchand accompagné doit être guidé sur 4 étapes de maîtrise durant les 90 premiers jours : (1) Catalogue prêt, (2) 1re vente encaissée, (3) Consultation du solde NaNa Wallet, (4) 1er retrait autonome.

## 4. Mandat de Gestion Déléguée (OHADA / DocuSign) & Isolation du NaNa Wallet
- Au-delà de 3 mois d'accompagnement, toute gestion continue de la boutique nécessite un **Mandat de Gestion Déléguée** signé électroniquement via DocuSign Hub.
- Le propriétaire conserve la souveraineté totale : il peut **révoquer l'accès en 1 clic** à tout moment.
- **Isolation financière absolue** : un Ambassadeur ou Gestionnaire délégué n'a jamais accès au NaNa Wallet, ni aux retraits Mobile Money, ni aux paramètres bancaires du marchand.

## 5. Conformité & Anti-Fraude
Toute création de comptes fictifs, démarchage trompeur ou tentative de contournement des règles de sécurité entraîne la suspension immédiate du compte Ambassadeur et l'annulation des primes non acquises.`;

function renderInlineMarkdown(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderMarkdownContent(markdown: string): React.ReactNode[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let ulItems: React.ReactNode[] = [];
  let olItems: React.ReactNode[] = [];

  const flushLists = (keyPrefix: number) => {
    if (ulItems.length > 0) {
      blocks.push(
        <ul
          key={`ul-${keyPrefix}`}
          className="list-disc pl-5 space-y-1.5 text-slate-300 text-xs sm:text-[13px] leading-relaxed"
        >
          {ulItems}
        </ul>
      );
      ulItems = [];
    }
    if (olItems.length > 0) {
      blocks.push(
        <ol
          key={`ol-${keyPrefix}`}
          className="list-decimal pl-5 space-y-1.5 text-slate-300 text-xs sm:text-[13px] leading-relaxed"
        >
          {olItems}
        </ol>
      );
      olItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushLists(idx);
      return;
    }

    if (line.startsWith('# ')) {
      flushLists(idx);
      blocks.push(
        <h1
          key={`h1-${idx}`}
          className="text-base sm:text-lg font-black text-white border-b border-slate-800 pb-2 pt-1"
        >
          {renderInlineMarkdown(line.slice(2).trim())}
        </h1>
      );
      return;
    }

    if (line.startsWith('## ')) {
      flushLists(idx);
      blocks.push(
        <h2
          key={`h2-${idx}`}
          className="text-sm sm:text-[15px] font-extrabold text-blue-400 pt-3"
        >
          {renderInlineMarkdown(line.slice(3).trim())}
        </h2>
      );
      return;
    }

    if (line.startsWith('### ')) {
      flushLists(idx);
      blocks.push(
        <h3
          key={`h3-${idx}`}
          className="text-xs sm:text-sm font-bold text-slate-100 pt-2"
        >
          {renderInlineMarkdown(line.slice(4).trim())}
        </h3>
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('• ')) {
      if (olItems.length > 0) flushLists(idx);
      ulItems.push(
        <li key={`li-${idx}`}>
          {renderInlineMarkdown(line.slice(2).trim())}
        </li>
      );
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (ulItems.length > 0) flushLists(idx);
      olItems.push(
        <li key={`oli-${idx}`}>
          {renderInlineMarkdown(orderedMatch[1].trim())}
        </li>
      );
      return;
    }

    flushLists(idx);
    blocks.push(
      <p key={`p-${idx}`} className="text-slate-300 text-xs sm:text-[13px] leading-relaxed">
        {renderInlineMarkdown(line)}
      </p>
    );
  });

  flushLists(lines.length);
  return blocks;
}

interface LegalDocModalProps {
  isOpen: boolean;
  initialDoc?: LegalDocTab;
  onClose: () => void;
  legalConfig?: PlatformLegalConfig | null;
}

export const LegalDocModal: React.FC<LegalDocModalProps> = ({
  isOpen,
  initialDoc = 'LEGAL_MENTIONS',
  onClose,
  legalConfig,
}) => {
  const [activeTab, setActiveTab] = useState<LegalDocTab>(initialDoc);

  // Synchronise avec la demande d'ouverture
  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialDoc);
    }
  }, [isOpen, initialDoc]);

  if (!isOpen) return null;

  const contentToDisplay =
    activeTab === 'LEGAL_MENTIONS'
      ? legalConfig?.legal_mentions_content || 'CGU/CGV et Mentions Légales en cours de chargement...'
      : activeTab === 'ESCROW_CLAUSES'
      ? ESCROW_USAGE_CLAUSES_TEXT
      : activeTab === 'AMBASSADOR_RULES'
      ? AMBASSADOR_RULES_TEXT
      : legalConfig?.privacy_policy_content || 'Politique de Confidentialité en cours de chargement...';

  const docTitle =
    activeTab === 'LEGAL_MENTIONS'
      ? 'CGU / CGV & Mentions Légales'
      : activeTab === 'ESCROW_CLAUSES'
      ? 'Clauses d’Usage Escrow, Sanctions & Litiges'
      : activeTab === 'AMBASSADOR_RULES'
      ? 'Règles du Programme Ambassadeurs'
      : 'Politique de Confidentialité & Données Marchandes';

  const handlePrint = () => {
    playTapBeep();
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête avec onglets */}
        <div className="shrink-0 px-5 pt-5 pb-3 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                {activeTab === 'LEGAL_MENTIONS' ? (
                  <FileText className="w-5 h-5" />
                ) : activeTab === 'ESCROW_CLAUSES' ? (
                  <Scale className="w-5 h-5 text-amber-400" />
                ) : activeTab === 'AMBASSADOR_RULES' ? (
                  <Award className="w-5 h-5 text-amber-300" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-black text-white tracking-wide">
                  {docTitle}
                </h3>
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>Nanasore • Entreprise Konkobo Pousbila Telecom</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Calendar className="w-3 h-3" />
                    Mise à jour : {legalConfig?.lastUpdated || '16 Décembre 2026'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onClose();
              }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              title="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Onglets de sélection */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/70 p-1 rounded-xl border border-slate-800/80">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveTab('LEGAL_MENTIONS');
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'LEGAL_MENTIONS'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Mentions Légales</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveTab('PRIVACY_POLICY');
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'PRIVACY_POLICY'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Confidentialité</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveTab('AMBASSADOR_RULES');
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'AMBASSADOR_RULES'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Ambassadeurs</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveTab('ESCROW_CLAUSES');
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'ESCROW_CLAUSES'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Escrow</span>
            </button>
          </div>
        </div>

        {/* Corps du texte (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5 text-slate-300 text-xs sm:text-sm leading-relaxed font-sans">
          {renderMarkdownContent(contentToDisplay)}
        </div>

        {/* Pied de la modale */}
        <div className="shrink-0 px-5 py-3.5 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs transition cursor-pointer shadow-lg shadow-blue-600/20 active:scale-95"
          >
            Fermer la fenêtre
          </button>
        </div>
      </div>
    </div>
  );
};

export default LegalDocModal;
