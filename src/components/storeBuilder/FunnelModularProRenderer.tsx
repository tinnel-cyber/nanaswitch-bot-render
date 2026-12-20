import React, { useState, useEffect } from 'react';
import { generateFlexStudioHtmlCss } from './FlexStudioProModal';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Flame,
  Sparkles,
  Play,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Users,
  GraduationCap,
  Radio,
  Smartphone,
  ShoppingBag,
  CreditCard,
  Mail,
  MessageSquare,
  Activity,
  Share2,
  ExternalLink,
  Star,
  Copy,
  Check,
  Award,
} from 'lucide-react';
import { QuizFunnelBlock } from '../cro/QuizFunnelBlock';
import { DynamicHeadingBlock } from '../cro/DynamicHeadingBlock';
import { ScrollytellingBlock } from '../cro/ScrollytellingBlock';
import StealthYouTubePlayer, { extractYouTubeVideoId } from '../lms/video/StealthYouTubePlayer';
import { computeBlockContainerStyle, compileScopedCustomCss } from './funnelPixelEngine';
import { buildFluidClamp } from './saasDesignEngine';
import { compileMonacoToSandboxDoc } from './esbuildSandboxCompiler';
import {
  AppStore,
  AppRouter,
  interpolateText,
  isNodeVisible,
  resolveRepeatScopes,
  runWorkflow,
} from './appLogicEngine';

interface BlockTheme {
  text: string;
  bodyText: string;
  mutedText: string;
  primaryText: string;
  accentText: string;
  cardBg: string;
  border: string;
  moduleGradient: string;
}

interface ResolvedBtn {
  bg: string;
  text: string;
  gradient: string;
}

const PixelInteractiveCarousel: React.FC<{ data: any; blk: BlockTheme; resolvedBtn: ResolvedBtn }> = ({
  data,
  blk,
}) => {
  const slides = Array.isArray(data.slides) ? data.slides : [];
  const [idx, setIdx] = useState(0);
  if (slides.length === 0) return null;
  const current = slides[idx % slides.length];

  return (
    <div className="space-y-3">
      {data.title && (
        <h3 className="text-lg font-black text-center" style={{ color: blk.text }}>
          {data.title}
        </h3>
      )}
      <div
        className="relative overflow-hidden rounded-2xl border"
        style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
      >
        {current.imageUrl && (
          <img src={current.imageUrl} alt={current.title || ''} className="w-full h-56 object-cover" />
        )}
        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold" style={{ color: blk.text }}>
              {current.title}
            </div>
            {current.caption && (
              <div className="text-xs" style={{ color: blk.mutedText }}>
                {current.caption}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIdx((p) => (p - 1 + slides.length) % slides.length);
              }}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: blk.border, color: blk.text }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIdx((p) => (p + 1) % slides.length);
              }}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: blk.border, color: blk.text }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const PixelProductGallery: React.FC<{ data: any; blk: BlockTheme }> = ({ data, blk }) => {
  const images: string[] = Array.isArray(data.images) ? data.images : [];
  const [active, setActive] = useState(0);
  if (images.length === 0) return null;

  return (
    <div className="space-y-3">
      {data.title && (
        <h3 className="text-lg font-black text-center" style={{ color: blk.text }}>
          {data.title}
        </h3>
      )}
      <div
        className="rounded-2xl overflow-hidden border"
        style={{ borderColor: blk.border, backgroundColor: blk.cardBg }}
      >
        <img src={images[active] || images[0]} alt="Produit" className="w-full h-64 object-cover" />
      </div>
      <div className="flex items-center justify-center gap-2">
        {images.map((img, i) => (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActive(i);
            }}
            className={`w-14 h-14 rounded-xl overflow-hidden border-2 cursor-pointer transition ${
              active === i ? 'scale-105' : 'opacity-65 hover:opacity-100'
            }`}
            style={{ borderColor: active === i ? blk.primaryText : blk.border }}
          >
            <img src={img} alt="" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
};

const PixelMultistepForm: React.FC<{ data: any; blk: BlockTheme; resolvedBtn: ResolvedBtn }> = ({
  data,
  blk,
  resolvedBtn,
}) => {
  const steps = Array.isArray(data.steps) && data.steps.length > 0 ? data.steps : [{ label: 'Votre email', placeholder: 'email@exemple.com' }];
  const [stepIdx, setStepIdx] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const progress = Math.round(((stepIdx + 1) / steps.length) * 100);

  return (
    <div
      className="p-5 rounded-2xl border space-y-4"
      style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
    >
      <div className="space-y-1 text-center">
        <h3 className="text-lg font-black" style={{ color: blk.text }}>
          {data.title}
        </h3>
        {data.subtitle && (
          <p className="text-xs" style={{ color: blk.mutedText }}>
            {data.subtitle}
          </p>
        )}
      </div>
      <div className="w-full h-2 rounded-full overflow-hidden bg-slate-800/40">
        <div className="h-full transition-all duration-300" style={{ width: `${progress}%`, background: resolvedBtn.gradient || resolvedBtn.bg }} />
      </div>
      {submitted ? (
        <div className="p-4 rounded-xl text-center text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30">
          ✅ Merci ! Vos réponses ont bien été enregistrées.
        </div>
      ) : (
        <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: blk.primaryText }}>
            <span>
              Étape {stepIdx + 1} / {steps.length}
            </span>
            <span>{progress}%</span>
          </div>
          <label className="block text-xs font-bold" style={{ color: blk.text }}>
            {steps[stepIdx]?.label}
          </label>
          <input
            type="text"
            placeholder={steps[stepIdx]?.placeholder || ''}
            className="w-full px-3 py-2.5 rounded-xl border text-xs outline-none bg-transparent"
            style={{ borderColor: blk.border, color: blk.text }}
          />
          <button
            type="button"
            onClick={() => {
              if (stepIdx < steps.length - 1) setStepIdx((s) => s + 1);
              else setSubmitted(true);
            }}
            className="w-full py-2.5 rounded-xl font-bold text-xs cursor-pointer transition hover:opacity-95"
            style={{ background: resolvedBtn.gradient || resolvedBtn.bg, color: resolvedBtn.text }}
          >
            {stepIdx < steps.length - 1 ? 'Continuer →' : data.ctaText || 'Valider'}
          </button>
        </div>
      )}
    </div>
  );
};

