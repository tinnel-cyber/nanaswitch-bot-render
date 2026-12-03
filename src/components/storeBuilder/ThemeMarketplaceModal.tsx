import React, { useMemo, useState } from 'react';
import {
  Store,
  Search,
  Eye,
  Sparkles,
  Upload,
  TrendingUp,
  Star,
  X,
  Check,
  Download,
  ShieldCheck,
  Puzzle
} from 'lucide-react';
import {
  STORE_EXTENSIONS_CATALOG,
  StoreExtensionDefinition
} from '../../themes/blankCustom/extensionsCatalog';
import {
  MarketplaceThemeItem,
  listMarketplaceThemes,
  submitMarketplaceTheme,
  purchaseOrActivateMarketplaceTheme,
  getPurchasedThemeIds
} from '../../services/themeMarketplaceService';
import {
  ThemeKitExportParams,
  generateStandaloneSiteHtml,
  generateThemeZipBlob,
  downloadBlobFile
} from './funnelThemeExporter';

interface ThemeMarketplaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: ThemeKitExportParams;
  defaultAuthorName?: string;
  onInstallTheme: (theme: MarketplaceThemeItem) => void;
  onNotify?: (msg: string) => void;
  installedExtensions?: Record<string, any>;
  onToggleExtension?: (ext: StoreExtensionDefinition, enabled: boolean) => void;
  onUpdateExtensionSetting?: (extId: string, key: string, value: any) => void;
}

const CATEGORIES = [
  'Tous',
  'Santé & Médical',
  'Services & B2B',
  'Restauration & Food',
  'Formation & Coaching',
  'E-Commerce',
  'Immobilier',
  'Autre'
];

