import type { Plugin } from 'vite';
/** Vite's React refresh preamble needs inline scripts only in development. */
export function rendererCsp(): Plugin {
  return {
    name: 'electron-lab-csp',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        if (!context.server) return html;
        return html.replace(
          "script-src 'self' 'wasm-unsafe-eval';",
          "script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline';",
        );
      },
    },
  };
}