const PixelEvergreenTimer: React.FC<{ data: any; blk: BlockTheme; resolvedBtn: ResolvedBtn }> = ({
  data,
  blk,
  resolvedBtn,
}) => {
  const initialSecs = Math.max(60, (Number(data.minutes) || 45) * 60);
  const [secs, setSecs] = useState(initialSecs);

  useEffect(() => {
    const id = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : initialSecs)), 1000);
    return () => clearInterval(id);
  }, [initialSecs]);

  const mins = Math.floor(secs / 60);
  const rem = secs % 60;

  return (
    <div
      className="p-5 rounded-2xl border text-center space-y-3"
      style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
    >
      {data.badge && (
        <span
          className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
          style={{ backgroundColor: `${blk.primaryText}22`, color: blk.primaryText }}
        >
          {data.badge}
        </span>
      )}
      <h4 className="text-sm font-black" style={{ color: blk.text }}>
        {data.title}
      </h4>
      <div className="flex items-center justify-center gap-3 font-mono">
        <div className="px-3 py-2 rounded-xl border text-lg font-black" style={{ borderColor: blk.border, color: blk.primaryText }}>
          {String(mins).padStart(2, '0')}m
        </div>
        <span className="font-black" style={{ color: blk.mutedText }}>:</span>
        <div className="px-3 py-2 rounded-xl border text-lg font-black" style={{ borderColor: blk.border, color: blk.primaryText }}>
          {String(rem).padStart(2, '0')}s
        </div>
      </div>
      {data.ctaText && (
        <button
          type="button"
          className="px-5 py-2.5 rounded-xl text-xs font-black cursor-pointer"
          style={{ background: resolvedBtn.gradient || resolvedBtn.bg, color: resolvedBtn.text }}
        >
          {data.ctaText}
        </button>
      )}
    </div>
  );
};

const PixelPromoBanner: React.FC<{ data: any; blk: BlockTheme; resolvedBtn: ResolvedBtn }> = ({
  data,
  blk,
  resolvedBtn,
}) => {
  const [copied, setCopied] = useState(false);
  return (
    <div
      className="px-4 py-3 rounded-xl border flex flex-wrap items-center justify-between gap-3"
      style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
    >
      <div className="flex items-center gap-2.5">
        <Flame className="w-4 h-4 shrink-0" style={{ color: blk.primaryText }} />
        <div>
          {data.badge && (
            <span className="text-[10px] font-black uppercase mr-2" style={{ color: blk.primaryText }}>
              {data.badge}
            </span>
          )}
          <span className="text-xs font-bold" style={{ color: blk.text }}>
            {data.title}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {data.promoCode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard?.writeText(data.promoCode);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed text-[11px] font-mono font-bold cursor-pointer"
            style={{ borderColor: blk.primaryText, color: blk.primaryText }}
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            <span>{data.promoCode}</span>
          </button>
        )}
        <span
          className="px-3 py-1.5 rounded-lg text-[11px] font-black"
          style={{ background: resolvedBtn.gradient || resolvedBtn.bg, color: resolvedBtn.text }}
        >
          {data.ctaText || 'Profiter'}
        </span>
      </div>
    </div>
  );
};

const PixelCustomTsxPreview: React.FC<{ code: string; title?: string; blk: BlockTheme }> = ({
  code,
  title,
  blk,
}) => {
  const [srcDoc, setSrcDoc] = useState('');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    compileMonacoToSandboxDoc(code || '')
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setSrcDoc(res.srcDoc);
          setErr(null);
        } else {
          setErr(res.error || 'Erreur compilation');
        }
      })
      .catch((e) => active && setErr(e?.message || 'Erreur compilation'));
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: blk.border, backgroundColor: blk.cardBg }}>
      <div className="px-3 py-1.5 border-b flex items-center justify-between text-[10px] font-mono" style={{ borderColor: blk.border, color: blk.mutedText }}>
        <span>⚛️ {title || 'Composant React / App IA'}</span>
        {err ? <span className="text-rose-400">Erreur: {err}</span> : <span className="text-emerald-400">Sandbox actif</span>}
      </div>
      {srcDoc && (
        <iframe
          title={title || 'React App'}
          sandbox="allow-scripts allow-forms"
          srcDoc={srcDoc}
          className="w-full h-64 bg-white border-0"
        />
      )}
    </div>
  );
};

const OnMountWorkflowRunner: React.FC<{
  actions?: any[];
  routeKey: string;
  exec: (actions: any[]) => void;
}> = ({ actions, routeKey, exec }) => {
  const ranRef = React.useRef<string>('');
  useEffect(() => {
    if (!Array.isArray(actions) || actions.length === 0) return;
    const sig = `${routeKey}:${JSON.stringify(actions)}`;
    if (ranRef.current === sig) return;
    ranRef.current = sig;
    exec(actions);
  }, [routeKey, actions]);
  return null;
};