export const ThemeMarketplaceModal: React.FC<ThemeMarketplaceModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  defaultAuthorName = 'Mon Studio',
  onInstallTheme,
  onNotify,
  installedExtensions = {},
  onToggleExtension,
  onUpdateExtensionSetting
}) => {
  const [activeTab, setActiveTab] = useState<'explore' | 'extensions' | 'publish' | 'earnings'>('explore');
  const [extCategory, setExtCategory] = useState<string>('Tous');
  const [themes, setThemes] = useState<MarketplaceThemeItem[]>(() => listMarketplaceThemes());
  const [purchasedIds, setPurchasedIds] = useState<string[]>(() => getPurchasedThemeIds());

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tous');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [previewTheme, setPreviewTheme] = useState<MarketplaceThemeItem | null>(null);

  // Formulaire de publication créateur
  const [publishName, setPublishName] = useState(currentProject.title || 'Mon Thème Pro');
  const [publishCategory, setPublishCategory] = useState('Services & B2B');
  const [publishDesc, setPublishDesc] = useState(currentProject.subtitle || '');
  const [publishPrice, setPublishPrice] = useState('15000');
  const [publishAuthor, setPublishAuthor] = useState(defaultAuthorName);

  const filteredThemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return themes.filter((t) => {
      if (selectedCategory !== 'Tous' && t.category !== selectedCategory) return false;
      if (priceFilter === 'free' && t.price > 0) return false;
      if (priceFilter === 'paid' && t.price <= 0) return false;
      if (
        q &&
        !t.name.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q) &&
        !t.authorName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [themes, searchQuery, selectedCategory, priceFilter]);

  const creatorThemes = useMemo(
    () =>
      themes.filter(
        (t) =>
          t.authorName.toLowerCase() === (publishAuthor || defaultAuthorName).trim().toLowerCase() ||
          t.badge.includes('CRÉATEUR')
      ),
    [themes, publishAuthor, defaultAuthorName]
  );

  const creatorStats = useMemo(() => {
    let totalSales = 0;
    let grossRevenue = 0;
    let netRevenue = 0;
    creatorThemes.forEach((t) => {
      const sales = t.salesCount || 0;
      const gross = sales * (t.price || 0);
      totalSales += sales;
      grossRevenue += gross;
      netRevenue += Math.round(gross * (1 - (t.commissionRate || 0.2)));
    });
    return { totalSales, grossRevenue, netRevenue };
  }, [creatorThemes]);

  if (!isOpen) return null;

  const handleActivateOrBuy = (theme: MarketplaceThemeItem) => {
    const isUnlocked = theme.price === 0 || purchasedIds.includes(theme.id);
    const { theme: activated, platformFee, creatorNet } = purchaseOrActivateMarketplaceTheme(theme.id);
    if (!activated) return;

    setThemes(listMarketplaceThemes());
    setPurchasedIds(getPurchasedThemeIds());
    onInstallTheme(activated);

    if (onNotify) {
      if (theme.price > 0 && !isUnlocked) {
        onNotify(
          `✅ Thème "${theme.name}" acheté (${theme.price.toLocaleString('fr-FR')} FCFA • Créateur: ${creatorNet.toLocaleString('fr-FR')} F / Commission: ${platformFee.toLocaleString('fr-FR')} F) et activé !`
        );
      } else {
        onNotify(`⚡ Thème "${theme.name}" activé et prêt à personnaliser !`);
      }
    }
    onClose();
  };

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishName.trim()) return;
    const created = submitMarketplaceTheme({
      name: publishName,
      category: publishCategory,
      description: publishDesc,
      price: Number(publishPrice) || 0,
      authorName: publishAuthor || defaultAuthorName,
      themeMeta: {
        title: currentProject.title || publishName,
        subtitle: currentProject.subtitle || publishDesc,
        primaryColor: currentProject.primaryColor || '#f59e0b',
        accentColor: currentProject.accentColor || '#fb923c',
        bgColor: currentProject.bgColor || '#070b14'
      },
      pages: currentProject.pages,
      stepsData: currentProject.stepsData
    });
    setThemes(listMarketplaceThemes());
    setActiveTab('explore');
    if (onNotify) {
      onNotify(`🚀 Thème "${created.name}" publié sur la Marketplace !`);
    }
  };

  const handleDownloadThemeZip = (theme: MarketplaceThemeItem) => {
    const blob = generateThemeZipBlob({
      title: theme.themeMeta.title || theme.name,
      subtitle: theme.themeMeta.subtitle || theme.description,
      pages: theme.pages,
      stepsData: theme.stepsData,
      primaryColor: theme.themeMeta.primaryColor,
      accentColor: theme.themeMeta.accentColor,
      bgColor: theme.themeMeta.bgColor,
      surfaceColor: theme.themeMeta.surfaceColor,
      textColor: theme.themeMeta.textColor,
      mutedColor: theme.themeMeta.mutedColor,
      designPreset: theme.themeMeta.designPreset
    });
    downloadBlobFile(`${theme.id}.zip`, blob);
    if (onNotify) onNotify(`📦 Pack ZIP "${theme.name}" téléchargé !`);
  };

  const previewPrice = Math.max(0, Number(publishPrice) || 0);
  const previewNet = Math.round(previewPrice * 0.8);
  const previewFee = previewPrice - previewNet;

  return (
    <div className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Marketplace de Thèmes & Sites Web 🏪</h3>
              <p className="text-xs text-slate-400">
                Activez un thème clé-en-main en 1 clic ou vendez vos créations avec 80 % de revenus créateur
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-3 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === 'explore' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Explorer ({themes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('extensions')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === 'extensions' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span>Extensions Pro ({STORE_EXTENSIONS_CATALOG.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('publish')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === 'publish' ? 'bg-indigo-600 text-white font-black' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Vendre mon Thème</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('earnings')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === 'earnings' ? 'bg-emerald-600 text-white font-black' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Mes Ventes & Revenus</span>
          </button>
        </div>

        {/* TAB 1: EXPLORE */}
        {activeTab === 'explore' && (
          <div className="flex-1 flex flex-col min-h-0 mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un thème (clinique, restaurant, agence, boutique...)"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                {[
                  { id: 'all', label: 'Tous' },
                  { id: 'free', label: 'Gratuits' },
                  { id: 'paid', label: 'Premium' }
                ].map((pf) => (
                  <button
                    key={pf.id}
                    type="button"
                    onClick={() => setPriceFilter(pf.id as 'all' | 'free' | 'paid')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      priceFilter === pf.id ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer border transition ${
                    selectedCategory === cat
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pr-1">
              {filteredThemes.map((theme) => {
                const isUnlocked = theme.price === 0 || purchasedIds.includes(theme.id);
                return (
                  <div
                    key={theme.id}
                    className="rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 overflow-hidden flex flex-col transition"
                  >
                    <div
                      className="h-36 p-2.5 flex flex-col justify-between relative overflow-hidden border-b border-slate-800"
                      style={{
                        backgroundColor: theme.themeMeta?.bgColor || '#0f172a',
                        color: theme.themeMeta?.textColor || '#f8fafc',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 z-10">
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-rose-400/80" />
                          <span className="w-2 h-2 rounded-full bg-amber-400/80" />
                          <span className="w-2 h-2 rounded-full bg-emerald-400/80" />
                          <span className="ml-1.5 px-2 py-0.5 rounded-full bg-black/60 text-[9px] font-black text-white border border-white/15">
                            {theme.badge}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-slate-950/90 text-[10px] font-black text-amber-300 border border-amber-400/30">
                          {theme.price === 0 ? 'GRATUIT' : `${theme.price.toLocaleString('fr-FR')} F`}
                        </span>
                      </div>

                      <div className="grid grid-cols-12 gap-2 items-center my-auto px-1 z-10">
                        <div className="col-span-7 space-y-1">
                          <div className="text-[11px] font-black leading-tight line-clamp-1">
                            {theme.themeMeta?.title || theme.name}
                          </div>
                          <div className="text-[9px] opacity-75 line-clamp-2 leading-snug">
                            {theme.themeMeta?.subtitle || theme.description}
                          </div>
                          <span
                            className="inline-block px-2 py-0.5 rounded text-[8px] font-black text-white mt-0.5"
                            style={{ backgroundColor: theme.themeMeta?.primaryColor || '#f59e0b' }}
                          >
                            Découvrir →
                          </span>
                        </div>
                        <div className="col-span-5">
                          {theme.themeMeta?.heroImage ? (
                            <img
                              src={theme.themeMeta.heroImage}
                              alt={theme.name}
                              className="w-full h-16 object-cover rounded-lg border border-black/10 shadow-md"
                            />
                          ) : (
                            <div className={`w-full h-16 rounded-lg bg-gradient-to-br ${theme.previewGradient}`} />
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[9px] font-bold z-10">
                        <span className="bg-black/65 text-white px-2 py-0.5 rounded">{theme.category}</span>
                        <span className="flex items-center gap-1 bg-black/65 text-white px-2 py-0.5 rounded">
                          <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
                          {theme.rating.toFixed(1)} ({theme.salesCount})
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h4 className="text-sm font-black text-white line-clamp-1">{theme.name}</h4>
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{theme.description}</p>
                        <p className="text-[10px] text-slate-500 mt-1.5">
                          Par <strong className="text-slate-300">{theme.authorName}</strong> • {theme.pages.length} pages
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewTheme(theme)}
                          className="px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Aperçu live interactif"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Aperçu</span>
                        </button>
                        {isUnlocked && (
                          <button
                            type="button"
                            onClick={() => handleDownloadThemeZip(theme)}
                            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-slate-700 cursor-pointer"
                            title="Télécharger le pack ZIP HTML/CSS"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleActivateOrBuy(theme)}
                          className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer transition"
                        >
                          {isUnlocked ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Activer</span>
                            </>
                          ) : (
                            <span>Acheter & Activer</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: PUBLISH */}
        {activeTab === 'publish' && (
          <form onSubmit={handlePublishSubmit} className="flex-1 overflow-y-auto mt-4 space-y-4">
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300 space-y-1">
                <p className="font-bold text-white">
                  Publiez votre projet actuel ({currentProject.pages.length} page{currentProject.pages.length > 1 ? 's' : ''}) sur la Marketplace
                </p>
                <p className="text-slate-400">
                  Les scripts libres sont automatiquement neutralisés lors de la distribution pour garantir la sécurité des acheteurs. Vous touchez <strong>80 %</strong> de chaque vente.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Nom du Thème</label>
                <input
                  type="text"
                  required
                  value={publishName}
                  onChange={(e) => setPublishName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Catégorie</label>
                <select
                  value={publishCategory}
                  onChange={(e) => setPublishCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  {CATEGORIES.filter((c) => c !== 'Tous').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Prix de vente (FCFA — 0 = Gratuit)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={publishPrice}
                  onChange={(e) => setPublishPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Nom du Créateur / Studio</label>
                <input
                  type="text"
                  required
                  value={publishAuthor}
                  onChange={(e) => setPublishAuthor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-300 block mb-1">Description commerciale</label>
              <textarea
                rows={3}
                value={publishDesc}
                onChange={(e) => setPublishDesc(e.target.value)}
                placeholder="Décrivez les points forts, les pages incluses et la cible idéale..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-slate-400">Revenu net par vente (80 %) : </span>
                <strong className="text-emerald-400">{previewNet.toLocaleString('fr-FR')} FCFA</strong>
                <span className="text-slate-500 ml-2">(Commission plateforme 20 % : {previewFee.toLocaleString('fr-FR')} FCFA)</span>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer shadow-lg"
              >
                Publier sur la Marketplace 🚀
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: EARNINGS */}
        {activeTab === 'earnings' && (
          <div className="flex-1 overflow-y-auto mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Thèmes publiés</div>
                <div className="text-2xl font-black text-white mt-1">{creatorThemes.length}</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Ventes & Activations</div>
                <div className="text-2xl font-black text-amber-400 mt-1">{creatorStats.totalSales}</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Revenu Net Créateur (80 %)</div>
                <div className="text-2xl font-black text-emerald-400 mt-1">
                  {creatorStats.netRevenue.toLocaleString('fr-FR')} FCFA
                </div>
              </div>
            </div>

            {creatorThemes.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
                Vous n'avez pas encore publié de thème. Utilisez l'onglet <strong>« Vendre mon Thème »</strong> pour mettre votre première création en ligne !
              </div>
            ) : (
              <div className="space-y-2">
                {creatorThemes.map((t) => {
                  const net = Math.round((t.salesCount || 0) * (t.price || 0) * 0.8);
                  return (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-black text-white">{t.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {t.category} • {t.price === 0 ? 'Gratuit' : `${t.price.toLocaleString('fr-FR')} FCFA`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-amber-300">{t.salesCount} vente(s)</div>
                        <div className="text-[11px] text-emerald-400 font-bold">+{net.toLocaleString('fr-FR')} FCFA net</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: EXTENSIONS SHOPIFY & WORDPRESS */}
        {activeTab === 'extensions' && (
          <div className="flex-1 flex flex-col min-h-0 mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {['Tous', 'Conversion', 'Confiance', 'UX', 'Sécurité'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setExtCategory(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer border transition ${
                      extCategory === cat
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400">
                Inclus automatiquement en ligne & dans vos exports HTML/ZIP
              </span>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 pr-1">
              {STORE_EXTENSIONS_CATALOG.filter(
                (ext) => extCategory === 'Tous' || ext.category === extCategory
              ).map((ext) => {
                const currentExt = installedExtensions[ext.id];
                const isActive = Boolean(currentExt?.enabled);
                const priceLabel =
                  ext.pricingTier === 'free'
                    ? 'GRATUIT'
                    : ext.pricingTier === 'pro'
                    ? 'PRO'
                    : `${(ext.priceFcfa || 5000).toLocaleString('fr-FR')} F`;

                return (
                  <div
                    key={ext.id}
                    className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                      isActive
                        ? 'bg-slate-950 border-cyan-500/50 shadow-lg shadow-cyan-500/5'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl">{ext.icon}</span>
                          <div>
                            <h4 className="text-xs font-black text-white">{ext.name}</h4>
                            <span className="text-[10px] font-bold text-slate-400">{ext.category}</span>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                            ext.pricingTier === 'free'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {priceLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{ext.description}</p>

                      {isActive && ext.settingFields && ext.settingFields.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                          {ext.settingFields.map((field) => (
                            <div key={field.key}>
                              <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                                {field.label}
                              </label>
                              <input
                                type={field.type || 'text'}
                                value={currentExt?.settings?.[field.key] ?? ext.defaultSettings[field.key] ?? ''}
                                onChange={(e) => onUpdateExtensionSetting?.(ext.id, field.key, e.target.value)}
                                placeholder={field.placeholder}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white focus:outline-none focus:border-cyan-500"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleExtension?.(ext, !isActive)}
                      className={`w-full py-2 rounded-xl text-xs font-black cursor-pointer transition ${
                        isActive
                          ? 'bg-cyan-500/20 hover:bg-rose-500/20 text-cyan-300 hover:text-rose-300 border border-cyan-500/40'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {isActive
                        ? '✓ Activée (Cliquer pour désactiver)'
                        : ext.pricingTier === 'free'
                        ? 'Activer gratuitement ⚡'
                        : `Acheter & Activer (${priceLabel})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* LIVE PREVIEW OVERLAY */}
      {previewTheme && (
        <div className="fixed inset-0 z-[150] bg-black/90 flex flex-col p-3 sm:p-5 backdrop-blur-md">
          <div className="flex items-center justify-between pb-3 text-white">
            <div>
              <h4 className="text-sm font-black">Aperçu Live : {previewTheme.name}</h4>
              <p className="text-[11px] text-slate-400">
                Testez la navigation multi-pages avant d'activer ou d'acheter
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = previewTheme;
                  setPreviewTheme(null);
                  handleActivateOrBuy(target);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                {previewTheme.price === 0 || purchasedIds.includes(previewTheme.id)
                  ? 'Activer ce Thème ⚡'
                  : `Acheter (${previewTheme.price.toLocaleString('fr-FR')} FCFA)`}
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <iframe
            title={`Aperçu ${previewTheme.name}`}
            sandbox="allow-scripts allow-forms"
            srcDoc={generateStandaloneSiteHtml({
              title: previewTheme.themeMeta.title || previewTheme.name,
              subtitle: previewTheme.themeMeta.subtitle || previewTheme.description,
              pages: previewTheme.pages,
              stepsData: previewTheme.stepsData,
              primaryColor: previewTheme.themeMeta.primaryColor,
              accentColor: previewTheme.themeMeta.accentColor,
              bgColor: previewTheme.themeMeta.bgColor,
              surfaceColor: previewTheme.themeMeta.surfaceColor,
              textColor: previewTheme.themeMeta.textColor,
              mutedColor: previewTheme.themeMeta.mutedColor,
              designPreset: previewTheme.themeMeta.designPreset
            })}
            className="flex-1 w-full rounded-2xl border border-slate-700 bg-slate-950"
          />
        </div>
      )}
    </div>
  );
};
