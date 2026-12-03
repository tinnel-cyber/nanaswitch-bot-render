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
      srcDoc: `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8" /><style>${cssCode}</style>${errorBridgeScript}</head><body>${monacoCode}</body></html>`,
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

    const srcDoc = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; font-family: Inter, system-ui, sans-serif; }
    ${cssCode}
  </style>
  <script type="importmap">
    {
      "imports": {
        "react": "https://esm.sh/react@18.3.1",
        "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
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
    ${result.code}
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
