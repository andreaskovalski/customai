import dns from 'dns';
import net from 'net';
import http from 'http';
import https from 'https';

/** True for loopback, private, link-local, CGNAT, multicast and other non-public addresses. */
export function isPrivateAddress(address: string): boolean {
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateAddress(mapped[1]);

  if (net.isIPv4(address)) {
    const [a, b, c] = address.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }

  if (net.isIPv6(address)) {
    const v = address.toLowerCase();
    return v === '::' || v === '::1' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff');
  }

  return true; // not an IP at all: refuse
}

export class BlockedAddressError extends Error {
  constructor(target: string) {
    super(`Blocked request to non-public address: ${target}`);
    this.name = 'BlockedAddressError';
  }
}

/** Throws unless the URL is http(s) and, when its host is an IP literal, that IP is public. */
export function assertSafeUrlSyntax(rawUrl: string): void {
  let u: URL;
  try { u = new URL(rawUrl); } catch { throw new Error('Invalid URL'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only http(s) URLs are allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (host.toLowerCase() === 'localhost' || host.toLowerCase().endsWith('.localhost')) throw new BlockedAddressError(host);
  if (net.isIP(host) && isPrivateAddress(host)) throw new BlockedAddressError(host);
}

/**
 * dns.lookup replacement that rejects private results. Used as the agent's lookup,
 * so every connection (including redirect hops and DNS rebinding) is checked
 * against the address actually connected to.
 */
export const safeLookup: typeof dns.lookup = ((hostname: string, options: any, callback: any) => {
  const cb = typeof options === 'function' ? options : callback;
  const opts = typeof options === 'function' ? {} : options;
  dns.lookup(hostname, { ...opts, all: true }, (err, addresses: any) => {
    if (err) return cb(err);
    const list = addresses as dns.LookupAddress[];
    const bad = list.find((a) => isPrivateAddress(a.address));
    if (bad || list.length === 0) return cb(new BlockedAddressError(hostname));
    if (opts && opts.all) return cb(null, list);
    return cb(null, list[0].address, list[0].family);
  });
}) as typeof dns.lookup;

export const guardedHttpAgent = new http.Agent({ lookup: safeLookup as any });
export const guardedHttpsAgent = new https.Agent({ lookup: safeLookup as any });

export const MAX_REDIRECTS = 3;

/** Axios options that make a request SSRF-safe. */
export function guardedAxiosOptions() {
  return {
    httpAgent: guardedHttpAgent,
    httpsAgent: guardedHttpsAgent,
    maxRedirects: MAX_REDIRECTS,
    beforeRedirect: (options: { href?: string; protocol?: string; hostname?: string; host?: string }) => {
      const target = options.href || `${options.protocol}//${options.hostname || options.host}`;
      assertSafeUrlSyntax(target);
    }
  };
}
