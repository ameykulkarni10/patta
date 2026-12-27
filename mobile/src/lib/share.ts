// Share links carry the whole scoreboard inside the link (base64url of UTF-8 JSON). Nothing is uploaded.
import type { Game } from './score';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8(s: string): number[] {
  const out: number[] = [];
  for(const ch of s){
    let c = ch.codePointAt(0)!;
    if(c < 0x80) out.push(c);
    else if(c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if(c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}
function fromUtf8(b: number[]): string {
  let s = '', i = 0;
  while(i < b.length){
    const c = b[i++];
    let cp = c;
    if(c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if(c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if(c >= 0xc0) cp = ((c & 31) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}
export function encodeStr(str: string): string {
  const b = utf8(str);
  let s = '';
  for(let i = 0; i < b.length; i += 3){
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if(i + 1 < b.length) s += B64[(n >> 6) & 63];
    if(i + 2 < b.length) s += B64[n & 63];
  }
  return s;
}
export function decodeStr(code: string): string | null {
  try{
    const c = code.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const bytes: number[] = [];
    let buf = 0, bits = 0;
    for(const ch of c){
      const v = B64.indexOf(ch); if(v < 0) return null;
      buf = (buf << 6) | v; bits += 6;
      if(bits >= 8){ bits -= 8; bytes.push((buf >> bits) & 255); }
    }
    return fromUtf8(bytes);
  }catch(e){ return null; }
}

// Live score links: https://patta.web01labs.com/app/#g=<base64url of the game>
export const SITE = 'https://patta.web01labs.com/';
export function gameLink(g: Game){
  const o = { d: g.def, t: g.title, p: g.players.map(p => [p.name, p.color]), tm: g.teams?.map(t => t.map(id => g.players.findIndex(p => p.id === id))), tn: g.teamNames, s: g.s, r: g.rounds.map(({ at, ...r }) => r), z: g.dealer0, e: g.ended ? 1 : 0 };
  // round values are keyed by player id: swap ids for indexes to keep the link short
  let json = JSON.stringify(o);
  g.players.forEach((p, i) => { json = json.split(JSON.stringify(p.id)).join(JSON.stringify('#' + i)); });
  return SITE + 'app/#g=' + encodeStr(json);
}
export function readGameLink(url?: string | null): Game | null {
  if(!url) return null;
  const m = url.match(/[#&?]g=([A-Za-z0-9_\-]+)/);
  if(!m) return null;
  const json = decodeStr(m[1]);
  if(!json) return null;
  try{
    const o = JSON.parse(json);
    const ids = (o.p as [string, string][]).map((_, i) => 'p' + i + 'x' + Math.random().toString(36).slice(2, 5));
    let txt = JSON.stringify(o.r || []);
    ids.forEach((id, i) => { txt = txt.split(JSON.stringify('#' + i)).join(JSON.stringify(id)); });
    const g: Game = {
      id: 'shared', def: o.d, title: o.t, players: (o.p as [string, string][]).map(([name, color], i) => ({ id: ids[i], name, color })),
      teams: o.tm ? [o.tm[0].map((i: number) => ids[i]), o.tm[1].map((i: number) => ids[i])] : undefined,
      teamNames: o.tn, s: o.s || {}, rounds: JSON.parse(txt).map((r: any) => ({ ...r, at: 0 })), created: Date.now(), dealer0: o.z || 0,
      ended: o.e ? Date.now() : undefined,
    };
    return g;
  }catch(e){ return null; }
}
