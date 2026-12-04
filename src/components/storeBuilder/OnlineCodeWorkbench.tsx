import React, { useEffect, useRef, useState } from 'react';
import {
  compileMonacoToSandboxDoc,
  compileMultiFileProjectWithEsbuild,
  VirtualFilesMap,
} from './esbuildSandboxCompiler';
import { runAgentAutoFixLoop } from './agentBuilderBridge';

export interface AiAgentResponse {
  explanation: string;
  toolCalls?: any[];
  workflowActions?: any[];
  updatedTree?: any;
  customCode?: string;
  auditWarnings?: any[];
}

export async function callAiWorkflowAgent(params: {
  prompt: string;
  provider: 'gemini' | 'openai' | 'anthropic';
  currentTree: any;
  appState: Record<string, any>;
  declaredRoutes?: string[];
  lastRuntimeError?: string | null;
  endpoint?: string;
}): Promise<AiAgentResponse> {
  const res = await fetch(params.endpoint || '/api/ai-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: params.prompt,
      provider: params.provider,
      tree: params.currentTree,
      appStateKeys: Object.keys(params.appState || {}),
      declaredRoutes: params.declaredRoutes || ['/', '/dashboard', '/produit/:id', '/checkout'],
      lastRuntimeError: params.lastRuntimeError || null,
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
  onApplyCodeToBuilder: (code: string, aiResult?: AiAgentResponse) => void;
  onClose?: () => void;
}

export const OnlineCodeWorkbench: React.FC<OnlineCodeWorkbenchProps> = ({
  initialCode,
  currentTree,
  appState,
  declaredRoutes,
  virtualFiles,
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
  const [provider, setProvider] = useState<'gemini' | 'openai' | 'anthropic'>('gemini');
  const [isThinking, setIsThinking] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<{ type: 'error' | 'log'; msg: string }[]>([]);
  const [previewDoc, setPreviewDoc] = useState('');
  const [mobileTab, setMobileTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [chatHistory, setChatHistory] = useState<
    Array<{ id: string; role: 'user' | 'agent'; text: string; isError?: boolean }>
  >([
    {
      id: 'agent-welcome',
      role: 'agent',
      text: 'Bonjour ! Je suis l’**Agent Codeur** d’Appsforger. Décrivez l’application, la page, le workflow ou le composant complet que vous voulez coder : je génère le code, le compile dans le Sandbox et l’applique directement à votre projet.'
    }
  ]);

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const monacoInstanceRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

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

  // D. Envoi à l'Agent IA avec boucle automatique Compiler -> Tester -> Auto-corriger (max 3 passes)
  const handleAskAgent = async (autoFixError?: string) => {
    const finalPrompt = autoFixError
      ? `Corrige cette erreur détectée dans le sandbox : ${autoFixError}`
      : prompt.trim();
    if (!finalPrompt || isThinking) return;

    setChatHistory((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: finalPrompt }
    ]);
    if (!autoFixError) setPrompt('');
    setIsThinking(true);
    setConsoleLogs([]);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      const loopRes = await runAgentAutoFixLoop({
        initialPrompt: finalPrompt,
        provider,
        currentTree,
        appState,
        compileMonacoToSandboxDoc,
        callAiWorkflowAgent: (p) => callAiWorkflowAgent({ ...p, declaredRoutes }),
        onStepUpdate: (stepCode, srcDoc, attempt) => {
          updateEditorCode(stepCode);
          setPreviewDoc(srcDoc);
          setConsoleLogs((prev) => [
            ...prev,
            { type: 'log', msg: `Passe #${attempt} compilée et injectée dans le Sandbox.` },
          ]);
        },
        maxAttempts: 3,
      });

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
      const errMsg = err?.message || 'Erreur inconnue lors de l’appel à l’Agent.';
      setConsoleLogs((prev) => [...prev, { type: 'error', msg: errMsg }]);
      setChatHistory((prev) => [
        ...prev,
        { id: `a-fail-${Date.now()}`, role: 'agent', text: `❌ ${errMsg}`, isError: true }
      ]);
    } finally {
      setIsThinking(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const lastError = [...consoleLogs].reverse().find((l) => l.type === 'error')?.msg;

  return (
    <div className="flex flex-col h-full bg-[#040a18] text-slate-100 border border-blue-900/60 rounded-2xl overflow-hidden text-xs shadow-2xl">
      {/* En-tête unifié Bleu Royal */}
      <div className="px-3 py-2.5 bg-[#071126] border-b border-blue-900/60 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="font-black text-sm text-white tracking-tight">Agent Codeur</span>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as any)}
            className="px-2 py-1 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-100 text-[11px] font-semibold focus:outline-none focus:border-blue-500"
          >
            <option value="gemini">Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Claude</option>
          </select>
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
          💬 Chat Agent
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
          👁️ Aperçu Live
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
                  {m.text}
                </div>
              </div>
            ))}
            {isThinking && (
              <div className="flex items-center gap-2 text-xs text-blue-300 font-bold px-1">
                <span className="inline-block w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                <span>L’Agent code et compile votre demande...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Zone de saisie confortable en bas du Chat */}
          <div className="p-3 border-t border-blue-900/50 bg-[#071126] flex items-end gap-2">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleAskAgent();
                }
              }}
              placeholder="Décrivez ce que l’Agent doit coder (site, app, page, paiement, workflow)..."
              className="flex-1 px-3 py-2 rounded-xl bg-[#040a18] border border-blue-900/60 text-xs text-white focus:outline-none focus:border-blue-500 resize-none"
            />
            <button
              type="button"
              disabled={isThinking || !prompt.trim()}
              onClick={() => handleAskAgent()}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold cursor-pointer shrink-0"
            >
              {isThinking ? '...' : 'Envoyer'}
            </button>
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
                sandbox="allow-scripts"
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
    </div>
  );
};
