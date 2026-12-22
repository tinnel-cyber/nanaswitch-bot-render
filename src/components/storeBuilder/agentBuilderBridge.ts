// Pont complet Agent IA <-> Builder (Tool Calls, updatedTree, custom_tsx_app, boucle Auto-Fix 3 passes, compilation publication)
import type { AppStore } from './appLogicEngine';
import type { AiAgentResponse } from './OnlineCodeWorkbench';

export interface AgentToolCall {
  name: 'set_app_state' | 'add_route' | 'create_baas_collection' | string;
  args: Record<string, any>;
}

export async function executeAgentToolCalls(
  toolCalls: AgentToolCall[] = [],
  {
    appStore,
    addDeclaredRoute,
    baasBaseUrl = '/api/baas',
  }: {
    appStore: AppStore;
    addDeclaredRoute?: (path: string) => void;
    baasBaseUrl?: string;
  }
): Promise<void> {
  for (const call of toolCalls) {
    if (!call || !call.name) continue;
    switch (call.name) {
      case 'set_app_state': {
        if (call.args?.path) {
          appStore.set(call.args.path, call.args.value);
        }
        break;
      }
      case 'add_route': {
        if (call.args?.path && addDeclaredRoute) {
          addDeclaredRoute(String(call.args.path));
        }
        break;
      }
      case 'create_baas_collection': {
        const col = call.args?.collection;
        if (!col) break;
        const seedItems = Array.isArray(call.args?.seedItems) ? call.args.seedItems : [];
        await fetch(`${baasBaseUrl}/collections/${encodeURIComponent(col)}/init`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ seedItems }),
        }).catch(() => {});
        appStore.set(col, seedItems);
        break;
      }
    }
  }
}

export async function onApplyAgentResultToBuilder({
  aiResult,
  activePageId,
  selectedBlockId,
  setStepBlocks,
  appStore,
  addDeclaredRoute,
  baasBaseUrl = '/api/baas',
}: {
  aiResult: (AiAgentResponse & { toolCalls?: AgentToolCall[]; auditWarnings?: any[] }) | undefined;
  activePageId: string;
  selectedBlockId: string | null;
  setStepBlocks: (updater: (prev: Record<string, any[]>) => Record<string, any[]>) => void;
  appStore: AppStore;
  addDeclaredRoute?: (path: string) => void;
  baasBaseUrl?: string;
}): Promise<void> {
  if (!aiResult) return;

  // A. Exécuter les outils atomiques (AppState, Routes, Collections BaaS)
  if (Array.isArray(aiResult.toolCalls) && aiResult.toolCalls.length > 0) {
    await executeAgentToolCalls(aiResult.toolCalls, {
      appStore,
      addDeclaredRoute,
      baasBaseUrl,
    });
  }

  // B. Appliquer updatedTree (si objet Record<pageId, blocks[]>)
  if (aiResult.updatedTree && typeof aiResult.updatedTree === 'object' && !Array.isArray(aiResult.updatedTree)) {
    setStepBlocks((prev) => ({
      ...prev,
      ...aiResult.updatedTree,
    }));
  }

  // C. Injecter workflowActions sur le bloc sélectionné
  if (Array.isArray(aiResult.workflowActions) && aiResult.workflowActions.length > 0 && selectedBlockId) {
    setStepBlocks((prev) => ({
      ...prev,
      [activePageId]: (prev[activePageId] || []).map((b) =>
        b.id === selectedBlockId
          ? { ...b, data: { ...(b.data || {}), onClickWorkflow: aiResult.workflowActions } }
          : b
      ),
    }));
  }

  // D. Insérer ou mettre à jour customCode (React TSX ou HTML) dans un bloc publiable custom_tsx_app
  if (aiResult.customCode && aiResult.customCode.trim()) {
    setStepBlocks((prev) => {
      const pageBlocks = Array.isArray(prev[activePageId]) ? prev[activePageId] : [];
      const targetIdx =
        selectedBlockId
          ? pageBlocks.findIndex((b) => b?.id === selectedBlockId && b?.type === 'custom_tsx_app')
          : -1;
      const existingAiIdx =
        targetIdx >= 0
          ? targetIdx
          : pageBlocks.findIndex(
              (b) => b?.type === 'custom_tsx_app' && typeof b?.id === 'string' && b.id.startsWith('tsx_')
            );

      if (existingAiIdx >= 0) {
        const nextBlocks = [...pageBlocks];
        const prevBlock = nextBlocks[existingAiIdx];
        nextBlocks[existingAiIdx] = {
          ...prevBlock,
          data: {
            ...(prevBlock.data || {}),
            title: prevBlock.data?.title || 'App / Composant IA',
            code: aiResult.customCode,
          },
        };
        return {
          ...prev,
          [activePageId]: nextBlocks,
        };
      }

      const customBlock = {
        id: `tsx_${Date.now().toString(36)}`,
        type: 'custom_tsx_app',
        name: 'Composant React / App IA',
        data: {
          title: 'App / Composant IA',
          code: aiResult.customCode,
        },
      };
      return {
        ...prev,
        [activePageId]: [...pageBlocks, customBlock],
      };
    });
  }
}

