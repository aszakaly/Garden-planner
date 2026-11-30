import { isIP } from 'node:net';
import { hostname } from 'node:os';

/**
 * Védelem a böngészőn át érkező idegen kérések ellen (a program bejelentkezés nélkül fut az otthoni hálón).
 * - DNS-rebinding: csak otthoni hálózati címre érkező kérést fogadunk (IP-cím, localhost, pont nélküli név,
 *   .local/.lan/.home/.home.arpa/.internal végű név, a gép neve vagy a KERT_HOSTS nevei). Ezek a nevek az
 *   interneten nem jegyezhetők be, így egy idegen weboldal domainneve hiába mutat át a szerverre.
 * - Idegen oldalról küldött írás: ha a böngésző Origin fejlécet küld, annak a kért címmel kell egyeznie.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const LAN_SUFFIXES = ['.local', '.lan', '.home', '.home.arpa', '.internal'];

/** A Host fejléc név része port, záró pont és IPv6-zóna nélkül, kisbetűvel. */
export function hostOnly(host: string): string {
  let h = host.trim().toLowerCase();
  if (h.startsWith('[')) {
    const end = h.indexOf(']');
    h = end === -1 ? '' : h.slice(1, end);
    const zone = h.indexOf('%');
    return zone === -1 ? h : h.slice(0, zone);
  }
  return h.replace(/:\d+$/, '').replace(/\.$/, '');
}

/** A KERT_HOSTS értéke (vesszővel elválasztott nevek) → kisbetűs névlista. */
export function parseHosts(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedHost(host: string | undefined, extra: string[] = [], machine = hostname()): boolean {
  if (!host) return false;
  const name = hostOnly(host);
  if (!name) return false;
  return (
    isIP(name) !== 0 ||
    name === 'localhost' ||
    !name.includes('.') ||
    LAN_SUFFIXES.some((s) => name.endsWith(s)) ||
    name === machine.toLowerCase() ||
    extra.includes(name)
  );
}

/** Hibaüzenet, ha a kérést el kell utasítani; különben null. */
export function rejectReason(method: string, host: string | undefined, origin: string | undefined, extraHosts: string[] = []): string | null {
  if (!isAllowedHost(host, extraHosts)) {
    return 'Ismeretlen címre érkezett kérés – a Kerttervezőt az IP-címén vagy a helyi hálózati nevén nyisd meg.';
  }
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
