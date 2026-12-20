// Compilateur esbuild-wasm (MIT) côté navigateur pour HTML + TypeScript / JSX / React dans l'Iframe Sandbox

let esbuildInitPromise: Promise<any> | null = null;

export async function getEsbuild(): Promise<any> {
  if (!esbuildInitPromise) {
    esbuildInitPromise = (async () => {
      try {
        const esbuild = await import(
          /* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/esbuild-wasm@0.28.2/esm/browser.min.js'
        );
        await esbuild.initialize({
          wasmURL: 'https://cdn.jsdelivr.net/npm/esbuild-wasm@0.28.2/esbuild.wasm',
          worker: true,
        });
        return esbuild;
      } catch (err) {
        esbuildInitPromise = null;
        throw err;
      }
    })();
  }
  return esbuildInitPromise;
}

function ensureReactAutoMount(jsCode: string): string {
  if (/createRoot\s*\(|ReactDOM\.render\s*\(/.test(jsCode)) return jsCode;
  if (!/\bexport\s+default\b/.test(jsCode)) return jsCode;

  let transformed = jsCode;
  let componentRef = '';

  const namedFn = transformed.match(/^\s*export\s+default\s+function\s+([A-Za-z_$][\w$]*)\s*\(/m);
  const namedClass = transformed.match(/^\s*export\s+default\s+class\s+([A-Za-z_$][\w$]*)\b/m);
  if (namedFn?.[1]) {
    transformed = transformed.replace(/^\s*export\s+default\s+function\s+/m, 'function ');
    componentRef = namedFn[1];
  } else if (namedClass?.[1]) {
    transformed = transformed.replace(/^\s*export\s+default\s+class\s+/m, 'class ');
    componentRef = namedClass[1];
  } else {
    transformed = transformed.replace(/\bexport\s+default\s+/, 'const __FlexAutoApp = ');
    componentRef = '__FlexAutoApp';
  }

  return `${transformed}
import { createRoot as __flexCreateRoot } from "react-dom/client";
import { createElement as __flexCreateElement } from "react";
const __flexRootEl = document.getElementById("root");
if (__flexRootEl && typeof ${componentRef} !== "undefined") {
  __flexCreateRoot(__flexRootEl).render(__flexCreateElement(${componentRef}));
}`;
}

export async function compileMonacoToSandboxDoc(
  monacoCode: string,
  cssCode = ''
): Promise<{ ok: boolean; srcDoc: string; error?: string }> {
  const trimmed = monacoCode.trim();

  const errorBridgeScript = `
    <script>
      (function() {
        var send = function(level, message) {
          parent.postMessage({ source: 'flexstudio-sandbox', level: level, message: message }, '*');
        };
        window.onerror = function(msg, _s, line) {
          send('error', msg + ' (ligne ' + line + ')');
        };
        window.addEventListener('unhandledrejection', function(e) {
          send('error', 'Promise: ' + ((e.reason && e.reason.message) || e.reason));
        });
        var origErr = console.error;
        console.error = function() {
          var args = Array.prototype.slice.call(arguments);
          send('error', args.map(String).join(' '));
          origErr.apply(console, arguments);
        };
        var origLog = console.log;
        console.log = function() {
          var args = Array.prototype.slice.call(arguments);
          send('log', args.map(String).join(' '));
          origLog.apply(console, arguments);
        };
      })();
    <\/script>
  `;

  // Cas A1 : Document HTML complet (évite le double <html>)
  if (/^<!doctype\b|^<html\b/i.test(trimmed)) {
    const injected = /<head[^>]*>/i.test(monacoCode)
      ? monacoCode.replace(/<head[^>]*>/i, (m) => `${m}\n${errorBridgeScript}`)
      : `${errorBridgeScript}\n${monacoCode}`;
    return { ok: true, srcDoc: injected };
  }

  // Cas A2 : Fragment HTML
  if (/^<(div|section|main|header|footer|form|article|span|p|h[1-6])\b/i.test(trimmed)) {
    return {
      ok: true,
      srcDoc: `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><script src="https://cdn.tailwindcss.com"><\/script><style>${cssCode}</style>${errorBridgeScript}</head><body>${monacoCode}</body></html>`,
    };
  }

  // Cas B : TypeScript / JSX / React compilé à la volée par esbuild-wasm
  try {
    const esbuild = await getEsbuild();
    const result = await esbuild.transform(monacoCode, {
      loader: 'tsx',
      target: 'es2020',
      format: 'esm',
      jsx: 'automatic',
    });
    const moduleCode = ensureReactAutoMount(result.code);

    const srcDoc = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"><\/script>
  <style>
    body { margin: 0; font-family: Inter, system-ui, sans-serif; }
    ${cssCode}
  </style>
  <script type="importmap">
    {
      "imports": {
        "react": "https://esm.sh/react@18.3.1",
        "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
        "react-dom": "https://esm.sh/react-dom@18.3.1",
        "react-dom/client": "https://esm.sh/react-dom@18.3.1/client",
        "lucide-react": "https://esm.sh/lucide-react@0.460.0"
      }
    }
  <\/script>
  ${errorBridgeScript}
</head>
<body>
  <div id="root"></div>
  <script type="module">
    ${moduleCode}
  <\/script>
</body>
</html>`;

    return { ok: true, srcDoc };
  } catch (err: any) {
    return {
      ok: false,
      srcDoc: '',
      error: err?.message || 'Erreur de compilation esbuild',
    };
  }
}

export type VirtualFilesMap = Record<string, string>;

function normalizeVirtualPath(importerPath: string, importPath: string): string {
  const baseParts = importerPath ? importerPath.split('/').slice(0, -1) : [];
  const relParts = importPath.split('/');

  for (const part of relParts) {
    if (!part || part === '.') continue;
    if (part === '..') baseParts.pop();
    else baseParts.push(part);
  }
  return baseParts.join('/');
}

function createVirtualFsPlugin(files: VirtualFilesMap) {
  const extensions = ['', '.tsx', '.ts', '.jsx', '.js', '.css', '/index.tsx', '/index.ts'];

  return {
    name: 'flexstudio-virtual-fs',
    setup(build: any) {
      build.onResolve({ filter: /.*/ }, (args: any) => {
        if (args.kind === 'entry-point') {
          const cleanEntry = args.path.replace(/^\/+/, '');
          return { path: cleanEntry, namespace: 'virtual-fs' };
        }

        if (args.path.startsWith('./') || args.path.startsWith('../')) {
          const baseResolved = normalizeVirtualPath(args.importer, args.path);
          for (const ext of extensions) {
            const candidate = `${baseResolved}${ext}`;
            if (candidate in files) {
              return { path: candidate, namespace: 'virtual-fs' };
            }
          }
          return {
            errors: [
              {
                text: `Fichier introuvable dans le projet virtuel : "${args.path}" (depuis ${args.importer})`,
              },
            ],
          };
        }

        return { path: args.path, external: true };
      });

      build.onLoad({ filter: /.*/, namespace: 'virtual-fs' }, (args: any) => {
        const contents = files[args.path];
        if (contents === undefined) {
          return { errors: [{ text: `Contenu manquant pour "${args.path}"` }] };
        }
        const loader = args.path.endsWith('.css')
          ? 'css'
          : args.path.endsWith('.ts')
          ? 'ts'
          : args.path.endsWith('.jsx')
          ? 'jsx'
          : args.path.endsWith('.js')
          ? 'js'
          : 'tsx';

        return { contents, loader };
      });
    },
  };
}

export async function compileMultiFileProjectWithEsbuild(
  files: VirtualFilesMap,
  entryPoint = 'src/App.tsx',
  globalCss = ''
): Promise<{ ok: boolean; srcDoc: string; bundledJs?: string; bundledCss?: string; error?: string }> {
  try {
    const esbuild = await getEsbuild();
    const result = await esbuild.build({
      entryPoints: [entryPoint],
      bundle: true,
      write: false,
      format: 'esm',
      target: 'es2020',
      jsx: 'automatic',
      plugins: [createVirtualFsPlugin(files)],
    });

    const jsOutputRaw = result.outputFiles.find((f: any) => f.path.endsWith('.js'))?.text || '';
    const jsOutput = ensureReactAutoMount(jsOutputRaw);
    const cssOutput = result.outputFiles.find((f: any) => f.path.endsWith('.css'))?.text || '';

    const errorBridge = `
      <script>
        (function() {
          var send = function(level, message) {
            parent.postMessage({ source: 'flexstudio-sandbox', level: level, message: message }, '*');
          };
          window.onerror = function(msg, _s, line) {
            send('error', msg + ' (ligne ' + line + ')');
          };
          window.addEventListener('unhandledrejection', function(e) {
            send('error', 'Promise: ' + ((e.reason && e.reason.message) || e.reason));
          });
          var origErr = console.error;
          console.error = function() {
            var args = Array.prototype.slice.call(arguments);
            send('error', args.map(String).join(' '));
            origErr.apply(console, arguments);
          };
          var origLog = console.log;
          console.log = function() {
            var args = Array.prototype.slice.call(arguments);
            send('log', args.map(String).join(' '));
            origLog.apply(console, arguments);
          };
        })();
      <\/script>
    `;

    const srcDoc = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"><\/script>
  <style>
    body { margin: 0; font-family: Inter, system-ui, sans-serif; }
    ${globalCss}
    ${cssOutput}
  </style>
  <script type="importmap">
    {
      "imports": {
        "react": "https://esm.sh/react@18.3.1",
        "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
        "react-dom": "https://esm.sh/react-dom@18.3.1",
        "react-dom/client": "https://esm.sh/react-dom@18.3.1/client",
        "lucide-react": "https://esm.sh/lucide-react@0.460.0"
      }
    }
  <\/script>
  ${errorBridge}
</head>
<body>
  <div id="root"></div>
  <script type="module">
    ${jsOutput}
  <\/script>
</body>
</html>`;

    return { ok: true, srcDoc, bundledJs: jsOutput, bundledCss: cssOutput };
  } catch (err: any) {
    return {
      ok: false,
      srcDoc: '',
      error: err?.message || 'Erreur de compilation multi-fichiers esbuild',
    };
  }
}