export function waitForSandboxRuntimeError(timeoutMs = 1500): Promise<string | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.removeEventListener('message', handler);
      resolve(null);
    }, timeoutMs);

    const handler = (e: MessageEvent) => {
      if (e.data?.source === 'flexstudio-sandbox' && e.data?.level === 'error') {
        clearTimeout(timer);
        window.removeEventListener('message', handler);
        resolve(String(e.data.message));
      }
    };
    window.addEventListener('message', handler);
  });
}

export async function runAgentAutoFixLoop({
  initialPrompt,
  provider,
  currentTree,
  appState,
  compileMonacoToSandboxDoc,
  callAiWorkflowAgent,
  onStepUpdate,
  maxAttempts = 3,
}: {
  initialPrompt: string;
  provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter';
  currentTree: any;
  appState: Record<string, any>;
  compileMonacoToSandboxDoc: (code: string) => Promise<{ ok: boolean; srcDoc: string; error?: string }>;
  callAiWorkflowAgent: (params: {
    prompt: string;
    provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter';
    currentTree: any;
    appState: Record<string, any>;
    lastRuntimeError?: string | null;
  }) => Promise<AiAgentResponse>;
  onStepUpdate?: (code: string, srcDoc: string, attempt: number) => void;
  maxAttempts?: number;
}): Promise<{
  success: boolean;
  attempts: number;
  lastError?: string | null;
  result: AiAgentResponse | null;
  srcDoc?: string;
}> {
  let prompt = initialPrompt;
  let lastError: string | null = null;
  let latestResult: AiAgentResponse | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    latestResult = await callAiWorkflowAgent({
      prompt,
      provider,
      currentTree,
      appState,
      lastRuntimeError: lastError,
    });

    const codeToTest = latestResult.customCode || '';
    if (!codeToTest.trim()) {
      return { success: true, attempts: attempt, result: latestResult };
    }

    const compiled = await compileMonacoToSandboxDoc(codeToTest);
    if (!compiled.ok) {
      lastError = compiled.error || 'Erreur de compilation TSX';
      prompt = `Corrige cette erreur de compilation esbuild : ${lastError}`;
      continue;
    }

    onStepUpdate?.(codeToTest, compiled.srcDoc, attempt);

    const runtimeErr = await waitForSandboxRuntimeError(4000);
    if (!runtimeErr) {
      return { success: true, attempts: attempt, result: latestResult, srcDoc: compiled.srcDoc };
    }

    lastError = runtimeErr;
    prompt = `Corrige cette erreur d'exécution dans le navigateur : ${runtimeErr}`;
  }

  return { success: false, attempts: maxAttempts, lastError, result: latestResult };
}

