// The Content-Security-Policy shipped with the production build. It allows the page to load
// only its own files: no analytics, no CDN, no upload endpoint. 'wasm-unsafe-eval' lets the
// speech model's WebAssembly run; blob: and data: cover recorded audio kept in memory.
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data:",
  "media-src 'self' blob: data:",
  "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
