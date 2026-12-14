import React, { useEffect, useState } from 'react';
import {
  X,
  Users,
  Store,
  Plus,
  Send,
  ShieldCheck,
  Lock,
  Copy,
  Check,
  ArrowRight,
  Trash2,
  Loader2,
  KeyRound,
  ExternalLink,
  Award,
  MessageCircle,
} from 'lucide-react';
import {
  StoreCollaboratorRecord,
  StoreInvitationResult,
  listManagedClientStores,
  listStoreCollaborators,
  createClientStoreAsManager,
  createStoreInvitation,
  acceptStoreInvitation,
  revokeCollaboratorAccess,
} from '../../services/storeDelegationService';
import { getThemeRoutePrefix } from '../../utils/themeRoutePrefix';

export interface StoreDelegationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  currentTenantId: string;
  currentStoreName: string;
  initialTab?: 'managed' | 'create' | 'team' | 'ambassador';
  onSwitchManagedStore?: (tenantId: string, storeName: string, themeId?: string) => void;
}

const CLIENT_THEMES = [
  { id: 'theme-minimal-royal', label: 'Boutique Directe Pro (Bleu Royal)', sub: 'Simple, rapide & photos plein cadre' },
  { id: 'theme-agri-elevage', label: 'Terre & Récolte Pro (Agri & Élevage)', sub: 'Agriculteurs, éleveurs, lots & Escrow' },
  { id: 'theme-editorial-luxe', label: 'Atelier Prestige (Mode & Beauté)', sub: 'Épuré, grands portraits 4:5' },
  { id: 'theme-service-portfolio', label: 'Prestation de service', sub: 'Portfolio, slides & devis' },
  { id: 'theme-digital-pro', label: 'Produits digitaux', sub: 'Ebooks & formations' },
  { id: 'theme-academy-cinema', label: 'Cinéma & Académie Vidéo Pro', sub: 'Cours vidéo structurés & films HD' },
  { id: 'theme-livestream-pro', label: 'Live Shopping', sub: 'Vente en direct' },
  { id: 'theme-mega-store-pro', label: 'Grand Commerce (Mini-Marketplace)', sub: 'Gros catalogues & rayons multiples' },
];

