import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Send,
  Square,
  ChevronUp,
  Image as ImageIcon,
  FileCode2,
  X,
  Bot,
  Zap,
  RefreshCw,
  Check,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react';
import {
  compileMonacoToSandboxDoc,
  compileMultiFileProjectWithEsbuild,
  VirtualFilesMap,
} from './esbuildSandboxCompiler';
import { runAgentAutoFixLoop } from './agentBuilderBridge';
import {
  getMarketingQuota,
  consumeMarketingQuota,
  MarketingQuotaInfo
} from '../../services/marketingAiService';

export interface AgentAttachment {
  id: string;
  name: string;
  kind: 'image' | 'skill';
  mimeType?: string;
  dataUrl?: string;
  textContent?: string;
}

export interface AiAgentResponse {
  explanation: string;
  toolCalls?: any[];
  workflowActions?: any[];
  updatedTree?: any;
  customCode?: string;
  auditWarnings?: any[];
}

export type AgentProvider = 'gemini' | 'openai' | 'anthropic' | 'openrouter';

const OPENROUTER_KEY_STORAGE = 'nanasore_openrouter_api_key';
const OPENROUTER_MODEL_STORAGE = 'nanasore_openrouter_model';

export async function callAiWorkflowAgent(params: {
  prompt: string;
  provider: AgentProvider;
  openrouterApiKey?: string;
  openrouterModel?: string;
  currentCode?: string;
  chatHistory?: Array<{ role: 'user' | 'agent'; text: string }>;
  currentTree: any;
  appState: Record<string, any>;
  declaredRoutes?: string[];
  lastRuntimeError?: string | null;
  attachments?: AgentAttachment[];
  signal?: AbortSignal;
  endpoint?: string;
}): Promise<AiAgentResponse> {
  const res = await fetch(params.endpoint || '/api/ai-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      prompt: params.prompt,
      provider: params.provider,
      ...(params.provider === 'openrouter'
        ? {
            openrouterApiKey: params.openrouterApiKey || undefined,
            openrouterModel: params.openrouterModel || undefined,
          }
        : {}),
      ...(params.currentCode ? { currentCode: params.currentCode } : {}),
      ...(params.chatHistory?.length ? { chatHistory: params.chatHistory } : {}),
      tree: params.currentTree,
      appStateKeys: Object.keys(params.appState || {}),
      declaredRoutes: params.declaredRoutes || ['/', '/dashboard', '/produit/:id', '/checkout'],
      lastRuntimeError: params.lastRuntimeError || null,
      attachments: params.attachments || [],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Erreur Agent IA (${res.status})`);
  }
  return res.json();
}

export interface OnlineCodeWorkbenchProps {
  initialCode: string;
  currentTree: any;
  appState: Record<string, any>;
  declaredRoutes?: string[];
  virtualFiles?: VirtualFilesMap;
  userId?: string;
  subscription?: any;
  onOpenBillingModal?: () => void;
  onApplyCodeToBuilder: (code: string, aiResult?: AiAgentResponse) => void;
  onClose?: () => void;
}

const AGENT_MODELS: Array<{ id: AgentProvider; label: string; desc: string }> = [
  { id: 'gemini', label: 'Agent Gemini', desc: 'Rapide & vision multi-modale' },
  { id: 'openai', label: 'Agent OpenAI', desc: 'GPT-4o-mini architecture & code' },
  { id: 'anthropic', label: 'Agent Claude', desc: 'Raisonnement long & TSX complexe' },
  { id: 'openrouter', label: 'Agent OpenRouter', desc: 'Ta clé API · free router / @preset' },
];

export const OnlineCodeWorkbench: React.FC<OnlineCodeWorkbenchProps> = ({
  initialCode,
  currentTree,
  appState,
  declaredRoutes,
  virtualFiles,
  userId,
  subscription = null,
  onOpenBillingModal,
  onApplyCodeToBuilder,
  onClose,
}) => {
  const [filesMap, setFilesMap] = useState<VirtualFilesMap>(() => ({
    'index.html': initialCode,
    ...(virtualFiles || {}),
  }));
  const [activeFile, setActiveFile] = useState<string>('index.html');
  const activeFileRef = useRef<string>('index.html');
  const [newFileName, setNewFileName] = useState('');
  const [code, setCode] = useState(initialCode);
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState<AgentProvider>('gemini');
  const [openrouterApiKey, setOpenrouterApiKey] = useState<string>(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(OPENROUTER_KEY_STORAGE) || '' : '';
    } catch {
      return '';
    }
  });
  const [openrouterModel, setOpenrouterModel] = useState<string>(() => {
    try {
      return typeof window !== 'undefined'
        ? window.localStorage.getItem(OPENROUTER_MODEL_STORAGE) || 'openrouter/free'
        : 'openrouter/free';
    } catch {
      return 'openrouter/free';
    }
  });
  const [showOpenrouterKey, setShowOpenrouterKey] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<{ type: 'error' | 'log'; msg: string }[]>([]);
  const [previewDoc, setPreviewDoc] = useState('');
  const [mobileTab, setMobileTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [attachments, setAttachments] = useState<AgentAttachment[]>([]);
  const [isAgentMenuOpen, setIsAgentMenuOpen] = useState(false);
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState(false);
  const [quota, setQuota] = useState<MarketingQuotaInfo>({
    used: 0,
    limit: 5,
    remaining: 5,
    isUnlimited: false,
  });
  const [chatHistory, setChatHistory] = useState<
    Array<{ id: string; role: 'user' | 'agent'; text: string; attachments?: AgentAttachment[]; isError?: boolean }>
  >([
    {
      id: 'agent-welcome',
      role: 'agent',
      text: 'Bonjour ! Je suis l’**Agent Codeur** d’Appsforger. Décrivez l’application, la page, le workflow ou le composant complet que vous voulez coder, ou joignez une image / un skill avec **+**.'
    }
  ]);

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const monacoInstanceRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      if (openrouterApiKey) {
        window.localStorage.setItem(OPENROUTER_KEY_STORAGE, openrouterApiKey);
      } else {
        window.localStorage.removeItem(OPENROUTER_KEY_STORAGE);
      }
    } catch {}
  }, [openrouterApiKey]);

  useEffect(() => {
    try {
      const val = openrouterModel.trim() || 'openrouter/free';
      window.localStorage.setItem(OPENROUTER_MODEL_STORAGE, val);
    } catch {}
  }, [openrouterModel]);

  useEffect(() => {
    getMarketingQuota(userId, subscription)
      .then(setQuota)
      .catch(() => {});
  }, [userId, subscription]);

  const detectMonacoLang = (fileName: string): 'html' | 'typescript' | 'css' => {
    if (fileName.endsWith('.css')) return 'css';
    if (/\.(tsx?|jsx?)$/i.test(fileName)) return 'typescript';
    return 'html';
  };

  // Synchronise le code si initialCode change
  useEffect(() => {
    setFilesMap((prev) => ({ ...prev, 'index.html': initialCode }));
    if (activeFileRef.current === 'index.html') {
      setCode(initialCode);
      if (monacoInstanceRef.current && monacoInstanceRef.current.getValue() !== initialCode) {
        monacoInstanceRef.current.setValue(initialCode);
      }
    }
  }, [initialCode]);

  // A. Chargement léger de Monaco Editor (cœur de VS Code) via CDN avec gestion de remontage
  useEffect(() => {
    let disposed = false;
    const w = window as any;

    const mountMonaco = () => {
      if (disposed || !editorHostRef.current || !w.monaco || monacoInstanceRef.current) return;
      monacoInstanceRef.current = w.monaco.editor.create(editorHostRef.current, {
        value: code,
        language: detectMonacoLang(activeFileRef.current),
        theme: 'vs-dark',
        automaticLayout: true,
        minimap: { enabled: false },
        fontSize: 12,
        tabSize: 2,
      });
      monacoInstanceRef.current.onDidChangeModelContent(() => {
        const val = monacoInstanceRef.current.getValue();
        setCode(val);
        setFilesMap((prev) => ({ ...prev, [activeFileRef.current]: val }));
      });
    };

    const bootRequire = () => {
      if (!w.require) return;
      w.require.config({
        paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs' },
      });
      w.require(['vs/editor/editor.main'], mountMonaco);
    };

    if (w.monaco) {
      mountMonaco();
    } else if (w.require) {
      bootRequire();
    } else {
      const existing = document.getElementById('monaco-loader-script') as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener('load', bootRequire, { once: true });
      } else {
        const script = document.createElement('script');
        script.id = 'monaco-loader-script';
        script.src = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs/loader.js';
        script.addEventListener('load', bootRequire, { once: true });
        document.body.appendChild(script);
      }
    }

    return () => {
      disposed = true;
      monacoInstanceRef.current?.dispose();
      monacoInstanceRef.current = null;
    };
  }, []);

  const updateEditorCode = (nextCode: string) => {
    setCode(nextCode);
    if (monacoInstanceRef.current && monacoInstanceRef.current.getValue() !== nextCode) {
      monacoInstanceRef.current.setValue(nextCode);
    }
  };

  // B. Écoute sécurisée des erreurs & logs venant uniquement de notre iframe Sandbox
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (!e.data || e.data.source !== 'flexstudio-sandbox') return;
      setConsoleLogs((prev) => [
        ...prev.slice(-24),
        { type: e.data.level === 'error' ? 'error' : 'log', msg: String(e.data.message) },
      ]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // C. Compile (HTML ou TypeScript/JSX/React multi-fichiers via esbuild-wasm) et exécute dans l'iframe isolée
  const [isCompiling, setIsCompiling] = useState(false);
  const [editorLang, setEditorLang] = useState<'html' | 'typescript'>('html');

  const switchFile = (nextFile: string) => {
    activeFileRef.current = nextFile;
    setActiveFile(nextFile);
    const nextCode = filesMap[nextFile] ?? '';
    setCode(nextCode);
    const lang = detectMonacoLang(nextFile);
    setEditorLang(lang === 'typescript' ? 'typescript' : 'html');
    const w = window as any;
    if (monacoInstanceRef.current) {
      if (monacoInstanceRef.current.getValue() !== nextCode) {
        monacoInstanceRef.current.setValue(nextCode);
      }
      if (w.monaco) {
        const model = monacoInstanceRef.current.getModel();
        if (model) w.monaco.editor.setModelLanguage(model, lang);
      }
    }
  };

  const addNewFile = () => {
    const clean = newFileName.trim().replace(/^\/+/, '');
    if (!clean || clean in filesMap) return;
    const starter = clean.endsWith('.css')
      ? '/* Styles personnalisés */\n'
      : clean.endsWith('.html')
      ? '<div>Nouveau fragment</div>\n'
      : `import React from 'react';\n\nexport default function Component() {\n  return <div className="p-4">Nouveau composant ${clean}</div>;\n}\n`;
    setFilesMap((prev) => ({ ...prev, [clean]: starter }));
    setNewFileName('');
    setTimeout(() => switchFile(clean), 0);
  };

  const removeFile = (filePath: string) => {
    const keys = Object.keys(filesMap);
    if (keys.length <= 1) return;
    const nextMap = { ...filesMap };
    delete nextMap[filePath];
    setFilesMap(nextMap);
    if (activeFile === filePath) {
      const fallback = Object.keys(nextMap)[0];
      if (fallback) switchFile(fallback);
    }
  };

  const compileSource = async (sourceCode: string) => {
    const currentFiles = { ...filesMap, [activeFileRef.current]: sourceCode };
    const tsxEntry =
      activeFileRef.current.endsWith('.tsx') || activeFileRef.current.endsWith('.ts')
        ? activeFileRef.current
        : 'src/App.tsx' in currentFiles
        ? 'src/App.tsx'
        : null;
    if (tsxEntry && (Object.keys(currentFiles).length > 1 || editorLang === 'typescript')) {
      return compileMultiFileProjectWithEsbuild(currentFiles, tsxEntry);
    }
    return compileMonacoToSandboxDoc(sourceCode);
  };

  const runInSandbox = async (sourceCode = code) => {
    setConsoleLogs([]);
    setIsCompiling(true);
    try {
      const { ok, srcDoc, error } = await compileSource(sourceCode);
      if (!ok) {
        setConsoleLogs([{ type: 'error', msg: error || 'Erreur de compilation esbuild' }]);
        return;
      }
      setPreviewDoc(srcDoc);
    } finally {
      setIsCompiling(false);
    }
  };

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const loaded: AgentAttachment[] = [];
    for (const file of Array.from(fileList).slice(0, 4)) {
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          loaded.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'image',
            mimeType: file.type,
            dataUrl
          });
        }
      } else {
        const textContent = await file.text().catch(() => '');
        loaded.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          kind: 'skill',
          mimeType: file.type || 'text/plain',
          textContent: textContent.slice(0, 12000)
        });
      }
    }
    setAttachments((prev) => [...prev, ...loaded].slice(0, 5));
    e.target.value = '';
  };

  const handleCancelAgent = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsThinking(false);
    setChatHistory((prev) => [
      ...prev,
      { id: `a-stop-${Date.now()}`, role: 'agent', text: '⏹️ Génération annulée par l’utilisateur.' }
    ]);
  };

  // D. Envoi à l'Agent IA avec boucle automatique Compiler -> Tester -> Auto-corriger (max 3 passes)
  const handleAskAgent = async (autoFixError?: string) => {
    const finalPrompt = autoFixError
      ? `Corrige cette erreur détectée dans le sandbox : ${autoFixError}`
      : prompt.trim();
    if ((!finalPrompt && attachments.length === 0) || isThinking) return;

    const usingOpenRouterByok = provider === 'openrouter' && Boolean(openrouterApiKey.trim());
    let latestQuota = quota;
    if (!usingOpenRouterByok) {
      latestQuota = await getMarketingQuota(userId, subscription).catch(() => quota);
      setQuota(latestQuota);
      if (!latestQuota.isUnlimited && latestQuota.remaining <= 0) {
        setIsQuotaModalOpen(true);
        return;
      }
    }

    const activeAttachments = [...attachments];
    const effectivePrompt =
      finalPrompt ||
      `Analyse les éléments joints (${activeAttachments.map((a) => a.name).join(', ')}) et génère le code correspondant.`;

    setChatHistory((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text: finalPrompt || 'Pièce(s) jointe(s) envoyée(s)',
        attachments: activeAttachments
      }
    ]);
    if (!autoFixError) {
      setPrompt('');
      setAttachments([]);
      if (textareaRef.current) textareaRef.current.style.height = '48px';
    }
    setIsThinking(true);
    setIsAgentMenuOpen(false);
    setConsoleLogs([]);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const loopRes = await runAgentAutoFixLoop({
        initialPrompt: effectivePrompt,
        provider,
        currentTree,
        appState,
        compileMonacoToSandboxDoc,
        callAiWorkflowAgent: (p) =>
          callAiWorkflowAgent({
            ...p,
            openrouterApiKey: provider === 'openrouter' ? openrouterApiKey.trim() : undefined,
            openrouterModel: provider === 'openrouter' ? (openrouterModel.trim() || 'openrouter/free') : undefined,
            currentCode: code ? code.slice(0, 12000) : undefined,
            chatHistory: chatHistory
              .slice(-6)
              .map((m) => ({ role: m.role, text: String(m.text || '').slice(0, 800) })),
            declaredRoutes,
            attachments: activeAttachments,
            signal: controller.signal
          }),
        onStepUpdate: (stepCode, srcDoc, attempt) => {
          if (controller.signal.aborted) return;
          updateEditorCode(stepCode);
          setPreviewDoc(srcDoc);
          setConsoleLogs((prev) => [
            ...prev,
            { type: 'log', msg: `Passe #${attempt} compilée et injectée dans le Sandbox.` },
          ]);
        },
        maxAttempts: 3,
      });

      if (controller.signal.aborted) return;

      if (!usingOpenRouterByok) {
        const updatedQuota = await consumeMarketingQuota(userId, subscription).catch(() => latestQuota);
        setQuota(updatedQuota);
      }

      const result = loopRes.result;
      const summaryText = result?.explanation
        ? `${result.explanation}${loopRes.attempts > 1 ? ` (auto-corrigé en ${loopRes.attempts} passes)` : ''}`
        : 'Code généré et compilé dans le Sandbox.';
      setAiExplanation(summaryText);

      if (!loopRes.success && loopRes.lastError) {
        setConsoleLogs((prev) => [...prev, { type: 'error', msg: loopRes.lastError! }]);
        setChatHistory((prev) => [
          ...prev,
          { id: `a-err-${Date.now()}`, role: 'agent', text: `⚠️ ${summaryText}\nErreur Sandbox : ${loopRes.lastError}`, isError: true }
        ]);
      } else {
        setChatHistory((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'agent', text: `✅ ${summaryText}\n\nVous pouvez consulter le rendu dans l’onglet Aperçu Live.` }
        ]);
      }

      if (result) {
        onApplyCodeToBuilder(result.customCode || code, result);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      const errMsg = err?.message || 'Erreur inconnue lors de l’appel à l’Agent.';
      setConsoleLogs((prev) => [...prev, { type: 'error', msg: errMsg }]);
      setChatHistory((prev) => [
        ...prev,
        { id: `a-fail-${Date.now()}`, role: 'agent', text: `❌ ${errMsg}`, isError: true }
      ]);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsThinking(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const quotaRatio = quota.isUnlimited ? 1 : quota.limit > 0 ? quota.remaining / quota.limit : 0;
  const quotaDotColor =
    quota.isUnlimited || quotaRatio > 0.5
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
      : quota.remaining > 0
      ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
      : 'bg-rose-500 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.9)]';

  const currentAgentObj = AGENT_MODELS.find((a) => a.id === provider) || AGENT_MODELS[0];
  const lastError = [...consoleLogs].reverse().find((l) => l.type === 'error')?.msg;

  return (
    <div className="relative flex flex-col h-full bg-[#040a18] text-slate-100 border border-blue-900/60 rounded-2xl overflow-hidden text-xs shadow-2xl">
      {/* En-tête unifié Bleu Royal (épuré sans sélecteur d'agent en haut) */}
      <div className="px-3 py-2.5 bg-[#071126] border-b border-blue-900/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow">
            <Bot className="w-4 h-4" />
          </div>
          <span className="font-black text-sm text-white tracking-tight">Agent Codeur</span>
          <select
            value={editorLang}
            onChange={(e) => {
              const lang = e.target.value as 'html' | 'typescript';
              setEditorLang(lang);
              const w = window as any;
              if (w.monaco && monacoInstanceRef.current) {
                const model = monacoInstanceRef.current.getModel();
                if (model) w.monaco.editor.setModelLanguage(model, lang);
              }
            }}
            className="hidden sm:inline-block px-2 py-1 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-300 font-mono text-[11px]"
          >
            <option value="html">HTML</option>
            <option value="typescript">TSX / React</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isCompiling}
            onClick={() => {
              void runInSandbox();
              setMobileTab('preview');
            }}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold cursor-pointer"
          >
            {isCompiling ? 'Compilation...' : '▶ Tester'}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-lg bg-[#0d1b38] hover:bg-blue-900/60 border border-blue-800/50 text-blue-200 font-bold cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Onglets Mobile / Tablette : vrai Chat plein écran vs Aperçu vs Code */}
      <div className="lg:hidden grid grid-cols-3 bg-[#071126]/80 border-b border-blue-900/50 p-1 gap-1">
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={`py-2 rounded-lg text-[11px] font-bold transition ${
            mobileTab === 'chat'
              ? 'bg-blue-600 text-white shadow'
              : 'text-blue-200/70 hover:text-white'
          }`}
        >
          Chat Agent
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`py-2 rounded-lg text-[11px] font-bold transition ${
            mobileTab === 'preview'
              ? 'bg-blue-600 text-white shadow'
              : 'text-blue-200/70 hover:text-white'
          }`}
        >
          Aperçu Live
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('code')}
          className={`py-2 rounded-lg text-[11px] font-bold transition ${
            mobileTab === 'code'
              ? 'bg-blue-600 text-white shadow'
              : 'text-blue-200/70 hover:text-white'
          }`}
        >
          &lt;/&gt; Code
        </button>
      </div>

      {/* Corps principal : Chat à gauche (plein écran sur mobile quand onglet Chat), Aperçu/Code à droite */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 overflow-hidden">
        {/* PANNEAU 1 : VRAI CHAT AGENT */}
        <div
          className={`${
            mobileTab === 'chat' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-4 flex-col min-h-0 flex-1 border-r border-blue-900/50 bg-[#040a18]`}
        >
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {chatHistory.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white font-semibold rounded-br-sm'
                      : m.isError
                      ? 'bg-rose-950/70 border border-rose-500/40 text-rose-200 rounded-bl-sm'
                      : 'bg-[#071126] border border-blue-900/60 text-slate-200 rounded-bl-sm'
                  }`}
                >
                  {m.attachments && m.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {m.attachments.map((att) =>
                        att.kind === 'image' && att.dataUrl ? (
                          <img
                            key={att.id}
                            src={att.dataUrl}
                            alt={att.name}
                            className="w-16 h-16 object-cover rounded-lg border border-white/20"
                          />
                        ) : (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/25 text-[10px] font-mono"
                          >
                            <FileCode2 className="w-3 h-3" /> {att.name}
                          </span>
                        )
                      )}
                    </div>
                  )}
                  {m.text}
                </div>
              </div>
            ))}
            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-blue-300 font-bold px-1">
                <span className="inline-block w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                <span>{currentAgentObj.label} code et compile votre demande...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Zone de saisie professionnelle + barre Agent / + / Voyant Quota / Envoyer-Arrêter */}
          <div className="p-3 border-t border-blue-900/50 bg-[#071126] space-y-2.5">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0d1b38] border border-blue-700/50 text-[11px] text-blue-100"
                  >
                    {att.kind === 'image' ? (
                      <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                    ) : (
                      <FileCode2 className="w-3.5 h-3.5 text-blue-400" />
                    )}
                    <span className="max-w-[140px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Champ de saisie moyen auto-extensible */}
            <textarea
              ref={textareaRef}
              rows={2}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                const el = e.target;
                el.style.height = 'auto';
                el.style.height = `${Math.min(Math.max(el.scrollHeight, 48), 160)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!isThinking) void handleAskAgent();
                }
              }}
              placeholder="Décrivez ce que l’Agent doit coder (site, app, page, paiement, workflow)..."
              className="w-full min-h-[48px] max-h-[160px] px-3.5 py-2.5 rounded-xl bg-[#040a18] border border-blue-800/70 text-xs sm:text-[13px] text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 resize-none leading-relaxed transition-[height]"
            />

            {/* Barre juste en bas du champ : Agent (gauche) + Bouton + + Voyant Quota + Envoyer/Arrêter alternés (droite) */}
            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {/* Sélecteur d'agent (ouvre popover au clic) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsAgentMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-700/50 text-[11px] font-bold text-blue-100 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-blue-400" />
                    <span>{currentAgentObj.label}</span>
                    {provider === 'openrouter' && (
                      <span
                        title={openrouterApiKey.trim() ? 'Clé OpenRouter configurée' : 'Clé OpenRouter manquante'}
                        className={`w-2 h-2 rounded-full ${
                          openrouterApiKey.trim() ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                    )}
                    <ChevronUp className={`w-3 h-3 transition-transform ${isAgentMenuOpen ? '' : 'rotate-180'}`} />
                  </button>

                  {isAgentMenuOpen && (
                    <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl bg-[#071126] border border-blue-700/60 shadow-2xl p-1.5 z-30 space-y-1">
                      {AGENT_MODELS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setProvider(m.id);
                            if (m.id !== 'openrouter') {
                              setIsAgentMenuOpen(false);
                            }
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition cursor-pointer ${
                            provider === m.id
                              ? 'bg-blue-600 text-white'
                              : 'hover:bg-[#0d1b38] text-slate-200'
                          }`}
                        >
                          <div>
                            <div className="text-[11px] font-bold">{m.label}</div>
                            <div className="text-[10px] opacity-75">{m.desc}</div>
                          </div>
                          {provider === m.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      ))}

                      {provider === 'openrouter' && (
                        <div className="mt-1.5 pt-2 border-t border-blue-800/60 px-1.5 pb-1 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-200">
                              <KeyRound className="w-3 h-3 text-blue-400" />
                              Clé API OpenRouter (BYOK)
                            </span>
                            {openrouterApiKey && (
                              <button
                                type="button"
                                onClick={() => setOpenrouterApiKey('')}
                                className="text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                              >
                                Effacer
                              </button>
                            )}
                          </div>
                          <div className="relative flex items-center">
                            <input
                              type={showOpenrouterKey ? 'text' : 'password'}
                              value={openrouterApiKey}
                              onChange={(e) => setOpenrouterApiKey(e.target.value)}
                              placeholder="sk-or-v1-..."
                              autoComplete="off"
                              className="w-full pr-8 pl-2.5 py-1.5 rounded-lg bg-[#040a18] border border-blue-700/60 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                            />
                            <button
                              type="button"
                              onClick={() => setShowOpenrouterKey((s) => !s)}
                              title={showOpenrouterKey ? 'Masquer la clé' : 'Afficher la clé'}
                              className="absolute right-2 text-slate-400 hover:text-white cursor-pointer"
                            >
                              {showOpenrouterKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>

                          <div className="space-y-1">
                            <div className="text-[10px] font-bold text-blue-200">Modèle / Preset OpenRouter</div>
                            <input
                              type="text"
                              value={openrouterModel}
                              onChange={(e) => setOpenrouterModel(e.target.value)}
                              placeholder="openrouter/free ou @preset/slug"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#040a18] border border-blue-700/60 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-400"
                            />
                            <div className="flex items-center gap-1 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setOpenrouterModel('openrouter/free')}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer border ${
                                  openrouterModel === 'openrouter/free'
                                    ? 'bg-blue-600 border-blue-400 text-white'
                                    : 'bg-[#0d1b38] border-blue-800 text-blue-200 hover:bg-[#13264d]'
                                }`}
                              >
                                openrouter/free
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenrouterModel((prev) =>
                                    prev.startsWith('@preset/') ? prev : '@preset/mon-preset'
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer border ${
                                  openrouterModel.startsWith('@preset/')
                                    ? 'bg-blue-600 border-blue-400 text-white'
                                    : 'bg-[#0d1b38] border-blue-800 text-blue-200 hover:bg-[#13264d]'
                                }`}
                              >
                                @preset/...
                              </button>
                              <button
                                type="button"
                                onClick={() => setOpenrouterModel('openrouter/auto')}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer border ${
                                  openrouterModel === 'openrouter/auto'
                                    ? 'bg-blue-600 border-blue-400 text-white'
                                    : 'bg-[#0d1b38] border-blue-800 text-blue-200 hover:bg-[#13264d]'
                                }`}
                              >
                                openrouter/auto
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[9px] text-slate-400 leading-tight">
                              Clé stockée localement dans ce navigateur.
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsAgentMenuOpen(false)}
                              className="shrink-0 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold cursor-pointer"
                            >
                              OK
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Bouton + pour charger un skill ou une image */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.md,.txt,.json,.tsx,.ts,.jsx,.js,.html,.css"
                  onChange={handleSelectFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  title="Joindre une image ou un skill / fichier"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-8 h-8 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-700/50 text-blue-200 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>

                {/* Voyant lumineux de quotas (cliquable pour recharge & renouvellement) */}
                <button
                  type="button"
                  onClick={() => setIsQuotaModalOpen(true)}
                  title="État des quotas IA — Cliquer pour voir consommation et recharge"
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-800/50 text-[10px] font-bold text-slate-200 cursor-pointer"
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${quotaDotColor}`} />
                  <span className="hidden sm:inline">
                    {quota.isUnlimited ? 'Illimité' : `${quota.remaining}/${quota.limit}`}
                  </span>
                </button>
              </div>

              {/* Bouton Envoyer & Bouton Arrêter (rouge) exactement au même endroit, alternés */}
              <div>
                {isThinking ? (
                  <button
                    type="button"
                    onClick={handleCancelAgent}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer shadow-lg shadow-rose-900/40"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Arrêter</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!prompt.trim() && attachments.length === 0}
                    onClick={() => handleAskAgent()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold cursor-pointer shadow-lg shadow-blue-900/40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Envoyer</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* PANNEAU 2 & 3 : APERÇU LIVE + ÉDITEUR DE CODE */}
        <div
          className={`${
            mobileTab !== 'chat' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-8 flex-col min-h-0 flex-1 overflow-hidden`}
        >
          {/* Barre d'onglets Multi-Fichiers (visible en mode Code sur mobile, toujours sur desktop) */}
          <div
            className={`${
              mobileTab === 'code' ? 'flex' : 'hidden'
            } lg:flex px-2.5 py-1.5 bg-[#071126] border-b border-blue-900/50 items-center gap-1.5 overflow-x-auto shrink-0`}
          >
            {Object.keys(filesMap).map((filePath) => (
              <div
                key={filePath}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border shrink-0 cursor-pointer ${
                  activeFile === filePath
                    ? 'bg-blue-600/30 text-blue-100 border-blue-500/60'
                    : 'bg-[#0d1b38] text-slate-300 border-blue-900/50 hover:text-white'
                }`}
                onClick={() => switchFile(filePath)}
              >
                <span>{filePath}</span>
                {Object.keys(filesMap).length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFile(filePath);
                    }}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <div className="inline-flex items-center gap-1 shrink-0 ml-1">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addNewFile()}
                placeholder="src/Card.tsx"
                className="w-28 px-2 py-0.5 rounded bg-[#040a18] border border-blue-900/60 text-[10.5px] font-mono text-slate-200 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={addNewFile}
                className="px-2 py-0.5 rounded bg-blue-600/30 hover:bg-blue-600/50 text-blue-100 text-[10.5px] font-semibold cursor-pointer"
              >
                + Fichier
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-2 overflow-hidden">
            {/* Éditeur Monaco (caché sur mobile sauf onglet Code) */}
            <div
              ref={editorHostRef}
              className={`${
                mobileTab === 'code' ? 'block flex-1' : 'hidden'
              } lg:block w-full h-full lg:border-r border-blue-900/50 min-h-[240px]`}
            />

            {/* Sandbox Preview + Console (caché sur mobile sauf onglet Aperçu) */}
            <div
              className={`${
                mobileTab === 'preview' ? 'flex flex-1' : 'hidden'
              } lg:flex flex-col h-full min-h-[280px] bg-[#040a18]`}
            >
              <iframe
                ref={iframeRef}
                title="Sandbox Live"
                sandbox="allow-scripts allow-forms"
                srcDoc={previewDoc || code}
                className="flex-1 w-full bg-white"
              />

              <div className="h-28 border-t border-blue-900/50 bg-[#071126] p-2 overflow-y-auto font-mono text-[11px] space-y-1">
                <div className="flex items-center justify-between text-blue-200/70 pb-1 border-b border-blue-900/40">
                  <span>Console Sandbox ({consoleLogs.length})</span>
                  {lastError && (
                    <button
                      type="button"
                      disabled={isThinking}
                      onClick={() => handleAskAgent(lastError)}
                      className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[10px] cursor-pointer"
                    >
                      Auto-corriger avec l&apos;Agent
                    </button>
                  )}
                </div>
                {consoleLogs.length === 0 ? (
                  <div className="text-slate-400">Aucune erreur détectée. Cliquez sur « ▶ Tester ».</div>
                ) : (
                  consoleLogs.map((l, i) => (
                    <div key={i} className={l.type === 'error' ? 'text-rose-400' : 'text-slate-200'}>
                      {l.type === 'error' ? '✖ ' : '› '}
                      {l.msg}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODALE QUOTAS, CONSOMMATION, RENOUVELLEMENT & RECHARGE */}
      {isQuotaModalOpen && (
        <div
          className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsQuotaModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#071126] border border-blue-700/60 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${quotaDotColor}`} />
                <h4 className="font-black text-sm text-white">Quotas &amp; Consommation IA</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsQuotaModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#0d1b38] hover:bg-blue-900/60 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#040a18] border border-blue-900/60 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Crédits disponibles</span>
                <span className="font-black text-white">
                  {quota.isUnlimited ? 'Illimité (Plan Pro)' : `${quota.remaining} / ${quota.limit}`}
                </span>
              </div>
              {!quota.isUnlimited && (
                <>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        quotaRatio > 0.5 ? 'bg-emerald-400' : quota.remaining > 0 ? 'bg-amber-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, Math.round(quotaRatio * 100)))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Consommé : {quota.used}</span>
                    <span>Renouvellement : mensuel</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  getMarketingQuota(userId, subscription).then(setQuota).catch(() => {});
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-700/50 text-blue-100 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Actualiser
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsQuotaModalOpen(false);
                  if (onOpenBillingModal) {
                    onOpenBillingModal();
                  } else {
                    window.location.href = '/dashboard?tab=billing';
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-blue-900/40"
              >
                <Zap className="w-3.5 h-3.5" />
                Recharger / Pro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
