import { describe, it, expect } from 'vitest';
import { openDatabase } from './db/index.ts';
import { buildApp } from './app.ts';
import { hostOnly, isAllowedHost, parseHosts, rejectReason } from './requestGuard.ts';

describe('kérésvédelem', () => {
  it('a Host név része port, zárójel, záró pont és IPv6-zóna nélkül', () => {
    expect(hostOnly('192.168.1.10:4321')).toBe('192.168.1.10');
    expect(hostOnly('[fe80::1]:4321')).toBe('fe80::1');
    expect(hostOnly('[fe80::1%25eth0]:4321')).toBe('fe80::1');
    expect(hostOnly('Szaki.Local')).toBe('szaki.local');
    expect(hostOnly('zimaos.local.:4321')).toBe('zimaos.local');
  });

  it('a KERT_HOSTS vesszővel elválasztott, kisbetűs névlista', () => {
    expect(parseHosts(' NAS.Otthon.hu , kert.example.net,')).toEqual(['nas.otthon.hu', 'kert.example.net']);
    expect(parseHosts(undefined)).toEqual([]);
  });

  it('otthoni hálózati cím engedélyezett, internetes domain nem', () => {
    for (const h of [
      'localhost:4321',
      '127.0.0.1',
      '192.168.1.10:4321',
      '[::1]:4321',
      '[2001:db8::5]:4321',
      '[fe80::1%25eth0]:4321',
      'zimaos.local',
      'zimaos.local.:4321',
      'szaki.local:5173',
      'zimacube:4321',
      'szszhome:4321',
      'zimaos.lan',
      'zimaos.home:4321',
      'zimaos.home.arpa',
      'nas.internal',
      'gep.example.net',
    ]) {
      expect(isAllowedHost(h, [], 'gep.example.net'), h).toBe(true);
    }
    for (const h of [undefined, '', ':4321', '[', 'evil.example.com', 'localhost.evil.com', '192.168.1.10.evil.com', 'zimaos.local.evil.com']) {
      expect(isAllowedHost(h, [], 'gep.example.net'), String(h)).toBe(false);
    }
  });

  it('a KERT_HOSTS nevei is engedélyezettek', () => {
    expect(isAllowedHost('kert.example.net:4321', [], 'zimacube')).toBe(false);
    expect(isAllowedHost('kert.example.net:4321', ['kert.example.net'], 'zimacube')).toBe(true);
    expect(rejectReason('GET', 'kert.example.net', undefined, ['kert.example.net'])).toBeNull();
  });

  it('módosításnál az Origin-nek a kért címmel kell egyeznie; olvasásnál és Origin nélkül nem számít', () => {
    expect(rejectReason('POST', '192.168.1.10:4321', 'http://192.168.1.10:4321')).toBeNull();
    expect(rejectReason('POST', '192.168.1.10:4321', undefined)).toBeNull();
    expect(rejectReason('GET', '192.168.1.10:4321', 'http://evil.example.com')).toBeNull();
    expect(rejectReason('POST', '192.168.1.10:4321', 'http://evil.example.com')).not.toBeNull();
    expect(rejectReason('DELETE', '192.168.1.10:4321', 'null')).not.toBeNull();
    expect(rejectReason('POST', '192.168.1.10:4321', 'http://192.168.1.10:4322')).not.toBeNull();
  });

  it('az API elutasítja az idegen Host-ot és az idegen oldalról jövő írást', async () => {
    const app = buildApp({ db: openDatabase(':memory:') });
    const ok = await app.inject({ method: 'GET', url: '/api/health', headers: { host: '192.168.1.10:4321' } });
    expect(ok.statusCode).toBe(200);

    const rebinding = await app.inject({ method: 'GET', url: '/api/export', headers: { host: 'evil.example.com' } });
    expect(rebinding.statusCode).toBe(403);

    const csrf = await app.inject({
      method: 'POST',
      url: '/api/backups',
      headers: { host: '192.168.1.10:4321', origin: 'http://evil.example.com' },
    });
    expect(csrf.statusCode).toBe(403);

    const own = await app.inject({
      method: 'PUT',
      url: '/api/settings',
      headers: { host: '192.168.1.10:4321', origin: 'http://192.168.1.10:4321' },
      payload: { lastFrost: '05-05' },
    });
    expect(own.statusCode).toBe(200);

    const extra = buildApp({ db: openDatabase(':memory:'), allowedHosts: ['kert.example.net'] });
    const named = await extra.inject({ method: 'GET', url: '/api/health', headers: { host: 'kert.example.net' } });
    expect(named.statusCode).toBe(200);
  });
});
