import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  XCircle,
  FileText,
  Camera,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Building2,
  User,
  Upload,
} from 'lucide-react';
import { fileToDataUrl } from '../../utils/kycService';
import {
  createDefaultUniverseKycForm,
  submitUniverseKycDocuments,
} from '../../services/universeKycService';

export interface KycDocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeId: string;
  storeName?: string;
  universeType?: 'particulier' | 'entreprise';
  currentUser?: any;
  onSubmitted?: () => void;
}

/**
 * Étape séparée de téléversement des documents KYC (CNIB/Passeport, selfie, RCCM/IFU).
 * Demandée au retrait et dans le portefeuille, sans bloquer la création de l'univers.
 * La soumission reste en attente de validation Super Admin.
 */
export function KycDocumentUploadModal({
  isOpen,
  onClose,
  storeId,
  storeName = '',
  universeType = 'particulier',
  currentUser,
  onSubmitted,
}: KycDocumentUploadModalProps) {
  const [docForm, setDocForm] = useState<Record<string, any>>(() =>
    createDefaultUniverseKycForm({ type: universeType })
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSuccess(false);
    let restored: Record<string, any> = {};
    try {
      const cached = localStorage.getItem(`nana_kyc_${storeId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          restored = Object.fromEntries(
            Object.entries(parsed).filter(([, v]) => !(typeof v === 'string' && (v.startsWith('data:') || v === '[DOCUMENT_TRANSMIS]')))
          );
        }
      }
    } catch {}
    setDocForm(
      createDefaultUniverseKycForm({
        type: restored.type === 'entreprise' ? 'entreprise' : universeType,
        appName: storeName || restored.appName || '',
        ...restored,
        companyEmail: restored.companyEmail || currentUser?.email || '',
        phone: restored.phone || currentUser?.phone || '',
      })
    );
  }, [isOpen, storeId, storeName, universeType, currentUser?.email, currentUser?.phone]);

  if (!isOpen) return null;

  const isParticulier = docForm.type !== 'entreprise';
  const updateForm = (patch: Record<string, any>) => setDocForm((prev) => ({ ...prev, ...patch }));

  const handleFileChange = async (field: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
      updateForm({
        [field]: file.name,
        ...(urlField ? { [urlField]: dataUrl } : {}),
      });
      setError(null);
    } catch {
      updateForm({ [field]: file.name });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const recto = isParticulier ? docForm.cnibRectoUrl : docForm.managerCnibRectoUrl || docForm.cnibRectoUrl;
    const verso = isParticulier ? docForm.cnibVersoUrl : docForm.managerCnibVersoUrl || docForm.cnibVersoUrl;
    const selfie = isParticulier ? docForm.faceSelfieUrl : docForm.managerSelfieUrl || docForm.faceSelfieUrl;
    if (!recto || !verso || !selfie) {
      setError('Veuillez téléverser votre pièce d\'identité (Recto + Verso) et votre selfie.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await submitUniverseKycDocuments({
        storeId,
        storeName: storeName || docForm.appName || 'Univers Marchand',
        currentUser,
        form: docForm,
        type: isParticulier ? 'particulier' : 'entreprise',
      });
      setSuccess(true);
      onSubmitted?.();
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l\'envoi des documents KYC.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const FileBox = ({
    label,
    nameField,
    urlField,
    accept = 'image/*,.pdf',
  }: {
    label: string;
    nameField: string;
    urlField: string;
    accept?: string;
  }) => {
    const fileName = docForm[nameField];
    const uploaded = Boolean(docForm[urlField]);
    return (
      <div className="p-3 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-1.5 hover:border-blue-400 transition">
        <FileText className="w-5 h-5 text-blue-600 mx-auto" />
        <p className="font-bold text-slate-800 text-[11px]">{label}</p>
        <label className="inline-block px-3 py-1 bg-white border border-slate-300 rounded-lg font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer shadow-xs">
          {uploaded ? 'Remplacer' : 'Sélectionner'}
          <input
            type="file"
            accept={accept}
            className="hidden"
            onChange={(e) => handleFileChange(nameField, e)}
          />
        </label>
        {fileName && (
          <p className="text-[10px] font-bold text-emerald-600 flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[150px]">{fileName}</span>
          </p>
        )}
      </div>
    );
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999999] bg-slate-950/80 backdrop-blur-md overflow-y-auto overscroll-contain flex justify-center items-start p-3 sm:p-6">
      <div className="bg-white w-full max-w-2xl rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-blue-400">Vérification KYC</span>
            <h2 className="text-lg font-bold mt-0.5">Documents KYC de l'Univers</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {storeName || storeId} • Statut conservé en attente de validation Super Admin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition cursor-pointer"
            title="Fermer"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Documents KYC transmis !</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                Votre dossier est enregistré et reste en attente de validation par le Super Admin.
                Vous serez notifié dès validation de votre identité.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-5 text-xs">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Les documents sont chiffrés et strictement utilisés pour la conformité KYC.
                L'envoi des documents ne modifie pas les contrôles de retrait (solde, plafonds et Master PIN).
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => updateForm({ type: 'particulier' })}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                  isParticulier
                    ? 'border-[#1E40AF] bg-blue-50/50 ring-2 ring-blue-600/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <User className="w-4 h-4 text-[#1E40AF]" />
                  <span>Particulier</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">CNIB / Passeport + selfie</p>
              </button>
              <button
                type="button"
                onClick={() => updateForm({ type: 'entreprise' })}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                  !isParticulier
                    ? 'border-[#1E40AF] bg-blue-50/50 ring-2 ring-blue-600/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Building2 className="w-4 h-4 text-[#1E40AF]" />
                  <span>Entreprise</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">CNIB gérant + RCCM / IFU + selfie</p>
              </button>
            </div>

            {isParticulier ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Nom complet du titulaire</label>
                    <input
                      type="text"
                      value={docForm.fullName || ''}
                      onChange={(e) => updateForm({ fullName: e.target.value })}
                      placeholder="Ex: Kaboré Wend-Panga"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Numéro CNIB / Passeport</label>
                    <input
                      type="text"
                      value={docForm.cnibNumber || ''}
                      onChange={(e) => updateForm({ cnibNumber: e.target.value })}
                      placeholder="Ex: B00000000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FileBox label="CNIB / Passeport (Recto) *" nameField="cnibRectoName" urlField="cnibRectoUrl" />
                  <FileBox label="CNIB / Passeport (Verso) *" nameField="cnibVersoName" urlField="cnibVersoUrl" />
                </div>
                <div className="p-3 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-2">
                  <Camera className="w-6 h-6 text-[#1E40AF] mx-auto" />
                  <p className="font-bold text-slate-800 text-[11px]">Selfie de capture du visage *</p>
                  <label className="inline-block px-4 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer">
                    {docForm.faceSelfieName ? 'Changer la photo' : 'Téléverser le selfie'}
                    <input type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => handleFileChange('faceSelfieName', e)} />
                  </label>
                  {docForm.faceSelfieName && (
                    <p className="text-[10px] font-bold text-emerald-600">✓ {docForm.faceSelfieName}</p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Nom complet du gérant</label>
                    <input
                      type="text"
                      value={docForm.managerName || ''}
                      onChange={(e) => updateForm({ managerName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Numéro CNIB du gérant</label>
                    <input
                      type="text"
                      value={docForm.managerCnibNumber || ''}
                      onChange={(e) => updateForm({ managerCnibNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FileBox label="CNIB Gérant (Recto) *" nameField="managerCnibRectoName" urlField="managerCnibRectoUrl" />
                  <FileBox label="CNIB Gérant (Verso) *" nameField="managerCnibVersoName" urlField="managerCnibVersoUrl" />
                </div>
                <div className="p-3 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 text-center space-y-2">
                  <Camera className="w-6 h-6 text-[#1E40AF] mx-auto" />
                  <p className="font-bold text-slate-800 text-[11px]">Selfie du gérant *</p>
                  <label className="inline-block px-4 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer">
                    {docForm.managerSelfieName ? 'Changer la photo' : 'Téléverser le selfie'}
                    <input type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => handleFileChange('managerSelfieName', e)} />
                  </label>
                  {docForm.managerSelfieName && (
                    <p className="text-[10px] font-bold text-emerald-600">✓ {docForm.managerSelfieName}</p>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Numéro RCCM</label>
                      <input
                        type="text"
                        value={docForm.rccm || ''}
                        onChange={(e) => updateForm({ rccm: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <FileBox label="Attestation RCCM" nameField="rccmFileName" urlField="rccmDocUrl" accept=".pdf,image/*" />
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Numéro IFU</label>
                      <input
                        type="text"
                        value={docForm.ifuCompany || ''}
                        onChange={(e) => updateForm({ ifuCompany: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <FileBox label="Attestation IFU" nameField="ifuFileName" urlField="ifuDocUrl" accept=".pdf,image/*" />
                  </div>
                </div>
              </>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer">
                Plus tard
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-60 text-white font-bold flex items-center gap-2 cursor-pointer"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{isSubmitting ? 'Envoi des documents...' : 'Envoyer mes documents KYC'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}

export default KycDocumentUploadModal;
