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

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const monacoInstanceRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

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
    if (!finalPrompt) return;

    setIsThinking(true);
    setConsoleLogs([]);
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
      if (result?.explanation) {
        setAiExplanation(
          `${result.explanation}${loopRes.attempts > 1 ? ` (auto-corrigé en ${loopRes.attempts} passes)` : ''}`
        );
      }
      if (!loopRes.success && loopRes.lastError) {
        setConsoleLogs((prev) => [...prev, { type: 'error', msg: loopRes.lastError! }]);
      }
      if (result) {
        onApplyCodeToBuilder(result.customCode || code, result);
      }
      if (!autoFixError) setPrompt('');
    } catch (err: any) {
      setConsoleLogs((prev) => [...prev, { type: 'error', msg: err.message }]);
    } finally {
      setIsThinking(false);
    }
  };

  const lastError = [...consoleLogs].reverse().find((l) => l.type === 'error')?.msg;

  return (
    <div className="flex flex-col h-full bg-[#0b0b10] text-zinc-200 border border-white/10 rounded-xl overflow-hidden text-xs">
      {/* Barre Agent IA */}
      <div className="p-2.5 bg-[#12121a] border-b border-white/10 flex flex-wrap items-center gap-2">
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
          className="px-2 py-1.5 rounded-lg bg-[#1a1a24] border border-white/10 text-cyan-300 font-mono"
        >
          <option value="html">HTML</option>
          <option value="typescript">TSX / React</option>
        </select>

        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value as any)}
          className="px-2 py-1.5 rounded-lg bg-[#1a1a24] border border-white/10 text-zinc-200"
        >
          <option value="gemini">Agent Gemini</option>
          <option value="openai">Agent OpenAI</option>
          <option value="anthropic">Agent Claude</option>
        </select>

        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAskAgent()}
          placeholder="Demandez à l'agent de coder un workflow ou un composant..."
          className="w-full sm:w-auto sm:flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#1a1a24] border border-white/10 text-white focus:outline-none focus:border-indigo-500"
        />

        <button
          type="button"
          disabled={isThinking}
          onClick={() => handleAskAgent()}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold disabled:opacity-50 cursor-pointer"
        >
          {isThinking ? 'Génération...' : 'Exécuter Agent'}
        </button>

        <button
          type="button"
          disabled={isCompiling}
          onClick={() => runInSandbox()}
          className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold cursor-pointer"
        >
          {isCompiling ? 'Compilation...' : '▶ Tester'}
        </button>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 font-semibold cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      {aiExplanation && (
        <div className="px-3 py-1.5 bg-indigo-500/10 border-b border-indigo-500/20 text-[11px] text-indigo-200 flex items-center justify-between gap-2">
          <span>🤖 {aiExplanation}</span>
          <button
            type="button"
            onClick={() => setAiExplanation(null)}
            className="text-indigo-300 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Barre d'onglets Multi-Fichiers */}
      <div className="px-2.5 py-1.5 bg-[#0e0e16] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
        {Object.keys(filesMap).map((filePath) => (
          <div
            key={filePath}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border shrink-0 cursor-pointer ${
              activeFile === filePath
                ? 'bg-indigo-600/25 text-indigo-200 border-indigo-500/50'
                : 'bg-[#161622] text-zinc-400 border-white/10 hover:text-zinc-200'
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
                className="text-zinc-500 hover:text-rose-400 cursor-pointer"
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
            className="w-28 px-2 py-0.5 rounded bg-[#161622] border border-white/10 text-[10.5px] font-mono text-zinc-200 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={addNewFile}
            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-zinc-200 text-[10.5px] font-semibold cursor-pointer"
          >
            + Fichier
          </button>
        </div>
      </div>

      {/* Zone Split : Éditeur Monaco (gauche) + Sandbox Preview (droite) */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 min-h-0 overflow-y-auto md:overflow-hidden">
        <div ref={editorHostRef} className="w-full h-full md:border-r border-b md:border-b-0 border-white/10 min-h-[260px]" />

        <div className="flex flex-col h-full min-h-[300px] bg-[#09090d]">
          <iframe
            ref={iframeRef}
            title="Sandbox Live"
            sandbox="allow-scripts"
            srcDoc={previewDoc}
            className="flex-1 w-full bg-white"
          />

          {/* Console erreurs Sandbox + Bouton Auto-Correction */}
          <div className="h-32 border-t border-white/10 bg-[#0e0e14] p-2 overflow-y-auto font-mono text-[11px] space-y-1">
            <div className="flex items-center justify-between text-zinc-400 pb-1 border-b border-white/5">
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
              <div className="text-zinc-500">Aucune erreur détectée. Cliquez sur « ▶ Tester ».</div>
            ) : (
              consoleLogs.map((l, i) => (
                <div key={i} className={l.type === 'error' ? 'text-rose-400' : 'text-zinc-300'}>
                  {l.type === 'error' ? '✖ ' : '› '}
                  {l.msg}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
