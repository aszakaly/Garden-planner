import { isIP } from 'node:net';
import { hostname } from 'node:os';

/**
 * Védelem a böngészőn át érkező idegen kérések ellen (a program bejelentkezés nélkül fut az otthoni hálón).
 * - DNS-rebinding: csak IP-címre, localhostra, .local névre vagy a gép saját nevére érkező kérést fogadunk,
 *   így egy idegen weboldal domainneve hiába mutat át a szerverre.
 * - Idegen oldalról küldött írás: ha a böngésző Origin fejlécet küld, annak a kért címmel kell egyeznie.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** A Host fejléc név része, port nélkül, kisbetűvel (IPv6-nál szögletes zárójel nélkül). */
export function hostOnly(host: string): string {
  const h = host.trim().toLowerCase();
  if (h.startsWith('[')) return h.slice(1, h.indexOf(']'));
  return h.replace(/:\d+$/, '');
}

export function isAllowedHost(host: string | undefined, machine = hostname()): boolean {
  if (!host) return false;
  const name = hostOnly(host);
  const own = machine.toLowerCase().replace(/\.local$/, '');
  return isIP(name) !== 0 || name === 'localhost' || name.endsWith('.local') || name === own;
}

/** Hibaüzenet, ha a kérést el kell utasítani; különben null. */
export function rejectReason(method: string, host: string | undefined, origin: string | undefined): string | null {
  if (!isAllowedHost(host)) return 'Ismeretlen címre érkezett kérés – a Kerttervezőt az IP-címén vagy a .local nevén nyisd meg.';
  if (!SAFE_METHODS.has(method) && origin !== undefined) {
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      // a „null” vagy hibás Origin is idegen kérésnek számít
    }
    if (originHost !== host!.trim().toLowerCase()) return 'Más weboldalról érkező módosítás – elutasítva.';
  }
  return null;
}
