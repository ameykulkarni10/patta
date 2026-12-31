// Patta Live: the host's phone sends the game here after each change; others watch with a 6-letter code.
import type { Game } from './score';

export const LIVE_API = 'https://patta-live.ameykulkarni10.workers.dev/g';
export const watchLink = (code: string) => `https://patta.web01labs.com/app/#live=${code}`;

// what viewers get: the game without the host's secret
const publicGame = (g: Game) => { const { live, ...rest } = g as any; return rest; };

export async function goLive(g: Game): Promise<{ id: string; key: string }>{
  const r = await fetch(LIVE_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(publicGame(g)) });
  if(!r.ok) throw new Error('Could not start live');
  return r.json();
}
export async function pushLive(g: Game){
  if(!g.live) return;
  await fetch(`${LIVE_API}/${g.live.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Key': g.live.key }, body: JSON.stringify(publicGame(g)) });
}
export async function stopLive(g: Game){
  if(!g.live) return;
  try{ await fetch(`${LIVE_API}/${g.live.id}`, { method: 'DELETE', headers: { 'X-Key': g.live.key } }); }catch(e){}
}
export async function readLive(code: string): Promise<{ g: Game; v: number; at: number; ended: boolean } | null>{
  const r = await fetch(`${LIVE_API}/${code.toUpperCase()}?t=${Date.now()}`);
  if(r.status === 404) return null;
  if(!r.ok) throw new Error('offline');
  return r.json();
}
export function readLiveLink(href?: string | null){
  const m = href && /[#&?]live=([A-Za-z0-9]{6})/.exec(href);
  return m ? m[1].toUpperCase() : null;
}
