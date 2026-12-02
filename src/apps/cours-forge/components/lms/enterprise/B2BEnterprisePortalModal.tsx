import React, { useEffect, useState } from 'react';
import {
  X,
  Building2,
  Users,
  KeyRound,
  Plus,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

export interface B2BEnterprisePortalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const B2BEnterprisePortalModal: React.FC<B2BEnterprisePortalModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'seats' | 'drh' | 'sso'>('seats');

  // Création organisation / achat licences en volume
  const [orgName, setOrgName] = useState('');
  const [orgDomain, setOrgDomain] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [seatPack, setSeatPack] = useState<number>(50);

  // Assignation employé (DRH)
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');

  // Config SSO / SAML
  const [ssoProvider, setSsoProvider] = useState<'SAML' | 'OIDC'>('SAML');
  const [ssoLoginUrl, setSsoLoginUrl] = useState('');
  const [ssoCert, setSsoCert] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchOrgs = async () => {
    try {
      const r = await fetch('/api/lms/b2b/orgs');
      const data = await r.json();
      const list = Array.isArray(data?.orgs) ? data.orgs : [];
      setOrgs(list);
      if (!selectedOrgId && list[0]?.id) {
        setSelectedOrgId(list[0].id);
      }
    } catch {}
  };

  useEffect(() => {
    if (isOpen) fetchOrgs();
  }, [isOpen]);

  const currentOrg = orgs.find((o) => o.id === selectedOrgId) || orgs[0] || null;

  const handleCreateOrg = async () => {
    if (!orgName.trim() || !orgDomain.trim() || !adminEmail.trim()) return;
    const r = await fetch('/api/lms/b2b/orgs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: orgName.trim(),
        domain: orgDomain.trim(),
        adminEmail: adminEmail.trim(),
        totalSeats: seatPack,
      }),
    });
    const data = await r.json();
    if (data?.ok) {
      setStatusMsg(`✅ Organisation "${data.org.name}" créée avec ${seatPack} licences !`);
      setOrgName('');
      setOrgDomain('');
      setAdminEmail('');
      setSelectedOrgId(data.org.id);
      fetchOrgs();
    }
  };

  const handleAssignEmployee = async () => {
    if (!currentOrg || !empEmail.trim()) return;
    const r = await fetch(`/api/lms/b2b/orgs/${currentOrg.id}/assign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        employeeName: empName.trim() || 'Collaborateur',
        employeeEmail: empEmail.trim(),
      }),
    });
    const data = await r.json();
    if (data?.ok) {
      setStatusMsg(`✅ Siège attribué à ${empEmail.trim()} !`);
      setEmpName('');
      setEmpEmail('');
      fetchOrgs();
    } else if (data?.error) {
      setStatusMsg(`⚠️ ${data.error}`);
    }
  };

  const handleSaveSso = async () => {
    if (!currentOrg) return;
    const r = await fetch(`/api/lms/b2b/orgs/${currentOrg.id}/sso`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ssoProvider,
        ssoEntityId: currentOrg.sso_entity_id || `https://nana.academy/sso/${currentOrg.domain}`,
        ssoLoginUrl: ssoLoginUrl.trim(),
        ssoCertificate: ssoCert.trim(),
        ssoEnabled: true,
      }),
    });
    const data = await r.json();
    if (data?.ok) {
      setStatusMsg(`🔐 Configuration ${ssoProvider} activée pour ${currentOrg.domain} !`);
      fetchOrgs();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[155] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                Portail B2B Entreprises, Licences en Volume &amp; SSO/SAML
              </h2>
              <p className="text-xs text-slate-400">
                Vente de packs (10 à 500 sièges), Tableau de bord DRH &amp; Connexion SAML 2.0 / OIDC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-slate-800 flex items-center gap-2 bg-slate-950/40">
          {[
            { id: 'seats', label: 'Packs Licences B2B', icon: Plus },
            { id: 'drh', label: 'Tableau de Bord DRH', icon: Users },
            { id: 'sso', label: 'SSO / SAML 2.0', icon: KeyRound },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`px-4 py-2.5 text-xs font-black border-b-2 flex items-center gap-2 cursor-pointer transition ${
                  active
                    ? 'border-emerald-400 text-emerald-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              {statusMsg}
            </div>
          )}

          {orgs.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Entreprise active :</span>
                <select
                  value={currentOrg?.id || ''}
                  onChange={(e) => setSelectedOrgId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-bold outline-none"
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.used_seats || 0}/{o.total_seats} sièges)
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={fetchOrgs}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Actualiser
              </button>
            </div>
          )}

          {activeTab === 'seats' && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4">
              <h3 className="text-xs font-black uppercase text-emerald-400">
                Créer un compte Entreprise &amp; Activer des licences en volume
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Nom de l'entreprise (ex: Orange CI)"
                  className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={orgDomain}
                  onChange={(e) => setOrgDomain(e.target.value)}
                  placeholder="Domaine email (ex: orange.ci)"
                  className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none font-mono"
                />
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="Email du DRH / Admin"
                  className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                />
                <select
                  value={seatPack}
                  onChange={(e) => setSeatPack(Number(e.target.value))}
                  className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-amber-300 font-black outline-none"
                >
                  <option value={10}>Pack Starter B2B — 10 sièges</option>
                  <option value={50}>Pack Croissance — 50 sièges</option>
                  <option value={100}>Pack Corporate — 100 sièges</option>
                  <option value={500}>Pack Ministère / Groupe — 500 sièges</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleCreateOrg}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                Créer l'Organisation &amp; Provisionner {seatPack} Sièges
              </button>
            </div>
          )}

          {activeTab === 'drh' && (
            <div className="space-y-4">
              {!currentOrg ? (
                <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
                  Créez d'abord une entreprise dans l'onglet « Packs Licences B2B ».
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-bold text-slate-400 uppercase">Sièges Totaux</div>
                      <div className="text-2xl font-black text-white">{currentOrg.total_seats}</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-bold text-slate-400 uppercase">Sièges Utilisés</div>
                      <div className="text-2xl font-black text-emerald-400">{currentOrg.used_seats || (currentOrg.seats || []).length}</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                      <div className="text-[10px] font-bold text-slate-400 uppercase">SSO</div>
                      <div className="text-sm font-black text-amber-300 mt-1">
                        {currentOrg.sso_enabled ? `✅ ${currentOrg.sso_provider} Actif` : 'Non configuré'}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-black uppercase text-amber-400 flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4" /> Attribuer une licence à un employé
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={empName}
                        onChange={(e) => setEmpName(e.target.value)}
                        placeholder="Nom complet"
                        className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                      />
                      <input
                        type="email"
                        value={empEmail}
                        onChange={(e) => setEmpEmail(e.target.value)}
                        placeholder={`collaborateur@${currentOrg.domain}`}
                        className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAssignEmployee}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                      >
                        Attribuer le siège
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-[11px] font-black uppercase text-slate-400">
                      Progression des collaborateurs ({(currentOrg.seats || []).length})
                    </h4>
                    {(currentOrg.seats || []).map((s: any) => (
                      <div key={s.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-bold text-white">{s.employee_name}</div>
                          <div className="text-[11px] text-slate-400">{s.employee_email}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-28 h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-emerald-400" style={{ width: `${s.progress_pct || 0}%` }} />
                          </div>
                          <span className="font-mono font-bold text-emerald-300">{s.progress_pct || 0}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'sso' && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              {!currentOrg ? (
                <div className="text-xs text-slate-400">Sélectionnez ou créez une entreprise d'abord.</div>
              ) : (
                <>
                  <h3 className="text-xs font-black uppercase text-indigo-400 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Configuration SSO / SAML 2.0 pour {currentOrg.name}
                  </h3>
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-emerald-300 space-y-1">
                    <div>SP Entity ID : {currentOrg.sso_entity_id}</div>
                    <div>ACS Callback URL : {typeof window !== 'undefined' ? window.location.origin : ''}/api/lms/b2b/sso/login</div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={ssoProvider}
                      onChange={(e) => setSsoProvider(e.target.value as 'SAML' | 'OIDC')}
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-bold outline-none"
                    >
                      <option value="SAML">SAML 2.0 (Okta, Azure AD, Google Workspace)</option>
                      <option value="OIDC">OpenID Connect (OIDC)</option>
                    </select>
                    <input
                      type="url"
                      value={ssoLoginUrl}
                      onChange={(e) => setSsoLoginUrl(e.target.value)}
                      placeholder="IdP SSO Login URL (https://login.microsoftonline.com/...)"
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none font-mono"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={ssoCert}
                    onChange={(e) => setSsoCert(e.target.value)}
                    placeholder="Certificat X.509 PEM (-----BEGIN CERTIFICATE----- ...)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-[11px] text-amber-200 font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveSso}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Activer le SSO Entreprise
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
