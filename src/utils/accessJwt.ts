/** Decode JWT `exp` without verifying — used only to decide whether to refresh. */
export function isAccessJwtExpired(token: string, nowMs: number = Date.now()): boolean {
  try {
    const parts = token.split('.');
    if (parts.length < 2 || !parts[1]) return false;
    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4;
    if (pad) b64 += '='.repeat(4 - pad);
    const atobFn = (globalThis as { atob?: (s: string) => string }).atob;
    if (typeof atobFn !== 'function') return false;
    const payload = JSON.parse(atobFn(b64)) as { exp?: number };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= nowMs + 30_000;
  } catch {
    return false;
  }
}
