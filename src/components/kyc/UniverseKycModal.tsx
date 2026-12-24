import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  XCircle,
  UserCheck,
  Building2,
  User,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Camera,
  FileCheck,
} from 'lucide-react';
import { fileToDataUrl } from '../../utils/kycService';

/* MODALE DE LECTURE SIMPLE DE LA POLITIQUE DE CONFIDENTIALITÉ & CGU */
function LegalPolicyReaderModal({
  isOpen,
  initialDoc = 'privacy',
  onClose
}: {
  isOpen: boolean;
  initialDoc?: 'privacy' | 'terms';
  onClose: () => void;
}) {
  const [activeDoc, setActiveDoc] = useState<'privacy' | 'terms'>(initialDoc);

  useEffect(() => {
    setActiveDoc(initialDoc);
  }, [initialDoc]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[10000000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <h3 className="font-bold text-sm sm:text-base">
              {activeDoc === 'privacy' ? 'Politique de Confidentialité • Nanasore' : "Conditions Générales & d'Utilisation • Nanasore"}
            </h3>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
            title="Fermer"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Onglets de navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={() => setActiveDoc('privacy')}
            className={`flex-1 py-3 text-xs font-bold transition border-b-2 ${
              activeDoc === 'privacy'
                ? 'border-blue-600 text-blue-900 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Politique de Confidentialité
          </button>
          <button
            type="button"
            onClick={() => setActiveDoc('terms')}
            className={`flex-1 py-3 text-xs font-bold transition border-b-2 ${
              activeDoc === 'terms'
                ? 'border-blue-600 text-blue-900 bg-white shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Conditions Légales & d'Utilisation
          </button>
        </div>

        {/* Corps de lecture */}
        <div className="p-5 sm:p-6 overflow-y-auto text-xs text-slate-700 space-y-4 leading-relaxed">
          {activeDoc === 'privacy' ? (
            <>
              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">1. Collecte et Traitement des Données Personnelles</h4>
                <p>
                  La plateforme Nanasore applique une politique stricte de souveraineté et de confidentialité. Les données collectées (nom, numéro de téléphone, pièce d'identité officielle, selfie, documents d'entreprise RCCM et IFU) sont strictement réservées à la vérification d'identité (KYC), à la conformité financière légale, à la prévention des fraudes et à l'ouverture de votre compte marchand.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">2. Sécurité et Chiffrement des Pièces</h4>
                <p>
                  Toutes les pièces d'identité et documents officiels sont chiffrés et stockés dans un environnement sécurisé conforme aux standards bancaires et aux directives régionales sur les transactions électroniques. Vos données ne sont en aucun cas vendues, cédées ou partagées à des tiers à des fins publicitaires.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">3. Confidentialité des Transactions et Secret des Affaires</h4>
                <p>
                  Les volumes de vente, encaissements Mobile Money et cartes bancaires, historiques de caisse et fichiers clients de votre univers marchand constituent votre propriété exclusive. Nanasore s'interdit formellement toute divulgation de vos données financières ou stratégiques.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">4. Vos Droits d'Accès et de Rectification</h4>
                <p>
                  Conformément aux réglementations sur la protection des données à caractère personnel, vous disposez d'un droit permanent d'accès, d'exportation de vos données comptables et de rectification de vos informations via votre tableau de bord marchand Nanasore.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">1. Objet et Exploitation des Services</h4>
                <p>
                  Les présentes Conditions Générales d'Utilisation régissent l'accès et l'exploitation des services marchands, applications, caisses physiques et outils de commerce omnicanal hébergés au sein de l'écosystème Nanasore.
                </p>
              </div>

              <div className="bg-blue-50/70 border border-blue-200 p-3.5 rounded-xl text-blue-950">
                <h4 className="font-bold text-sm mb-1">2. Plafonds Légaux et Identification Réglementaire</h4>
                <p>
                  L'ouverture d'un Univers Marchand fixe le plafond mensuel d'encaissement légal :
                </p>
                <ul className="list-disc list-inside mt-2 space-y-1 font-medium">
                  <li><strong>Compte Particulier :</strong> Plafond de 1 000 000 FCFA / mois (commerçants physiques, formateurs, indépendants sans obligation de RCCM).</li>
                  <li><strong>Compte Entreprise :</strong> Plafond de 5 000 000 FCFA / mois (sociétés formelles avec extrait RCCM et numéro IFU vérifiés).</li>
                </ul>
                <p className="mt-2 text-[11px] text-blue-800">
                  L'ouverture du compte Univers est un acte de conformité réglementaire. Elle n'est pas une souscription payante et ne dispense pas des conditions propres aux modules payants éventuels.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">3. Engagements et Licéité des Activités</h4>
                <p>
                  Le titulaire de l'univers s'engage formellement à exercer une activité commerciale ou de formation licite. Tout acte de contrefaçon, de blanchiment, de fraude ou de fausse déclaration entraîne la suspension immédiate de l'univers et le signalement aux autorités compétentes.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-1">4. Disponibilité du Service et Règlements</h4>
                <p>
                  Nanasore s'efforce d'assurer une haute disponibilité continue du système d'encaissement. Les reversements des fonds encaissés via Mobile Money ou Carte Bancaire s'effectuent conformément aux délais réglementaires sur le compte bancaire ou numéro de portefeuille vérifié du titulaire.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition shadow-sm"
          >
            J'ai lu et compris • Fermer
          </button>
        </div>

      </div>
    </div>
  );
}

/* DYNAMIC MULTI-STEP KYC ONBOARDING MODAL */
export interface UniverseKycModalProps {
  isOpen: boolean;
  onClose: () => void;
  kycForm: any;
  setKycForm: (updater: any) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting?: boolean;
}

export function UniverseKycModal({
  isOpen,
  onClose,
  kycForm,
  setKycForm,
  onSubmit,
  submitting = false,
}: UniverseKycModalProps) {
  const handleKycSubmit = onSubmit;
  const isParticulier = kycForm.type === 'particulier';
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const [legalDocModal, setLegalDocModal] = useState<{ isOpen: boolean; doc: 'privacy' | 'terms' }>({
    isOpen: false,
    doc: 'privacy'
  });

  useEffect(() => {
    if (!isOpen) return;
    // S'assurer que le formulaire démarre tout en haut à l'ouverture pour afficher le header
    if (modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
    }
    // Bloquer le scroll du body en arrière-plan pendant que la modale est active
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Helper pour traiter la sélection d'un fichier, compresser et générer le Data URL
  const handleFileChange = async (field: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      let urlField = '';
      if (field === 'cnibRectoName') urlField = 'cnibRectoUrl';
      else if (field === 'cnibVersoName') urlField = 'cnibVersoUrl';
      else if (field === 'faceSelfieName') urlField = 'faceSelfieUrl';
      else if (field === 'managerCnibRectoName') urlField = 'managerCnibRectoUrl';
      else if (field === 'managerCnibVersoName') urlField = 'managerCnibVersoUrl';
      else if (field === 'managerSelfieName') urlField = 'managerSelfieUrl';
      else if (field === 'rccmFileName') urlField = 'rccmDocUrl';
      else if (field === 'ifuFileName') urlField = 'ifuDocUrl';

      try {
        const dataUrl = await fileToDataUrl(file);
        setKycForm(prev => ({
          ...prev,
          [field]: file.name,
          ...(urlField ? { [urlField]: dataUrl } : {})
        }));
      } catch (err) {
        setKycForm(prev => ({ ...prev, [field]: file.name }));
      }
    }
  };

  const modalContent = (
    <div 
      ref={modalScrollRef}
      className="fixed inset-0 z-[9999999] bg-slate-950/80 backdrop-blur-md overflow-y-auto overscroll-contain flex justify-center items-start p-3 sm:p-6"
    >
      <div className="bg-white w-full max-w-2xl rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 mt-2 mb-12 sm:mt-6 sm:mb-16 relative">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-5 sm:p-6 flex items-center justify-between sticky top-0 z-30 shadow-md">
          <div className="pr-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-blue-400">Nouvel Univers Marchand</span>
            <h2 className="text-xl font-bold mt-0.5">Créer un Univers</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Configurez un univers d'encaissement dédié selon votre appellation commerciale (Mode, Cosmétiques, High-Tech, Restauration...).
            </p>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-2 text-slate-400 hover:text-white rounded-full transition hover:bg-slate-800 shrink-0"
            title="Fermer"
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Form Content */}
        <form onSubmit={handleKycSubmit} className="p-6 space-y-6 text-xs">
          
          {/* STEP 1: Type Selection (Entreprise vs Particulier) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-900 block text-sm">1. Type de Compte Partenaire & Plafond Réglementaire</label>
              <span className="text-[10px] text-slate-500 font-semibold">Conformité KYC</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setKycForm({ ...kycForm, type: 'particulier' })}
                className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                  kycForm.type === 'particulier' 
                    ? 'border-[#1E40AF] bg-blue-50/50 text-blue-900 ring-2 ring-blue-600/20 shadow-sm' 
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <UserCheck className="w-6 h-6 text-[#1E40AF]" />
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Plafond 1M XOF/mois
                  </span>
                </div>
                <p className="font-bold text-sm">Compte Particulier</p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Commerçants physiques (caisse POS, boutique), formateurs, vendeurs en ligne et indépendants. CNIB/Passeport + Selfie (Sans RCCM).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setKycForm({ ...kycForm, type: 'entreprise' })}
                className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                  kycForm.type === 'entreprise' 
                    ? 'border-[#1E40AF] bg-blue-50/50 text-blue-900 ring-2 ring-blue-600/20 shadow-sm' 
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Building2 className="w-6 h-6 text-[#1E40AF]" />
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                    Plafond 5M XOF/mois
                  </span>
                </div>
                <p className="font-bold text-sm">Compte Entreprise</p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Sociétés formelles (SARL, SA, SAS, Établissements). Extrait RCCM officiel, IFU et représentant légal.
                </p>
              </button>
            </div>
            
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                <strong>Information conformité :</strong> L'ouverture de l'univers avec KYC fixe votre plafond mensuel légal d'encaissement (1M ou 5M FCFA). Elle ne constitue pas une souscription payante et ne dispense pas des conditions propres aux modules payants.
              </span>
            </div>
          </div>

          {/* ============================================================== */}
          {/* CONDITIONNEL : FORMULAIRE PARTICULIER                          */}
          {/* ============================================================== */}
          {isParticulier ? (
            <div className="space-y-5 border-t border-slate-100 pt-5 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <User className="w-4 h-4 text-[#1E40AF]" />
                <span>Informations & Pièces KYC de l'Univers Particulier</span>
              </div>

              {/* Nom de l'Univers */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Nom de l'Univers <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  required 
                  placeholder="Ex: Ma Boutique Mode & Beauté, Centre de Formation Excellence, Service Digital Express..."
                  value={kycForm.appName}
                  onChange={e => setKycForm({ ...kycForm, appName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                />
                <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">
                  <strong className="text-slate-800 font-bold">Important :</strong> Indiquez par exemple <strong>le nom de votre boutique physique ou en ligne</strong>, de votre <strong>centre de formation</strong> ou de votre <strong>service commercial</strong>. <strong className="text-blue-700">C'est ce nom d'univers qui sera affiché comme nom officiel de votre compte après validation.</strong> (Ne pas mettre le nom d'une application ou d'un module).
                </p>
              </div>

              {/* 1. Nom complet */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Nom complet du titulaire <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  required 
                  placeholder="Ex: Kaboré Wend-Panga"
                  value={kycForm.fullName}
                  onChange={e => setKycForm({ ...kycForm, fullName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* 2. Domaine d'activité / Appellation */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Appellation commerciale / Secteur d'activité <span className="text-rose-500">*</span>
                </label>
                <select
                  value={kycForm.sector}
                  onChange={e => setKycForm({ ...kycForm, sector: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white focus:outline-none focus:border-blue-600"
                >
                  <option value="E-commerce & Vente en ligne">E-commerce & Vente en ligne</option>
                  <option value="Prestations de Services & Freelance">Prestations de Services & Freelance</option>
                  <option value="Création de Contenu & Médias">Création de Contenu & Influence</option>
                  <option value="Artisanat, Mode & Création">Artisanat, Mode & Création</option>
                  <option value="Restauration & Métiers de Bouche">Restauration & Métiers de Bouche</option>
                  <option value="Éducation, Coaching & Formation">Éducation, Coaching & Formation</option>
                  <option value="Technologies & Développement Web/Mobile">Technologies & Développement Web/Mobile</option>
                  <option value="Commerce Général & Distribution">Commerce Général & Distribution</option>
                  <option value="Autres">Autres (Préciser...)</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">Sera affiché à côté du nom de l'univers sur votre tableau de bord.</p>

                {/* Champ spécifique si Autres */}
                {kycForm.sector === 'Autres' && (
                  <div className="mt-2.5 animate-in fade-in duration-150">
                    <label className="font-semibold text-slate-700 block mb-1">
                      Précisez votre secteur ou appellation personnalisée <span className="text-rose-500">*</span>
                    </label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: Élevage & Agriculture, Agence Immobilière, Santé..."
                      value={kycForm.customSector || ''}
                      onChange={e => setKycForm({ ...kycForm, customSector: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 bg-white focus:outline-none focus:border-blue-600 text-xs"
                    />
                  </div>
                )}
              </div>

              {/* Description du secteur d'activité choisi (max 200 caractères) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 block text-xs">
                    Description du secteur d'activité choisi <span className="text-rose-500">*</span>
                  </label>
                  <span className={`text-[10px] font-bold ${
                    (kycForm.activityDescription?.length || 0) >= 200 
                      ? 'text-rose-600' 
                      : 'text-slate-400'
                  }`}>
                    {kycForm.activityDescription?.length || 0} / 200 car.
                  </span>
                </div>
                <textarea 
                  required
                  rows={2}
                  maxLength={200}
                  placeholder="Décrivez brièvement les produits, formations ou services proposés dans cet univers marchand..."
                  value={kycForm.activityDescription || ''}
                  onChange={e => setKycForm({ ...kycForm, activityDescription: e.target.value.slice(0, 200) })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-slate-900 bg-white focus:outline-none focus:border-blue-600 resize-none text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">200 caractères maximum.</p>
              </div>

              {/* 3. CNIB / Passeport (Numéro + Recto & Verso) */}
              <div className="space-y-3 pt-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Numéro CNIB / Passeport <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required 
                    placeholder="Ex: B00000000"
                    value={kycForm.cnibNumber}
                    onChange={e => setKycForm({ ...kycForm, cnibNumber: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* CNIB Recto */}
                  <div className="p-3.5 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-1.5 hover:border-blue-400 transition">
                    <FileText className="w-5 h-5 text-blue-600 mx-auto" />
                    <p className="font-bold text-slate-800 text-xs">CNIB / Passeport (Recto) <span className="text-rose-500">*</span></p>
                    <label className="inline-block px-3 py-1 bg-white border border-slate-300 rounded-lg font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
                      {kycForm.cnibRectoName ? 'Remplacer' : 'Sélectionner le Recto'}
                      <input 
                        type="file" 
                        accept="image/*,.pdf" 
                        className="hidden" 
                        onChange={(e) => handleFileChange('cnibRectoName', e)} 
                      />
                    </label>
                    {kycForm.cnibRectoName && (
                      <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span className="truncate max-w-[150px]">{kycForm.cnibRectoName}</span>
                      </p>
                    )}
                  </div>

                  {/* CNIB Verso */}
                  <div className="p-3.5 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-1.5 hover:border-blue-400 transition">
                    <FileText className="w-5 h-5 text-blue-600 mx-auto" />
                    <p className="font-bold text-slate-800 text-xs">CNIB / Passeport (Verso) <span className="text-rose-500">*</span></p>
                    <label className="inline-block px-3 py-1 bg-white border border-slate-300 rounded-lg font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
                      {kycForm.cnibVersoName ? 'Remplacer' : 'Sélectionner le Verso'}
                      <input 
                        type="file" 
                        accept="image/*,.pdf" 
                        className="hidden" 
                        onChange={(e) => handleFileChange('cnibVersoName', e)} 
                      />
                    </label>
                    {kycForm.cnibVersoName && (
                      <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span className="truncate max-w-[150px]">{kycForm.cnibVersoName}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. Photo / Selfie de capture du visage */}
              <div className="p-4 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-2 hover:border-blue-400 transition">
                <Camera className="w-6 h-6 text-[#1E40AF] mx-auto" />
                <div>
                  <p className="font-bold text-slate-800 text-xs">Photo / Selfie de capture du visage <span className="text-rose-500">*</span></p>
                  <p className="text-[10px] text-slate-400">Selfie net face caméra, sans lunettes sombres ni couvre-chef.</p>
                </div>
                <label className="inline-block px-4 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
                  {kycForm.faceSelfieName ? 'Changer la photo' : 'Téléverser le selfie'}
                  <input 
                    type="file" 
                    accept="image/*" 
                    capture="user"
                    className="hidden" 
                    onChange={(e) => handleFileChange('faceSelfieName', e)} 
                  />
                </label>
                {kycForm.faceSelfieName && (
                  <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{kycForm.faceSelfieName} validé</span>
                  </p>
                )}
              </div>

              {/* Téléphone de contact */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Téléphone de contact</label>
                <input 
                  type="tel" 
                  placeholder="+226 70 00 00 00"
                  value={kycForm.phone}
                  onChange={e => setKycForm({ ...kycForm, phone: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 font-semibold focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* RAPPEL EXCLUSION : STRICTEMENT AUCUN CHAMP IFU / RCCM POUR PARTICULIER */}
            </div>
          ) : (
            /* ============================================================== */
            /* CONDITIONNEL : FORMULAIRE ENTREPRISE                           */
            /* ============================================================== */
            <div className="space-y-5 border-t border-slate-100 pt-5 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <Building2 className="w-4 h-4 text-[#1E40AF]" />
                <span>Informations & Pièces Officielles de l'Univers Entreprise</span>
              </div>

              {/* Nom de l'Univers */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Nom de l'Univers <span className="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  required 
                  placeholder="Ex: Établissement Commercial Grand Marché, Complexe Éducatif Horizon, Société Logistique..."
                  value={kycForm.appName}
                  onChange={e => setKycForm({ ...kycForm, appName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                />
                <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">
                  <strong className="text-slate-800 font-bold">Important :</strong> Indiquez par exemple <strong>le nom de votre entreprise, boutique ou centre de formation</strong>. <strong className="text-blue-700">C'est ce nom d'univers qui sera affiché comme nom officiel de votre compte après validation.</strong> (Ne pas mettre le nom d'une application ou d'un module).
                </p>
              </div>

              {/* 1. Nom complet du gérant & 2. Email professionnel */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Nom complet du gérant <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required 
                    placeholder="Ex: Traoré Amadou"
                    value={kycForm.managerName}
                    onChange={e => setKycForm({ ...kycForm, managerName: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Email professionnel <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input 
                      type="email" 
                      required 
                      placeholder="contact@mon-entreprise.com"
                      value={kycForm.companyEmail}
                      onChange={e => setKycForm({ ...kycForm, companyEmail: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Raison Sociale & 3. Domaine d'activité */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Raison Sociale de la Société <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required 
                    placeholder="Ex: AFRIK DISTRIBUTION SERVICES SARL"
                    value={kycForm.companyName}
                    onChange={e => setKycForm({ ...kycForm, companyName: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Appellation commerciale / Secteur <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={kycForm.sector}
                    onChange={e => setKycForm({ ...kycForm, sector: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="E-commerce & Vente en ligne">E-commerce & Vente en ligne</option>
                    <option value="Prestations de Services & Freelance">Prestations de Services & Freelance</option>
                    <option value="SaaS & Applications Mobiles">SaaS & Applications Mobiles</option>
                    <option value="Éducation & Formation">Éducation & Formation</option>
                    <option value="Commerce Général & Distribution">Commerce Général & Distribution</option>
                    <option value="Technologies & Solutions Financières">Fintech & Technologies</option>
                    <option value="Autres">Autres (Préciser...)</option>
                  </select>
                </div>
              </div>

              {/* Champ personnalisé si Autres pour Entreprise */}
              {kycForm.sector === 'Autres' && (
                <div className="animate-in fade-in duration-150">
                  <label className="font-semibold text-slate-700 block mb-1">
                    Précisez votre secteur ou appellation personnalisée <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required
                    placeholder="Ex: Élevage & Agroalimentaire, Immobilier, Logistique..."
                    value={kycForm.customSector || ''}
                    onChange={e => setKycForm({ ...kycForm, customSector: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-900 bg-white focus:outline-none focus:border-blue-600 text-xs"
                  />
                </div>
              )}

              {/* Description du secteur d'activité choisi (max 200 caractères) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 block text-xs">
                    Description du secteur d'activité choisi <span className="text-rose-500">*</span>
                  </label>
                  <span className={`text-[10px] font-bold ${
                    (kycForm.activityDescription?.length || 0) >= 200 
                      ? 'text-rose-600' 
                      : 'text-slate-400'
                  }`}>
                    {kycForm.activityDescription?.length || 0} / 200 car.
                  </span>
                </div>
                <textarea 
                  required
                  rows={2}
                  maxLength={200}
                  placeholder="Décrivez brièvement les activités, produits, services ou solutions commercialisés dans cet univers entreprise..."
                  value={kycForm.activityDescription || ''}
                  onChange={e => setKycForm({ ...kycForm, activityDescription: e.target.value.slice(0, 200) })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-slate-900 bg-white focus:outline-none focus:border-blue-600 resize-none text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">200 caractères maximum.</p>
              </div>

              {/* 4. RCCM & 5. IFU Entreprise */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    RCCM (Registre de Commerce) <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required 
                    placeholder="Ex: BF-OUA-01-202X-B12-00000"
                    value={kycForm.rccm}
                    onChange={e => setKycForm({ ...kycForm, rccm: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    <label className="text-blue-600 font-bold hover:underline cursor-pointer">
                      + Joindre attestation RCCM
                      <input 
                        type="file" 
                        accept=".pdf,image/*" 
                        className="hidden" 
                        onChange={(e) => handleFileChange('rccmFileName', e)} 
                      />
                    </label>
                    {kycForm.rccmFileName && (
                      <span className="text-emerald-600 font-bold truncate max-w-[120px]">✓ {kycForm.rccmFileName}</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    IFU (Identifiant Fiscal de l'entreprise) <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required 
                    placeholder="Ex: 000000000000X"
                    value={kycForm.ifuCompany}
                    onChange={e => setKycForm({ ...kycForm, ifuCompany: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    <label className="text-blue-600 font-bold hover:underline cursor-pointer">
                      + Joindre attestation IFU
                      <input 
                        type="file" 
                        accept=".pdf,image/*" 
                        className="hidden" 
                        onChange={(e) => handleFileChange('ifuFileName', e)} 
                      />
                    </label>
                    {kycForm.ifuFileName && (
                      <span className="text-emerald-600 font-bold truncate max-w-[120px]">✓ {kycForm.ifuFileName}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* 6. CNIB du gérant (Recto & Verso) */}
              <div className="space-y-3 pt-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Numéro CNIB / Passeport du gérant <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    required 
                    placeholder="Ex: B00000000"
                    value={kycForm.managerCnibNumber}
                    onChange={e => setKycForm({ ...kycForm, managerCnibNumber: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-1.5 hover:border-blue-400 transition">
                    <FileText className="w-5 h-5 text-blue-600 mx-auto" />
                    <p className="font-bold text-slate-800 text-xs">CNIB Gérant (Recto) <span className="text-rose-500">*</span></p>
                    <label className="inline-block px-3 py-1 bg-white border border-slate-300 rounded-lg font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
                      {kycForm.managerCnibRectoName ? 'Remplacer' : 'Sélectionner le Recto'}
                      <input 
                        type="file" 
                        accept="image/*,.pdf" 
                        className="hidden" 
                        onChange={(e) => handleFileChange('managerCnibRectoName', e)} 
                      />
                    </label>
                    {kycForm.managerCnibRectoName && (
                      <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span className="truncate max-w-[150px]">{kycForm.managerCnibRectoName}</span>
                      </p>
                    )}
                  </div>

                  <div className="p-3.5 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-1.5 hover:border-blue-400 transition">
                    <FileText className="w-5 h-5 text-blue-600 mx-auto" />
                    <p className="font-bold text-slate-800 text-xs">CNIB Gérant (Verso) <span className="text-rose-500">*</span></p>
                    <label className="inline-block px-3 py-1 bg-white border border-slate-300 rounded-lg font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
                      {kycForm.managerCnibVersoName ? 'Remplacer' : 'Sélectionner le Verso'}
                      <input 
                        type="file" 
                        accept="image/*,.pdf" 
                        className="hidden" 
                        onChange={(e) => handleFileChange('managerCnibVersoName', e)} 
                      />
                    </label>
                    {kycForm.managerCnibVersoName && (
                      <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span className="truncate max-w-[150px]">{kycForm.managerCnibVersoName}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 7. Photo / Selfie de capture du gérant */}
              <div className="p-4 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-2 hover:border-blue-400 transition">
                <Camera className="w-6 h-6 text-[#1E40AF] mx-auto" />
                <div>
                  <p className="font-bold text-slate-800 text-xs">Photo / Selfie de capture du gérant <span className="text-rose-500">*</span></p>
                  <p className="text-[10px] text-slate-400">Photo portrait nette du gérant mandataire de l'entreprise.</p>
                </div>
                <label className="inline-block px-4 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
                  {kycForm.managerSelfieName ? 'Changer la photo' : 'Téléverser le selfie du gérant'}
                  <input 
                    type="file" 
                    accept="image/*" 
                    capture="user"
                    className="hidden" 
                    onChange={(e) => handleFileChange('managerSelfieName', e)} 
                  />
                </label>
                {kycForm.managerSelfieName && (
                  <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{kycForm.managerSelfieName} validé</span>
                  </p>
                )}
              </div>

            </div>
          )}

          {/* STEP 4: Engagement & Contrat Partenaire */}
          <div className="p-4 bg-blue-50/60 rounded-2xl border border-blue-200 flex items-start gap-3">
            <input 
              type="checkbox" 
              required
              id="contract"
              checked={kycForm.contractSigned}
              onChange={e => setKycForm({ ...kycForm, contractSigned: e.target.checked })}
              className="mt-1 w-4 h-4 text-[#1E40AF] rounded"
            />
            <label htmlFor="contract" className="text-[11px] text-blue-900 leading-normal">
              Je certifie l'exactitude des pièces et informations fournies pour mon compte <strong>{isParticulier ? 'Particulier (Plafond 1M XOF)' : 'Entreprise (Plafond 5M XOF)'}</strong>. J'accepte la{' '}
              <button
                type="button"
                onClick={() => setLegalDocModal({ isOpen: true, doc: 'privacy' })}
                className="font-bold underline text-blue-700 hover:text-blue-900 cursor-pointer inline"
              >
                politique de confidentialité
              </button>
              {' '}ainsi que les{' '}
              <button
                type="button"
                onClick={() => setLegalDocModal({ isOpen: true, doc: 'terms' })}
                className="font-bold underline text-blue-700 hover:text-blue-900 cursor-pointer inline"
              >
                conditions légales et d'utilisation
              </button>
              {' '}de <strong>Nanasore</strong>.
            </label>
          </div>

          {/* Submit Action */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition">
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-60 disabled:cursor-wait text-white font-bold rounded-xl shadow-lg shadow-blue-700/25 transition flex items-center gap-2"
            >
              <FileCheck className="w-4 h-4" />
              <span>{submitting ? 'Enregistrement du dossier...' : 'Créer et enregistrer mon Univers'}</span>
            </button>
          </div>

        </form>

        {/* Modal de lecture des documents légaux Nanasore */}
        <LegalPolicyReaderModal
          isOpen={legalDocModal.isOpen}
          initialDoc={legalDocModal.doc}
          onClose={() => setLegalDocModal(prev => ({ ...prev, isOpen: false }))}
        />
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}

export default UniverseKycModal;
