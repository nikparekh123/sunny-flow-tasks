/** Apple's push service. The key stands in the function's secrets, never in the code. A message goes to one phone, for the app that phone has. */
let kept: { jwt: string; at: number } | null = null;
const b64 = (d: Uint8Array) => btoa(String.fromCharCode(...d)).replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_'), part = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));
/** Apple takes a token for an hour and asks not to make a new one more often than every 20 minutes. */
async function token(): Promise<string> {
  if (kept && Date.now() - kept.at < 50 * 6e4) return kept.jwt;
  const pem = Deno.env.get('APNS_AUTH_KEY'), kid = Deno.env.get('APNS_KEY_ID'), iss = Deno.env.get('APNS_TEAM_ID'); if (!pem || !kid || !iss) throw new Error('no push key');
  const raw = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0)), key = await crypto.subtle.importKey('pkcs8', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = `${part({ alg: 'ES256', kid, typ: 'JWT' })}.${part({ iss, iat: Math.floor(Date.now() / 1000) })}`, sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head));
  kept = { jwt: `${head}.${b64(new Uint8Array(sig))}`, at: Date.now() }; return kept.jwt;
}
const HOST: Record<string, string> = { production: 'https://api.push.apple.com', sandbox: 'https://api.sandbox.push.apple.com' };
export type Phone = { token: string; environment: string; bundle_id: string };
/** 'liveactivity' is the line on the lock screen: it has a topic of its own, and its address is not the phone's. */
export type Kind = 'alert' | 'background' | 'liveactivity';
/** 'ok' · 'gone': this phone has no Sunny any more · 'no': try again later */
export async function push(d: Phone, kind: Kind, body: unknown, o: { collapse?: string; until?: number; prio?: 5 | 10 } = {}): Promise<'ok' | 'gone' | 'no'> {
  try {
    const r = await fetch(`${Deno.env.get('APNS_HOST') ?? HOST[d.environment] ?? HOST.production}/3/device/${d.token}`, {
      method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify(body),
      headers: { authorization: `bearer ${await token()}`, 'apns-topic': kind === 'liveactivity' ? `${d.bundle_id.replace(/\.live(-start)?$/, '')}.push-type.liveactivity` : d.bundle_id, 'apns-push-type': kind, 'apns-priority': String(o.prio ?? (kind === 'alert' ? 10 : 5)), 'content-type': 'application/json', ...(o.collapse ? { 'apns-collapse-id': o.collapse } : {}), ...(o.until ? { 'apns-expiration': String(Math.floor(o.until / 1000)) } : {}) },
    });
    if (r.ok) { await r.body?.cancel(); return 'ok'; }
    const why = await r.text(); console.error('apns', r.status, why.slice(0, 120)); return r.status === 410 ? 'gone' : 'no';
  } catch (e) { console.error('apns', (e as Error).message); return 'no'; }
}
/** Does Apple still take our key? Asked with an address that no phone has, so nobody gets anything. "BadDeviceToken" is the good answer. It says
 *  nothing about the app: Apple gives the same answer for a name that is not ours, so only a real phone proves that part. */
export async function tryKey(): Promise<Record<string, string>> {
  const none = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join(''), jwt = await token();
  return Object.fromEntries(await Promise.all(Object.entries(HOST).map(async ([name, host]) => {
    const r = await fetch(`${host}/3/device/${none}`, { method: 'POST', signal: AbortSignal.timeout(8000), body: '{"aps":{}}', headers: { authorization: `bearer ${jwt}`, 'apns-topic': 'com.sunnyfi.next', 'apns-push-type': 'background', 'apns-priority': '5' } }).catch(() => null);
    return [name, r ? `${r.status} ${((await r.json().catch(() => ({}))) as { reason?: string }).reason ?? ''}`.trim() : 'no answer'];
  })));
}
