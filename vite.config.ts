import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    define: {
      'process.env.LAMBDA_URL': JSON.stringify('/aws-lambda'),
      'process.env.AWS_LAMBDA_URL': JSON.stringify('/aws-lambda'),
      'process.env.VITE_API_URL': JSON.stringify(process.env.VITE_API_URL || 'https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run'),
      'process.env.VITE_PAYMENT_API_URL': JSON.stringify(process.env.VITE_PAYMENT_API_URL || process.env.VITE_API_URL || 'https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run'),
      'process.env.VITE_LIVE_WHIP_URL': JSON.stringify(process.env.VITE_LIVE_WHIP_URL || 'https://p01--nanasore-live--p8yx28yyjhbx.code.run'),
      'process.env.VITE_LIVE_HLS_URL': JSON.stringify(process.env.VITE_LIVE_HLS_URL || 'https://p02--nanasore-live--p8yx28yyjhbx.code.run'),
      'process.env.AWS_REGION': JSON.stringify(process.env.AWS_REGION || process.env.VITE_AWS_REGION || 'eu-west-3'),
      'process.env.AWS_BUCKET_NAME': JSON.stringify(process.env.AWS_BUCKET_NAME || process.env.VITE_AWS_BUCKET_NAME || 'nsore-video-storage'),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@daily-co/daily-js': path.resolve(__dirname, 'src/lib/supabaseBridge.ts'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
      // mediabunny est chargé dans un Web Worker module : ne pas le pré-bundler pour le thread principal
      exclude: ['mediabunny'],
    },
    worker: {
      format: 'es',
    },
    server: {
      // Autorise les domaines officiels (nsore.shop, nanasore.com) et les domaines personnalisés clients
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: ['**/scratch/**']
      },
      proxy: {
        '/aws-lambda': {
          target: 'https://lvl7sz2hihrrp6jdui35hm7qnq0zxbkl.lambda-url.eu-north-1.on.aws',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/aws-lambda/, ''),
        },
        '/api/payment': {
          target: process.env.VITE_PAYMENT_API_URL || process.env.VITE_API_URL || 'https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run',
          changeOrigin: true,
          secure: true,
        },
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
          secure: false,
        },
      },
    },
    build: {
      target: 'es2020', // Compatible smartphones Android d'entrée de gamme + WebView
      cssCodeSplit: true, // Réduit le CSS critique au chargement initial 3G (< 3s)
      sourcemap: false, // 🔒 Désactive la génération des Source Maps en production
      minify: 'esbuild', // 🔒 Minification native ultra-rapide et stable à 100%
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/@xenova') || id.includes('onnxruntime-web')) {
              return 'transformers-onnx';
            }
            if (id.includes('node_modules/@ffmpeg')) {
              return 'ffmpeg-wasm';
            }
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
              return 'react-core';
            }
            if (id.includes('node_modules/@supabase/')) {
              return 'supabase-vendor';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'icons-vendor';
            }
            if (id.includes('node_modules/motion/') || id.includes('node_modules/framer-motion/')) {
              return 'motion-vendor';
            }
            if (id.includes('node_modules/bwip-js/')) {
              return 'bwip-barcode';
            }
            if (id.includes('node_modules/@xyflow/')) {
              return 'xyflow-vendor';
            }
            if (id.includes('node_modules/jspdf/') || id.includes('node_modules/pdfjs-dist/')) {
              return 'pdf-vendor';
            }
            if (id.includes('node_modules/hls.js/') || id.includes('node_modules/plyr')) {
              return 'video-player-vendor';
            }
            if (id.includes('node_modules/leaflet/') || id.includes('node_modules/react-leaflet/')) {
              return 'maps-vendor';
            }
            if (id.includes('node_modules/@dnd-kit/')) {
              return 'dnd-vendor';
            }
          },
        },
      },
    },
  };
});