export interface ActionWrapperProps {
  onClickWorkflow?: any[];
  onSubmitWorkflow?: any[];
  runWorkflow: (actions: any[], scope?: Record<string, any>) => void;
  localScope?: Record<string, any>;
  isForm?: boolean;
  children: React.ReactNode;
}

export const WidgetActionWrapper: React.FC<ActionWrapperProps> = ({
  onClickWorkflow,
  onSubmitWorkflow,
  runWorkflow: exec,
  localScope = {},
  isForm = false,
  children,
}) => {
  if (isForm) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onSubmitWorkflow?.length) exec(onSubmitWorkflow, localScope);
        }}
        className="w-full"
      >
        {children}
      </form>
    );
  }

  if (onClickWorkflow?.length) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          exec(onClickWorkflow, localScope);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            exec(onClickWorkflow, localScope);
          }
        }}
        className="cursor-pointer contents"
      >
        {children}
      </div>
    );
  }

  return <>{children}</>;
};

export function renderModularProBlock(
  block: any,
  rawBlk: BlockTheme,
  resolvedBtn: ResolvedBtn,
  canvasDevice: 'desktop' | 'tablet' | 'mobile' = 'desktop',
  renderChildBlock?: (childBlock: any, nextDepth: number) => React.ReactNode,
  depth = 0,
  appCtx?: { appStore?: AppStore; router?: AppRouter | null; localScope?: Record<string, any>; isPreview?: boolean }
): React.ReactNode | null {
  const d = block.data || {};
  const storeData = appCtx?.appStore ? appCtx.appStore.getAll() : {};
  const localScope = appCtx?.localScope || {};
  const nodeVisible = isNodeVisible(d.visibleIf, storeData, localScope);
  if (!nodeVisible && appCtx?.isPreview) {
    return null;
  }
  const t = (val: any) => (appCtx?.appStore ? interpolateText(val, storeData, localScope) : val);
  const execWorkflow = (actions: any[], scope: Record<string, any> = localScope) => {
    if (appCtx?.appStore) {
      runWorkflow(actions, appCtx.appStore, scope, appCtx.router || null);
    }
  };
  const ps = d.pixelStyle || {};
  const blk: BlockTheme = {
    ...rawBlk,
    text: ps.textColor || rawBlk.text,
    bodyText: ps.textColor || rawBlk.bodyText,
    cardBg: ps.bgType === 'solid' && ps.bgColor ? ps.bgColor : rawBlk.cardBg,
    border: ps.borderColor || rawBlk.border,
  };
  const btnStyle = { background: resolvedBtn.gradient || resolvedBtn.bg, color: resolvedBtn.text };

  switch (block.type) {
    // ------------------------------------------------------------------------
    // CONTENEUR FLEXBOX PRO (ELEMENTOR / WEBFLOW STYLE - IMBRICATION RÉCURSIVE)
    // ------------------------------------------------------------------------
    case 'flex_container': {
      if (d.flexStudioTree && d.flexStudioTree.kind === 'container') {
        const compiled = generateFlexStudioHtmlCss(d.flexStudioTree);
        return (
          <div className="w-full">
            <style dangerouslySetInnerHTML={{ __html: compiled.css }} />
            <div dangerouslySetInnerHTML={{ __html: compiled.html }} />
          </div>
        );
      }
      const items = Array.isArray(d.flexItems) ? d.flexItems : [];
      const isMobile = canvasDevice === 'mobile';
      const activeDirection =
        isMobile && d.mobileFlexDirection && d.mobileFlexDirection !== 'inherit'
          ? d.mobileFlexDirection
          : d.flexDirection || 'row';
      const showGuides = Boolean(d.showGuides);
      const dirLabels: Record<string, string> = {
        row: 'Ligne →',
        'row-reverse': '← Ligne Inv.',
        column: 'Colonne ↓',
        'column-reverse': '↑ Col. Inv.',
      };
      const depthColors = ['#6366f1', '#22d3ee', '#10b981', '#f59e0b', '#ef4444'];
      const depthColor = depthColors[Math.min(depth, 5) - 1] || '#6366f1';

      return (
        <div
          className="space-y-3 relative rounded-2xl transition-all"
          style={
            showGuides
              ? {
                  outline: `1.5px dashed ${depthColor}`,
                  outlineOffset: '4px',
                  boxShadow: `0 0 22px -4px ${depthColor}66, inset 0 0 14px -6px ${depthColor}33`,
                  padding: '24px 10px 10px',
                }
              : undefined
          }
        >
          {Array.isArray(d.onMountWorkflow) && d.onMountWorkflow.length > 0 && appCtx?.appStore && (
            <OnMountWorkflowRunner
              actions={d.onMountWorkflow}
              routeKey={String(storeData.route || '/')}
              exec={(acts) => execWorkflow(acts, localScope)}
            />
          )}
          {showGuides && (
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono pointer-events-none px-1 -mt-4 mb-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-900/95 border border-cyan-400/40 text-cyan-300 font-bold shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                  {dirLabels[activeDirection] || activeDirection}
                </span>
                {items.length > 1 && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/35 text-indigo-300 font-bold">
                    {items.length} cols
                  </span>
                )}
              </div>
              <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-white/10 text-slate-300">
                Niv.{depth + 1}
              </span>
            </div>
          )}
          {!nodeVisible && (
            <div className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2 py-1 text-center">
              Condition ({d.visibleIf?.path}) : masqué en mode aperçu
            </div>
          )}
          {d.title && (
            <h3 className="text-xl font-black text-center" style={{ color: blk.text }}>
              {t(d.title)}
            </h3>
          )}
          <div
            className={d.bentoMode ? 'saas-bento-grid' : undefined}
            style={
              d.bentoMode
                ? ({
                    '--bento-cols': String(Math.max(1, d.columnsCount || 4)),
                    '--bento-gap': `${typeof d.gapPx === 'number' ? d.gapPx : 16}px`,
                  } as React.CSSProperties)
                : {
                    display: 'flex',
                    flexDirection: activeDirection,
                    justifyContent: d.justifyContent || 'space-between',
                    alignItems: d.alignItems || 'stretch',
                    flexWrap: d.flexWrap || 'wrap',
                    gap: `${typeof d.gapPx === 'number' ? d.gapPx : 16}px`,
                  }
            }
          >
            {(d.repeatOn && appCtx?.appStore && items.length > 0
              ? resolveRepeatScopes({ repeatOn: d.repeatOn }, storeData, localScope).map((rScope, rIdx) => ({
                  ...items[0],
                  id: `${items[0].id || 'tpl'}_${rIdx}`,
                  __scope: rScope,
                }))
              : items.map((it: any) => ({ ...it, __scope: localScope }))
            ).map((item: any, idx: number) => {
              const itemScope = item.__scope || localScope;
              const stackVertical = isMobile && activeDirection.startsWith('column');
              const itemOrder = isMobile && typeof item.mobileOrder === 'number' ? item.mobileOrder : item.order ?? idx + 1;
              const basis = stackVertical ? '100%' : item.basisPercent || 'auto';
              const growVal = typeof item.flexGrow === 'number' ? item.flexGrow : 1;
              const shrinkVal = typeof item.flexShrink === 'number' ? item.flexShrink : 1;
              const nestedChildren = Array.isArray(item.children) ? item.children : [];
              const itemTitle = appCtx?.appStore ? interpolateText(item.title, storeData, itemScope) : item.title;
              const itemText = appCtx?.appStore ? interpolateText(item.text, storeData, itemScope) : item.text;
              const itemImg = appCtx?.appStore ? interpolateText(item.imageUrl, storeData, itemScope) : item.imageUrl;
              const hasWorkflow = Array.isArray(d.onClickWorkflow) && d.onClickWorkflow.length > 0;
              const itemClasses = [
                'p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all relative',
                d.bentoMode ? 'saas-bento-item' : '',
                d.saasGlass ? 'saas-glass' : '',
                d.saasSpotlight ? 'saas-spotlight' : '',
                d.saasReveal ? 'saas-reveal' : '',
                hasWorkflow ? 'cursor-pointer' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const itemStyle: React.CSSProperties & Record<string, any> = {
                background: d.saasGlass ? undefined : blk.moduleGradient,
                backgroundColor: d.saasGlass ? undefined : blk.cardBg,
                borderColor: showGuides ? depthColor : blk.border,
                color: d.textColor || undefined,
                opacity: !nodeVisible ? 0.45 : undefined,
                order: itemOrder,
                alignSelf: item.alignSelf || 'auto',
              };
              if (d.bentoMode) {
                itemStyle['--col-span'] = String(Math.max(1, item.colSpan ?? 1));
                itemStyle['--row-span'] = String(Math.max(1, item.rowSpan ?? 1));
              } else {
                itemStyle.flexGrow = growVal;
                itemStyle.flexShrink = shrinkVal;
                itemStyle.flexBasis = basis;
                itemStyle.minWidth = stackVertical ? '100%' : '0';
              }
              return (
                <React.Fragment key={item.id || idx}>
                  <div
                    className={itemClasses}
                    style={itemStyle}
                    onClick={
                      hasWorkflow && appCtx?.appStore
                        ? (e) => {
                            e.stopPropagation();
                            runWorkflow(d.onClickWorkflow, appCtx.appStore!, itemScope, appCtx?.router || null);
                          }
                        : undefined
                    }
                  >
                    {showGuides && (
                      <div className="flex items-center justify-between text-[9px] font-mono text-cyan-300/80 border-b border-white/10 pb-1">
                        <span>#{idx + 1} • {basis}</span>
                        <span>g:{growVal} s:{shrinkVal} o:{itemOrder}</span>
                      </div>
                    )}
                  {itemImg && (
                    <img
                      src={itemImg}
                      alt={itemTitle || ''}
                      className="w-full h-44 object-cover rounded-xl"
                    />
                  )}
                  <div className="space-y-2">
                    {itemTitle && (
                      <h4 className="text-base font-black" style={{ color: blk.text }}>
                        {itemTitle}
                      </h4>
                    )}
                    {itemText && (
                      <p className="text-xs leading-relaxed" style={{ color: blk.bodyText }}>
                        {itemText}
                      </p>
                    )}
                    {item.bindPath && appCtx?.appStore && (
                      <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                        {item.inputType === 'select' ? (
                          <select
                            className="saas-select"
                            value={String(appCtx.appStore.get(item.bindPath) ?? '')}
                            onChange={(e) => appCtx.appStore!.set(item.bindPath, e.target.value)}
                          >
                            {(Array.isArray(item.options) && item.options.length > 0
                              ? item.options
                              : [
                                  { value: '', label: item.placeholder || 'Choisir...' },
                                  { value: 'option1', label: 'Option 1' },
                                  { value: 'option2', label: 'Option 2' },
                                ]
                            ).map((opt: any, oIdx: number) => (
                              <option key={oIdx} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={item.inputType || 'text'}
                            className="saas-input"
                            placeholder={item.placeholder || item.bindPath}
                            value={String(appCtx.appStore.get(item.bindPath) ?? '')}
                            onChange={(e) => appCtx.appStore!.set(item.bindPath, e.target.value)}
                          />
                        )}
                      </div>
                    )}
                    {Array.isArray(item.subPills) && item.subPills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.subPills.map((pill: string, pIdx: number) => (
                          <span
                            key={pIdx}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                            style={{ borderColor: blk.primaryText, color: blk.primaryText }}
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                    )}
                    {nestedChildren.length > 0 && depth < 12 && renderChildBlock && (
                      <div className="space-y-3 pt-1">
                        {nestedChildren.map((child: any, cIdx: number) => {
                          const childPixelCss = computeBlockContainerStyle(child.data?.pixelStyle, canvasDevice);
                          const childScopedCss = compileScopedCustomCss(
                            `[data-funnel-block-id="${child.id || cIdx}"]`,
                            child.data?.pixelStyle?.customCss
                          );
                          return (
                            <div
                              key={child.id || cIdx}
                              data-funnel-block-id={child.id || cIdx}
                              className="rounded-xl"
                              style={childPixelCss}
                            >
                              {childScopedCss && <style>{childScopedCss}</style>}
                              {renderChildBlock(child, depth + 1)}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {item.buttonText && (
                    <div>
                      <span
                        className="inline-block px-4 py-2 rounded-xl text-xs font-black"
                        style={btnStyle}
                      >
                        {item.buttonText}
                      </span>
                    </div>
                  )}
                </div>
                {showGuides && idx < items.length - 1 && (
                  <div className="flex items-center justify-center text-cyan-400/80 pointer-events-none shrink-0" title={`Flux ${activeDirection}`}>
                    <span className="text-xs font-mono font-black">
                      {activeDirection === 'row' ? '→' : activeDirection === 'row-reverse' ? '←' : activeDirection === 'column' ? '↓' : '↑'}
                    </span>
                  </div>
                )}
              </React.Fragment>
              );
            })}
          </div>
        </div>
      );
    }

    // ------------------------------------------------------------------------
    // CRO & CONVERSION AVANCÉE
    // ------------------------------------------------------------------------
    case 'scrollytelling':
      return (
        <div className="rounded-2xl overflow-hidden" style={{ color: blk.text }}>
          <ScrollytellingBlock
            data={{ ...d, bgColor: d.bgColor || blk.cardBg, accentColor: d.accentColor || blk.primaryText }}
            isBuilderMode={true}
          />
        </div>
      );

    case 'dynamic_heading':
      return (
        <div className="rounded-2xl overflow-hidden" style={{ color: blk.text }}>
          <DynamicHeadingBlock
            data={{ ...d, bgColor: d.bgColor || blk.cardBg, accentColor: d.accentColor || blk.primaryText }}
            isBuilderMode={true}
          />
        </div>
      );

    case 'quiz_funnel':
      return (
        <div className="rounded-2xl overflow-hidden" style={{ color: blk.text }}>
          <QuizFunnelBlock
            data={{
              ...d,
              bgColor: d.bgColor || blk.cardBg,
              cardBgColor: d.cardBgColor || blk.cardBg,
              accentColor: d.accentColor || blk.primaryText,
            }}
            isBuilderMode={true}
          />
        </div>
      );

    case 'multistep_form':
      return <PixelMultistepForm data={d} blk={blk} resolvedBtn={resolvedBtn} />;

    case 'evergreen_countdown':
      return <PixelEvergreenTimer data={d} blk={blk} resolvedBtn={resolvedBtn} />;

    case 'social_proof_popup':
      return (
        <div
          className="max-w-sm mx-auto p-3.5 rounded-2xl border flex items-center gap-3 shadow-lg"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-black text-xs"
            style={btnStyle}
          >
            {(d.buyerName || 'A')[0]}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate" style={{ color: blk.text }}>
              {d.buyerName} ({d.city})
            </div>
            <div className="text-[11px]" style={{ color: blk.bodyText }}>
              {d.actionText}
            </div>
            <div className="text-[10px] flex items-center gap-1 mt-0.5" style={{ color: blk.primaryText }}>
              <CheckCircle2 className="w-3 h-3" /> {d.timeAgo} • {d.verifiedLabel}
            </div>
          </div>
        </div>
      );

    case 'comparison':
      return (
        <div className="space-y-4">
          {d.title && (
            <h3 className="text-lg font-black text-center" style={{ color: blk.text }}>
              {d.title}
            </h3>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl border space-y-2" style={{ borderColor: blk.border, backgroundColor: blk.cardBg }}>
              <div className="text-xs font-black text-rose-400 uppercase">{d.leftTitle || 'Avant'}</div>
              {(d.rows || []).map((r: any, i: number) => (
                <div key={i} className="flex items-start gap-2 text-xs" style={{ color: blk.mutedText }}>
                  <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{r.bad}</span>
                </div>
              ))}
            </div>
            <div className="p-4 rounded-2xl border space-y-2" style={{ borderColor: blk.primaryText, background: blk.moduleGradient, backgroundColor: blk.cardBg }}>
              <div className="text-xs font-black uppercase" style={{ color: blk.primaryText }}>
                {d.rightTitle || 'Avec nous'}
              </div>
              {(d.rows || []).map((r: any, i: number) => (
                <div key={i} className="flex items-start gap-2 text-xs font-semibold" style={{ color: blk.text }}>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{r.good}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'guarantee':
      return (
        <div
          className="p-5 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={btnStyle}>
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            {d.badge && (
              <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: blk.primaryText }}>
                {d.badge}
              </span>
            )}
            <h4 className="text-base font-black" style={{ color: blk.text }}>
              {d.title}
            </h4>
            <p className="text-xs leading-relaxed" style={{ color: blk.bodyText }}>
              {d.description}
            </p>
          </div>
        </div>
      );

    case 'founder':
      return (
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center gap-3">
            {d.avatarUrl && (
              <img src={d.avatarUrl} alt={d.founderName} className="w-12 h-12 rounded-full object-cover border" style={{ borderColor: blk.primaryText }} />
            )}
            <div>
              <div className="text-sm font-black" style={{ color: blk.text }}>
                {d.founderName}
              </div>
              <div className="text-[11px]" style={{ color: blk.primaryText }}>
                {d.founderRole}
              </div>
            </div>
          </div>
          <h4 className="text-base font-bold" style={{ color: blk.text }}>
            {d.title}
          </h4>
          <p className="text-xs italic leading-relaxed" style={{ color: blk.bodyText }}>
            “{d.letter}”
          </p>
        </div>
      );

    // ------------------------------------------------------------------------
    // URGENCE & BANNIÈRES PRO
    // ------------------------------------------------------------------------
    case 'banner_countdown_floating_top':
      return <PixelPromoBanner data={d} blk={blk} resolvedBtn={resolvedBtn} />;

    case 'banner_stock_ticker_marquee':
      return (
        <div
          className="px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-center gap-4 text-xs font-bold"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border, color: blk.text }}
        >
          {(d.items || []).map((item: string, i: number) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              {item}
            </span>
          ))}
        </div>
      );

    case 'banner_flash_stock_split': {
      const pct = Math.min(100, Math.max(5, Number(d.percentSold) || 85));
      return (
        <div
          className="p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-3 gap-4 items-center"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="md:col-span-2 space-y-2">
            <div className="text-sm font-black" style={{ color: blk.text }}>
              {d.title}
            </div>
            <div className="text-xs" style={{ color: blk.mutedText }}>
              {d.subtitle}
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800/40 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, ...btnStyle }} />
            </div>
            <div className="text-[11px] font-bold" style={{ color: blk.primaryText }}>
              {d.remainingText} ({pct}%)
            </div>
          </div>
          <div className="text-center md:text-right">
            <span className="inline-block px-4 py-2.5 rounded-xl text-xs font-black" style={btnStyle}>
              {d.ctaText}
            </span>
          </div>
        </div>
      );
    }

    case 'banner_floating_sticky_bottom':
      return (
        <div
          className="px-4 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-lg"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.primaryText }}
        >
          <div>
            <div className="text-xs font-black" style={{ color: blk.text }}>
              {d.productTitle}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-black" style={{ color: blk.primaryText }}>
                {d.price}
              </span>
              {d.oldPrice && (
                <span className="line-through text-[11px]" style={{ color: blk.mutedText }}>
                  {d.oldPrice}
                </span>
              )}
            </div>
          </div>
          <span className="px-4 py-2 rounded-xl text-xs font-black" style={btnStyle}>
            {d.ctaText}
          </span>
        </div>
      );

    // ------------------------------------------------------------------------
    // HEROS PRO
    // ------------------------------------------------------------------------
    case 'hero_studio_showcase_3d':
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center py-2">
          <div className="space-y-3">
            {d.badge && (
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase" style={{ backgroundColor: `${blk.primaryText}22`, color: blk.primaryText }}>
                {d.badge}
              </span>
            )}
            <h2 className="font-black leading-tight" style={{ color: blk.text, fontSize: buildFluidClamp(28, 56) }}>
              {d.title}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: blk.bodyText }}>
              {d.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <WidgetActionWrapper onClickWorkflow={d.onClickWorkflow} runWorkflow={execWorkflow} localScope={localScope}>
                <span className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black" style={btnStyle}>
                  {t(d.ctaText)} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </WidgetActionWrapper>
              {d.ratingText && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: blk.mutedText }}>
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" /> {t(d.ratingText)}
                </span>
              )}
            </div>
          </div>
          {d.imageUrl && (
            <div className="rounded-2xl overflow-hidden border shadow-xl" style={{ borderColor: blk.border }}>
              <img src={d.imageUrl} alt={d.title} className="w-full h-56 object-cover" />
            </div>
          )}
        </div>
      );

    case 'hero_vsl_cinematic': {
      const ytId = extractYouTubeVideoId(d.videoUrl || '');
      return (
        <div className="space-y-4 text-center py-2">
          {d.badge && (
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase" style={{ backgroundColor: `${blk.primaryText}22`, color: blk.primaryText }}>
              {t(d.badge)}
            </span>
          )}
          <h2 className="font-black max-w-2xl mx-auto leading-tight" style={{ color: blk.text, fontSize: buildFluidClamp(28, 56) }}>
            {t(d.title)}
          </h2>
          {d.subtitle && (
            <p className="text-xs max-w-xl mx-auto" style={{ color: blk.bodyText }}>
              {t(d.subtitle)}
            </p>
          )}
          <div className="max-w-xl mx-auto rounded-2xl overflow-hidden border aspect-video bg-black/80" style={{ borderColor: blk.border }}>
            {ytId ? (
              <StealthYouTubePlayer videoUrl={d.videoUrl} title={d.title || 'VSL'} />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                <Play className="w-8 h-8 mr-2" /> Aperçu Vidéo VSL
              </div>
            )}
          </div>
          <div>
            <WidgetActionWrapper onClickWorkflow={d.onClickWorkflow} runWorkflow={execWorkflow} localScope={localScope}>
              <span className="inline-block px-6 py-3 rounded-xl text-xs font-black shadow-lg" style={btnStyle}>
                {t(d.ctaText)}
              </span>
            </WidgetActionWrapper>
          </div>
        </div>
      );
    }

    case 'hero_luxury_signature':
      return (
        <div
          className="p-8 rounded-2xl border text-center space-y-4"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="text-[10px] font-bold tracking-[0.25em] uppercase" style={{ color: blk.primaryText }}>
            {t(d.badge)}
          </div>
          <h2 className="font-serif font-bold tracking-tight" style={{ color: blk.text, fontSize: buildFluidClamp(28, 56) }}>
            {t(d.title)}
          </h2>
          <p className="text-xs max-w-lg mx-auto leading-relaxed" style={{ color: blk.bodyText }}>
            {t(d.subtitle)}
          </p>
          <WidgetActionWrapper onClickWorkflow={d.onClickWorkflow} runWorkflow={execWorkflow} localScope={localScope}>
            <span className="inline-block px-6 py-2.5 rounded-full text-xs font-bold tracking-wide" style={btnStyle}>
              {t(d.ctaText)}
            </span>
          </WidgetActionWrapper>
        </div>
      );

    case 'hero_lead_conversion_engine':
      return (
        <div
          className="p-6 rounded-2xl border space-y-4"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          {d.badge && (
            <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-black uppercase" style={{ backgroundColor: `${blk.primaryText}22`, color: blk.primaryText }}>
              {t(d.badge)}
            </span>
          )}
          <h2 className="font-black leading-tight" style={{ color: blk.text, fontSize: buildFluidClamp(28, 56) }}>
            {t(d.title)}
          </h2>
          <ul className="space-y-1.5">
            {(d.bullets || []).map((b: string, i: number) => (
              <li key={i} className="flex items-center gap-2 text-xs" style={{ color: blk.bodyText }}>
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: blk.primaryText }} />
                <span>{t(b)}</span>
              </li>
            ))}
          </ul>
          <WidgetActionWrapper onClickWorkflow={d.onClickWorkflow} runWorkflow={execWorkflow} localScope={localScope}>
            <span className="inline-block px-5 py-2.5 rounded-xl text-xs font-black" style={btnStyle}>
              {t(d.ctaText)}
            </span>
          </WidgetActionWrapper>
        </div>
      );

    // ------------------------------------------------------------------------
    // E-COMMERCE, PAIEMENT AFRIQUE & CRM
    // ------------------------------------------------------------------------
    case 'mobile_money_afrique':
      return (
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-black text-sm" style={{ color: blk.text }}>
              <Smartphone className="w-4 h-4" style={{ color: blk.primaryText }} />
              <span>{d.title}</span>
            </div>
            <span className="text-sm font-black" style={{ color: blk.primaryText }}>
              {d.amount}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(d.providers || ['Wave', 'Orange Money', 'MTN MoMo', 'Moov']).map((p: string, i: number) => (
              <div
                key={i}
                className="px-2.5 py-2 rounded-xl border text-center text-[11px] font-bold"
                style={{ borderColor: blk.border, color: blk.text }}
              >
                {p}
              </div>
            ))}
          </div>
          <button type="button" className="w-full py-2.5 rounded-xl text-xs font-black cursor-pointer" style={btnStyle}>
            {d.ctaText}
          </button>
        </div>
      );

    case 'cash_on_delivery':
      return (
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black flex items-center gap-2" style={{ color: blk.text }}>
              <ShoppingBag className="w-4 h-4" style={{ color: blk.primaryText }} />
              {d.title}
            </h4>
            <span className="text-xs font-black" style={{ color: blk.primaryText }}>
              {d.price}
            </span>
          </div>
          <p className="text-xs" style={{ color: blk.mutedText }}>
            {d.subtitle}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input type="text" placeholder="Nom complet" className="px-3 py-2 rounded-xl border text-xs bg-transparent" style={{ borderColor: blk.border, color: blk.text }} />
            <input type="tel" placeholder="Téléphone / WhatsApp" className="px-3 py-2 rounded-xl border text-xs bg-transparent" style={{ borderColor: blk.border, color: blk.text }} />
          </div>
          <button type="button" className="w-full py-2.5 rounded-xl text-xs font-black cursor-pointer" style={btnStyle}>
            {d.ctaText}
          </button>
        </div>
      );

    case 'woocommerce_checkout':
      return (
        <div
          className="p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black flex items-center gap-1.5" style={{ color: blk.text }}>
              <CreditCard className="w-4 h-4" style={{ color: blk.primaryText }} />
              {d.title}
            </div>
            <div className="text-xs" style={{ color: blk.bodyText }}>
              {d.productName} — <strong style={{ color: blk.primaryText }}>{d.price}</strong>
            </div>
          </div>
          <span className="px-4 py-2 rounded-xl text-xs font-black" style={btnStyle}>
            {d.ctaText}
          </span>
        </div>
      );

    case 'brevo_optin':
    case 'twilio_sms':
      return (
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center gap-2 text-sm font-black" style={{ color: blk.text }}>
            {block.type === 'brevo_optin' ? (
              <Mail className="w-4 h-4" style={{ color: blk.primaryText }} />
            ) : (
              <MessageSquare className="w-4 h-4" style={{ color: blk.primaryText }} />
            )}
            <span>{d.title}</span>
          </div>
          {d.subtitle && (
            <p className="text-xs" style={{ color: blk.mutedText }}>
              {d.subtitle}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder={d.placeholder || ''}
              className="flex-1 px-3 py-2 rounded-xl border text-xs bg-transparent"
              style={{ borderColor: blk.border, color: blk.text }}
            />
            <button type="button" className="px-4 py-2 rounded-xl text-xs font-black cursor-pointer" style={btnStyle}>
              {d.ctaText}
            </button>
          </div>
        </div>
      );

    case 'heatmap_tracking':
      return (
        <div
          className="px-4 py-3 rounded-xl border border-dashed flex items-center justify-between text-xs"
          style={{ borderColor: blk.border, color: blk.mutedText, backgroundColor: blk.cardBg }}
        >
          <span className="inline-flex items-center gap-2 font-bold" style={{ color: blk.text }}>
            <Activity className="w-4 h-4 text-emerald-500" />
            {d.provider || 'Heatmap & Tracking'} ({d.trackingId})
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">
            Actif (Invisible en prod)
          </span>
        </div>
      );

    // ------------------------------------------------------------------------
    // ÉCOSYSTÈME NANA & E-LEARNING
    // ------------------------------------------------------------------------
    case 'nana_campus_social':
    case 'nana_academie':
    case 'nana_live':
    case 'google_classroom':
      return (
        <div
          className="p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={btnStyle}>
              {block.type === 'nana_campus_social' && <Users className="w-5 h-5" />}
              {block.type === 'nana_academie' && <GraduationCap className="w-5 h-5" />}
              {block.type === 'nana_live' && <Radio className="w-5 h-5" />}
              {block.type === 'google_classroom' && <Award className="w-5 h-5" />}
            </div>
            <div>
              <h4 className="text-sm font-black" style={{ color: blk.text }}>
                {d.title}
              </h4>
              <p className="text-xs" style={{ color: blk.mutedText }}>
                {d.membersCount || d.modulesCount || d.schedule || (d.classCode ? `Code classe : ${d.classCode}` : '')}
              </p>
            </div>
          </div>
          <span className="px-4 py-2 rounded-xl text-xs font-black" style={btnStyle}>
            {d.ctaText}
          </span>
        </div>
      );

    case 'live_stream':
      return (
        <div
          className="p-5 rounded-2xl border space-y-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-black">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" /> LIVE
            </span>
            <span className="text-[11px] font-bold" style={{ color: blk.mutedText }}>
              {d.viewersCount || 120} spectateurs en direct
            </span>
          </div>
          <div className="aspect-video rounded-xl bg-slate-950 border flex items-center justify-center text-xs text-slate-400" style={{ borderColor: blk.border }}>
            <Radio className="w-6 h-6 mr-2 text-rose-500" /> {d.title || 'Lecteur Live Stream'}
          </div>
        </div>
      );

    // ------------------------------------------------------------------------
    // MÉDIAS & EMBEDS
    // ------------------------------------------------------------------------
    case 'interactive_carousel':
    case 'interactive_slideshow':
      return <PixelInteractiveCarousel data={d} blk={blk} resolvedBtn={resolvedBtn} />;

    case 'product_visual_gallery':
      return <PixelProductGallery data={d} blk={blk} />;

    case 'embed_youtube': {
      const vid = extractYouTubeVideoId(d.embedUrl || '');
      return (
        <div className="space-y-2">
          {d.title && (
            <h4 className="text-sm font-black text-center" style={{ color: blk.text }}>
              {d.title}
            </h4>
          )}
          <div className="rounded-2xl overflow-hidden border aspect-video bg-black" style={{ borderColor: blk.border }}>
            {vid ? (
              <StealthYouTubePlayer videoUrl={d.embedUrl} title={d.title || 'YouTube'} />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                Collez une URL YouTube dans l’inspecteur
              </div>
            )}
          </div>
        </div>
      );
    }

    case 'embed_tiktok':
    case 'embed_facebook':
    case 'embed_instagram':
    case 'embed_linkedin':
      return (
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div>
            <div className="text-xs font-black" style={{ color: blk.text }}>
              {d.title}
            </div>
            <div className="text-[11px] truncate max-w-xs" style={{ color: blk.mutedText }}>
              {d.embedUrl || 'URL non définie'}
            </div>
          </div>
          <a
            href={d.embedUrl || '#'}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold"
            style={btnStyle}
          >
            Voir <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      );

    // ------------------------------------------------------------------------
    // PARTAGE SOCIAL
    // ------------------------------------------------------------------------
    case 'social_share_bar':
      return (
        <div className="py-2 text-center space-y-2.5">
          {d.title && (
            <div className="text-xs font-bold" style={{ color: blk.text }}>
              {d.title}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(d.networks || []).map((net: string, i: number) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-[11px] font-bold uppercase"
                style={{ backgroundColor: blk.cardBg, borderColor: blk.border, color: blk.text }}
              >
                <Share2 className="w-3 h-3" style={{ color: blk.primaryText }} />
                {net}
              </span>
            ))}
          </div>
        </div>
      );

    case 'social_button_whatsapp':
    case 'social_button_telegram':
    case 'social_button_tiktok':
    case 'social_button_instagram':
    case 'social_button_facebook':
    case 'social_button_x':
    case 'social_button_youtube':
    case 'social_button_linkedin':
    case 'social_button_pinterest':
    case 'social_button_quora':
      return (
        <div className="text-center py-1">
          <a
            href={d.url || '#'}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black text-white shadow-md hover:opacity-95 transition"
            style={{ backgroundColor: d.accentColor || resolvedBtn.bg }}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{d.label || block.name}</span>
          </a>
        </div>
      );

    case 'custom_tsx_app':
      return <PixelCustomTsxPreview code={d.code || block.code || ''} title={t(d.title) || block.name} blk={blk} />;

    default:
      return null;
  }
}