export const StoreDelegationModal: React.FC<StoreDelegationModalProps> = ({
  isOpen,
  onClose,
  currentUserId,
  currentTenantId,
  currentStoreName,
  initialTab = 'create',
  onSwitchManagedStore,
}) => {
  const [activeTab, setActiveTab] = useState<'managed' | 'create' | 'team' | 'ambassador'>(initialTab);
  const [copiedAmbassadorLink, setCopiedAmbassadorLink] = useState(false);
  const [ambassadorConsentAt, setAmbassadorConsentAt] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined' && currentUserId) {
        return localStorage.getItem(`nana_ambassador_rules_consent_${currentUserId}`);
      }
    } catch {}
    return null;
  });
  const acceptedAmbassadorRules = Boolean(ambassadorConsentAt);
  const [managedStores, setManagedStores] = useState<StoreCollaboratorRecord[]>([]);
  const [collaborators, setCollaborators] = useState<StoreCollaboratorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Formulaire : Créer une boutique pour un client
  const [newClientStoreName, setNewClientStoreName] = useState('');
  const [newClientThemeId, setNewClientThemeId] = useState('theme-minimal-royal');
  const [newClientContact, setNewClientContact] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Formulaire : Inviter un gestionnaire ou transférer
  const [invitePhone, setInvitePhone] = useState('');
  const [permTheme, setPermTheme] = useState(true);
  const [permProducts, setPermProducts] = useState(true);
  const [permOrders, setPermOrders] = useState(true);
  const [generatedInvite, setGeneratedInvite] = useState<StoreInvitationResult | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Accepter un code d'invitation reçu
  const [acceptTokenInput, setAcceptTokenInput] = useState('');
  const [isAccepting, setIsAccepting] = useState(false);

  const loadData = async () => {
    if (!currentUserId) return;
    setIsLoading(true);
    setError(null);
    try {
      const [managed, team] = await Promise.all([
        listManagedClientStores(currentUserId),
        listStoreCollaborators(currentTenantId),
      ]);
      setManagedStores(managed);
      setCollaborators(team);
    } catch (err: any) {
      setError(err?.message || 'Erreur lors du chargement des accès.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setGeneratedInvite(null);
      setError(null);
      setSuccessMsg(null);
      loadData();
    }
  }, [isOpen, currentUserId, currentTenantId, initialTab]);

  if (!isOpen) return null;

  const handleCreateClientStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientStoreName.trim()) return;
    setIsCreating(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const created = await createClientStoreAsManager({
        managerUserId: currentUserId,
        storeName: newClientStoreName,
        themeId: newClientThemeId,
        clientContact: newClientContact,
      });
      setManagedStores((prev) => [created, ...prev]);
      setNewClientStoreName('');
      setNewClientContact('');
      setSuccessMsg(`Boutique client "${created.store_name}" créée ! Vous pouvez la gérer ou la transférer à son propriétaire.`);
      setActiveTab('managed');
    } catch (err: any) {
      setError(err?.message || 'Impossible de créer la boutique client.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleGenerateTransferLink = async (store: StoreCollaboratorRecord) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const inv = await createStoreInvitation({
        tenantId: store.tenant_id,
        storeName: store.store_name,
        invitedByUserId: currentUserId,
        inviteType: 'ownership_transfer',
        recipientPhone: store.client_contact || undefined,
      });
      setGeneratedInvite(inv);
      setSuccessMsg(`Lien de transfert généré pour "${store.store_name}" ! Envoyez-le au propriétaire.`);
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la génération du lien de transfert.');
    }
  };

  const handleInviteCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      const inv = await createStoreInvitation({
        tenantId: currentTenantId,
        storeName: currentStoreName,
        invitedByUserId: currentUserId,
        inviteType: 'collaborator_invite',
        recipientPhone: invitePhone,
        role: 'store_manager',
        permissions: {
          can_edit_theme: permTheme,
          can_manage_products: permProducts,
          can_manage_orders: permOrders,
        },
      });
      setGeneratedInvite(inv);
      setInvitePhone('');
      setSuccessMsg('Lien d’accès gestionnaire généré (Portefeuille & Retraits verrouillés 🔒).');
    } catch (err: any) {
      setError(err?.message || "Impossible de créer l'invitation.");
    }
  };

  const handleAcceptToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = acceptTokenInput.trim();
    if (!raw) return;
    // Extraire le token même si l'utilisateur colle l'URL complète
    const tokenMatch = raw.match(/invite_store_token=([^&\s]+)/i);
    const cleanToken = tokenMatch ? decodeURIComponent(tokenMatch[1]) : raw;
    setIsAccepting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await acceptStoreInvitation(cleanToken);
      setAcceptTokenInput('');
      setSuccessMsg(
        res.invite_type === 'ownership_transfer'
          ? `Félicitations ! Vous êtes maintenant propriétaire officiel de "${res.store_name}".`
          : `Accès gestionnaire activé sur "${res.store_name}" !`
      );
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Code d’invitation invalide ou expiré.');
    } finally {
      setIsAccepting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await revokeCollaboratorAccess(id);
      setCollaborators((prev) => prev.filter((c) => c.id !== id));
      setSuccessMsg('Accès gestionnaire révoqué immédiatement.');
    } catch (err: any) {
      setError(err?.message || 'Impossible de révoquer cet accès.');
    }
  };

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[10000] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black tracking-tight">
                Gestion Déléguée & Boutiques Clients
              </h2>
              <p className="text-[11px] text-blue-200/80">
                Créez et gérez des boutiques pour d&apos;autres personnes sans toucher à leurs fonds
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Onglets */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200 bg-slate-50 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('managed')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'managed'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300'
            }`}
          >
            🏢 Boutiques Clients ({managedStores.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              activeTab === 'create'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Créer pour un client</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'team'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400'
            }`}
          >
            🔑 Équipe &amp; Transfert
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ambassador')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              activeTab === 'ambassador'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-amber-400'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Ambassadeur (20%)</span>
          </button>
        </div>

        {/* Corps scrollable */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              {successMsg}
            </div>
          )}

          {/* Carte lien d'invitation généré */}
          {generatedInvite && (
            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2.5">
              <div className="text-xs font-black text-blue-900">
                Lien sécurisé prêt à envoyer :
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={generatedInvite.inviteUrl}
                  className="flex-1 bg-white border border-blue-200 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-700"
                />
                <button
                  type="button"
                  onClick={() => handleCopyLink(generatedInvite.inviteUrl)}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedToken ? 'Copié' : 'Copier'}</span>
                </button>
              </div>
              <a
                href={generatedInvite.whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Envoyer par WhatsApp</span>
              </a>
            </div>
          )}

          {/* ONGLET 1 : BOUTIQUES CLIENTS GÉRÉES */}
          {activeTab === 'managed' && (
            <div className="space-y-3">
              {isLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  <span>Chargement de vos boutiques clients...</span>
                </div>
              ) : managedStores.length === 0 ? (
                <div className="py-10 text-center space-y-3 bg-slate-50 rounded-2xl border border-slate-200 p-6">
                  <Store className="w-9 h-9 text-slate-400 mx-auto" />
                  <div className="text-sm font-black text-slate-900">
                    Aucune boutique client pour le moment
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Créez une boutique ou un espace de prestation pour un client, configurez son thème et ses produits, puis transférez-lui la propriété en 1 clic.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Créer une boutique pour un client</span>
                  </button>
                </div>
              ) : (
                managedStores.map((st) => {
                  const prefix = getThemeRoutePrefix(st.theme_id || 'theme-electro-orange');
                  const publicUrl = st.store_slug ? `/${prefix}/${st.store_slug}` : '';
                  return (
                    <div
                      key={st.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900 truncate">
                            {st.store_name}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              st.owner_user_id
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {st.owner_user_id ? 'Propriétaire actif • Délégué' : 'En attente de transfert'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                            <Lock className="w-3 h-3 text-slate-400" />
                            Fonds & retraits protégés
                          </span>
                          {publicUrl && (
                            <a
                              href={publicUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 hover:underline font-bold"
                            >
                              <span>Voir la vitrine</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {onSwitchManagedStore && (
                          <button
                            type="button"
                            onClick={() => {
                              onSwitchManagedStore(st.tenant_id, st.store_name, st.theme_id);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                          >
                            <span>Gérer</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!st.owner_user_id && (
                          <button
                            type="button"
                            onClick={() => handleGenerateTransferLink(st)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black cursor-pointer"
                          >
                            Transférer au client
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ONGLET 2 : CRÉER POUR UN CLIENT */}
          {activeTab === 'create' && (
            <form onSubmit={handleCreateClientStore} className="space-y-4">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  Vous créez cette boutique en tant que <strong>Gestionnaire / Agence</strong>. Vous pourrez y ajouter les produits, le thème et les slides, puis remettre la propriété officielle au client en 1 clic.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nom de la boutique ou du service client :
                </label>
                <input
                  type="text"
                  required
                  value={newClientStoreName}
                  onChange={(e) => setNewClientStoreName(e.target.value)}
                  placeholder="Ex: Maison Aïcha Couture, Studio Photo Dakar..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Univers / Thème à activer :
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CLIENT_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setNewClientThemeId(t.id)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        newClientThemeId === t.id
                          ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-100'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-black text-slate-900">{t.label}</div>
                      <div className="text-[10.5px] text-slate-500 mt-0.5">{t.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  WhatsApp du client (optionnel, pour les commandes & le transfert) :
                </label>
                <input
                  type="tel"
                  value={newClientContact}
                  onChange={(e) => setNewClientContact(e.target.value)}
                  placeholder="Numéro WhatsApp du client"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>{isCreating ? 'Création de la boutique client...' : 'Créer la boutique client maintenant'}</span>
              </button>
            </form>
          )}

          {/* ONGLET 3 : ÉQUIPE & ACCEPTER UN CODE */}
          {activeTab === 'team' && (
            <div className="space-y-5">
              {/* Inviter un gestionnaire sur la boutique actuelle */}
              <form onSubmit={handleInviteCollaborator} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-black text-slate-900">
                  Inviter un gestionnaire sur « {currentStoreName} »
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={permProducts} onChange={(e) => setPermProducts(e.target.checked)} />
                    <span>Produits & Catalogue</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={permTheme} onChange={(e) => setPermTheme(e.target.checked)} />
                    <span>Thème & Vitrine</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={permOrders} onChange={(e) => setPermOrders(e.target.checked)} />
                    <span>Suivi Commandes</span>
                  </label>
                  <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                    <Lock className="w-3 h-3" />
                    Retraits & Portefeuille bloqués
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={invitePhone}
                    onChange={(e) => setInvitePhone(e.target.value)}
                    placeholder="WhatsApp du gestionnaire (optionnel)"
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-black cursor-pointer shrink-0"
                  >
                    Générer le lien
                  </button>
                </div>
              </form>

              {/* Liste des gestionnaires actifs */}
              {collaborators.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-slate-700">
                    Gestionnaires actifs sur cette boutique ({collaborators.length})
                  </div>
                  {collaborators.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">Gestionnaire ({c.role})</span>
                        <span className="text-slate-400 ml-2 font-mono text-[10px]">{c.manager_user_id.slice(0, 8)}...</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevoke(c.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Révoquer</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Accepter un lien / code reçu */}
              <form onSubmit={handleAcceptToken} className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5">
                <div className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Vous avez reçu un lien ou code de transfert / gestion ?</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={acceptTokenInput}
                    onChange={(e) => setAcceptTokenInput(e.target.value)}
                    placeholder="Collez le lien ou le code d'invitation ici..."
                    className="flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isAccepting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer shrink-0"
                  >
                    {isAccepting ? '...' : 'Accepter'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ONGLET 4 : PROGRAMME AMBASSADEUR / AGENCE (COMMISSIONS SUR BOUTIQUES CLIENTS) */}
          {activeTab === 'ambassador' && (() => {
            const shortCode = (currentUserId || 'partner').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'partner';
            const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nanasore.com';
            const ambassadorUrl = `${origin}/?ref=amb_${shortCode}`;
            const activeManagedCount = managedStores.length;
            const estimatedMonthlyCommission = activeManagedCount * 3000;
            const waPitch = `Bonjour ! Je crée des boutiques professionnelles clé en main avec commande WhatsApp, paiement Mobile Money et Live Shopping en direct (prête en 5 min).\n\nJe peux configurer la vôtre dès aujourd'hui : ${ambassadorUrl}`;

            return (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50/60 to-emerald-50 border border-amber-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                        <Award className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-slate-900">
                          Programme Ambassadeurs &amp; Agences Locales
                        </h3>
                        <p className="text-[11px] text-slate-600">
                          <strong>50 % cash</strong> sur le 1er encaissement réel + <strong>20 % récurrents mensuels</strong> (statut Ambassadeur Actif) • Seuil retrait : <strong>5 000 F CFA</strong>.
                        </p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 border ${
                      activeManagedCount > 0
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}>
                      {activeManagedCount > 0 ? '● Ambassadeur Actif' : '○ Inactif'}
                    </span>
                  </div>
                </div>

                {/* KPIs */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-lg font-black text-slate-900">50%</div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Prime 1er Cash</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                    <div className="text-lg font-black text-emerald-700">20%</div>
                    <div className="text-[10px] font-bold text-emerald-700/80 uppercase">Récurrent Actif</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-center">
                    <div className="text-lg font-black text-amber-700">
                      {estimatedMonthlyCommission.toLocaleString('fr-FR')} F
                    </div>
                    <div className="text-[10px] font-bold text-amber-700/80 uppercase">Potentiel / mois</div>
                  </div>
                </div>

                {/* Point 22 : Suivi des 4 étapes de maîtrise (Onboarding 90 jours) */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black text-slate-900">
                      Suivi des 4 étapes de maîtrise (Onboarding 90 jours)
                    </div>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                      Mandat DocuSign après 3 mois
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    {[
                      { key: 'catalog_ready', label: '1. Catalogue' },
                      { key: 'first_sale', label: '2. 1re vente' },
                      { key: 'wallet_checked', label: '3. Solde Wallet' },
                      { key: 'first_withdrawal', label: '4. 1er retrait' },
                    ].map((step) => (
                      <button
                        key={step.key}
                        type="button"
                        onClick={async () => {
                          if (!currentStoreId) return;
                          try {
                            const { supabase } = await import('../../lib/supabase');
                            const { data: s } = await supabase.auth.getSession();
                            const tok = s?.session?.access_token || '';
                            await fetch('/api/ambassador/onboarding-milestones', {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
                              },
                              body: JSON.stringify({
                                ambassadorCode: `amb_${shortCode}`,
                                storeId: currentStoreId,
                                storeName: currentStoreName,
                                stepKey: step.key,
                                completed: true,
                              }),
                            });
                            setSuccessMsg(`Jalon « ${step.label} » validé pour ${currentStoreName} !`);
                          } catch {}
                        }}
                        className="px-2.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{step.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Validez chaque jalon accompagné. Après 90 jours, formalisez le <strong>Mandat de gestion déléguée</strong> via <strong>DocuSign Hub</strong> (révocable en 1 clic).
                  </p>
                </div>

                {/* Point 29 : Acceptation explicite & horodatée des Règles du Programme Ambassadeur */}
                <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                  acceptedAmbassadorRules
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedAmbassadorRules}
                      onChange={async (e) => {
                        if (!e.target.checked) return;
                        const nowIso = new Date().toISOString();
                        setAmbassadorConsentAt(nowIso);
                        try {
                          if (currentUserId) {
                            localStorage.setItem(`nana_ambassador_rules_consent_${currentUserId}`, nowIso);
                          }
                          await fetch('/api/legal/consent', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              userId: currentUserId || null,
                              tenantId: currentTenantId || null,
                              documents: ['AMBASSADOR_RULES'],
                              version: '2026.1',
                              accepted: true,
                              acceptedAt: nowIso,
                              context: 'ambassador_program',
                            }),
                          });
                        } catch {}
                        setSuccessMsg('Règles du Programme Ambassadeur (v2026.1) acceptées et horodatées.');
                      }}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <span className="leading-snug">
                      <strong>J’accepte les Règles du Programme Ambassadeur (v2026.1)</strong> : prime 50 % cash après encaissement réel, 20 % récurrents conditionnés au statut Actif, seuil retrait 5 000 F, onboarding 90 jours, mandat DocuSign révocable en 1 clic et interdiction stricte d’accès au NaNa Wallet marchand.
                    </span>
                  </label>
                  {ambassadorConsentAt && (
                    <div className="pl-6 text-[10.5px] font-mono text-emerald-700">
                      Consentement horodaté : {new Date(ambassadorConsentAt).toLocaleString('fr-FR')}
                    </div>
                  )}
                </div>

                {/* Lien de parrainage Ambassadeur */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                  <div className="text-xs font-black text-slate-900">Votre lien Ambassadeur personnel</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={ambassadorUrl}
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 outline-none"
                    />
                    <button
                      type="button"
                      disabled={!acceptedAmbassadorRules}
                      onClick={async () => {
                        if (!acceptedAmbassadorRules) {
                          setError('Veuillez accepter les Règles du Programme Ambassadeur ci-dessus avant de partager votre lien.');
                          return;
                        }
                        try {
                          await navigator.clipboard.writeText(ambassadorUrl);
                          setCopiedAmbassadorLink(true);
                          setTimeout(() => setCopiedAmbassadorLink(false), 2200);
                        } catch {}
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {copiedAmbassadorLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedAmbassadorLink ? 'Copié' : 'Copier'}</span>
                    </button>
                  </div>
                </div>

                {/* Actions rapides terrain */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={acceptedAmbassadorRules ? `https://wa.me/?text=${encodeURIComponent(waPitch)}` : '#'}
                    target={acceptedAmbassadorRules ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!acceptedAmbassadorRules) {
                        e.preventDefault();
                        setError('Veuillez accepter les Règles du Programme Ambassadeur ci-dessus avant de prospecter.');
                      }
                    }}
                    className={`py-3 px-4 rounded-2xl font-black text-xs flex items-center justify-center gap-2 shadow-sm transition ${
                      acceptedAmbassadorRules
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Prospecter sur WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>Créer une boutique client</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default StoreDelegationModal;