export async function compileCustomTsxBlocksForPublish(
  blocksByPage: Record<string, any[]>,
  compileFn: (code: string) => Promise<{ ok: boolean; srcDoc: string; error?: string }>
): Promise<{ importMapTag: string; compiledHtmlBlocks: string }> {
  const compiledScripts: string[] = [];
  let needsReactImportMap = false;

  async function walkBlock(block: any) {
    if (!block) return;
    const code = block.data?.code || block.code;
    if (block.type === 'custom_tsx_app' && typeof code === 'string' && code.trim()) {
      needsReactImportMap = true;
      const res = await compileFn(code);
      if (!res.ok) {
        throw new Error(`Bloc "${block.name || block.id}" invalide : ${res.error}`);
      }
      const match = res.srcDoc.match(/<script type="module">([\s\S]*?)<\/script>/);
      if (match?.[1]) {
        const mountId = `mount_${block.id}`;
        const scopedModule = match[1].replace(/(['"])root\1/g, `"${mountId}"`);
        compiledScripts.push(`<script type="module">${scopedModule}</script>`);
      } else {
        const bodyMatch = res.srcDoc.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bodyMatch?.[1]) {
          compiledScripts.push(`<script>(function(){var el=document.getElementById('mount_${block.id}');if(el)el.innerHTML=${JSON.stringify(bodyMatch[1])};})();</script>`);
        }
      }
    }

    const flexItems = Array.isArray(block.data?.flexItems) ? block.data.flexItems : [];
    for (const item of flexItems) {
      if (Array.isArray(item?.children)) {
        for (const child of item.children) await walkBlock(child);
      }
    }
  }

  for (const blocks of Object.values(blocksByPage || {})) {
    if (Array.isArray(blocks)) {
      for (const b of blocks) await walkBlock(b);
    }
  }

  const importMapTag = needsReactImportMap
    ? `<script src="https://cdn.tailwindcss.com"></script>\n<script type="importmap">{"imports":{"react":"https://esm.sh/react@18.3.1","react/jsx-runtime":"https://esm.sh/react@18.3.1/jsx-runtime","react-dom":"https://esm.sh/react-dom@18.3.1","react-dom/client":"https://esm.sh/react-dom@18.3.1/client","lucide-react":"https://esm.sh/lucide-react@0.460.0"}}</script>`
    : '';

  return { importMapTag, compiledHtmlBlocks: compiledScripts.join('\n') };
}

export function buildEnrichedAgentSystemPrompt({
  declaredRoutes = ['/'],
  appStateKeys = [],
}: {
  declaredRoutes?: string[];
  appStateKeys?: string[];
}): string {
  return `
Tu es l'architecte code du constructeur FlexStudio. Réponds UNIQUEMENT en JSON valide sans markdown :
{
  "explanation": "résumé court en français",
  "toolCalls": [
    { "name": "set_app_state", "args": { "path": "cle", "value": {} } },
    { "name": "add_route", "args": { "path": "/nouvelle-route" } },
    { "name": "create_baas_collection", "args": { "collection": "nom", "seedItems": [] } }
  ],
  "workflowActions": [],
  "updatedTree": null,
  "customCode": ""
}

CAPACITÉS NATIVES DU MOTEUR :
- Blocs : flex_container (columns 1..6, direction, gap, repeatOn, visibleIf, isForm, onSubmitWorkflow), custom_tsx_app, hero_studio_showcase_3d, pricing_table, booking_whatsapp_momo.
- Classes CSS SaaS disponibles : .saas-bento-grid, .saas-bento-item, .saas-glass, .saas-spotlight, .saas-mesh-bg, .saas-input, .saas-select, .saas-pricing-switch.
- Routes déclarées : ${JSON.stringify(declaredRoutes)} (supporte /produit/:id via routeParams.id).
- Variables AppState actuelles : ${JSON.stringify(appStateKeys)}.
- Endpoints BaaS prêts à l'emploi :
  * POST /api/baas/auth/login -> remplit auth.token et auth.user
  * POST /api/baas/auth/register -> crée un compte et remplit auth.token
  * GET/POST /api/baas/collections/:collection -> CRUD JSON persistant (header Authorization: Bearer {{auth.token}})

RÈGLES STRICTES :
1. N'expose jamais de clé secrète dans AppState ou les headers.
2. Toute variable utilisée dans bindPath ou repeatOn doit être initialisée via toolCalls (set_app_state).
3. Si tu écris du React TSX dans customCode, monte le composant sur document.getElementById('root').
`.trim();
}
