// Turns a game's rounds into standings. Pure functions, no UI.
import { GameDef, Settings, gameById, kachufulPlan, kachufulScore } from './games';

export type Player = { id: string; name: string; color: string };
export type Round = { at: number; adj?: boolean; [k: string]: any };
export type Game = {
  id: string;
  def: string;
  title: string;
  players: Player[];
  teams?: [string[], string[]];
  teamNames?: [string, string];
  s: Settings;
  rounds: Round[];
  created: number;
  ended?: number;
  dealer0: number;
  pending?: { r: number; bid: Record<string, number> };
  live?: { id: string; key: string };  // host only: this game is being shared live  // kachuful: bids saved before the hand is played
};

export type Side = {
  id: string; name: string; color: string; members?: string[];
  total: number; sub: string; out?: boolean; rank: number;
  last?: number; badge?: string; progress?: number; letters?: string;
};
export type Standing = {
  sides: Side[]; over: boolean; winner?: string; loser?: string; headline?: string;
  series: { id: string; color: string; pts: number[] }[];
  played: number;
};

export const TEAM_COLORS = ['#e8c36a', '#6fb7ff'];
export const TARGETS = [2, 3, 5];

export const isTeam = (g: Game) => !!gameById(g.def).teams;
export const playedRounds = (g: Game) => g.rounds.filter(r => !r.adj).length;

export function sidesOf(g: Game): { id: string; name: string; color: string; members?: string[] }[] {
  if(isTeam(g) && g.teams){
    return [0, 1].map(i => ({
      id: 't' + i, name: g.teamNames?.[i] || (i ? 'Team B' : 'Team A'), color: TEAM_COLORS[i],
      members: g.teams![i].map(pid => g.players.find(p => p.id === pid)?.name || '?'),
    }));
  }
  return g.players.map(p => ({ id: p.id, name: p.name, color: p.color }));
}

// Who deals this round (rotates through players)
export function dealerOf(g: Game, roundIndex = playedRounds(g)){
  if(!g.players.length) return undefined;
  return g.players[(g.dealer0 + roundIndex) % g.players.length];
}
export function targetOf(g: Game, pid: string, roundIndex: number){
  const i = g.players.findIndex(p => p.id === pid);
  return TARGETS[((i + roundIndex) % 3 + 3) % 3];
}
export function kachufulRound(g: Game, roundIndex: number){
  const plan = kachufulPlan(g.s.max || 7, g.s.order);
  return { cards: plan[roundIndex] ?? plan[plan.length - 1], total: plan.length, suit: roundIndex % 4 };
}

// Points each side gets from one round
export function roundDeltas(g: Game, r: Round, ri: number): Record<string, number> {
  const def = gameById(g.def), s = g.s, d: Record<string, number> = {};
  const add = (id: string, v: number) => { d[id] = (d[id] || 0) + (Number(v) || 0); };
  switch(def.kind){
    case 'points':
      for(const p of g.players) add(p.id, r.v?.[p.id] || 0);
      break;
    case 'pot': {
      let sum = 0;
      for(const p of g.players){ if(p.id === r.w) continue; const v = Number(r.v?.[p.id]) || 0; sum += v; if(!s.collectOnly) add(p.id, -v); }
      if(r.w) add(r.w, sum);
      break;
    }
    case 'kachuful':
      for(const p of g.players) add(p.id, kachufulScore(Number(r.bid?.[p.id]) || 0, Number(r.got?.[p.id]) || 0, s.scoring));
      break;
    case 'targets':
      for(const p of g.players) add(p.id, (Number(r.got?.[p.id]) || 0) - targetOf(g, p.id, ri));
      break;
    case 'kaliteeri': {
      const bid = Number(r.bid) || 0;
      add(r.by, r.made ? bid : -bid);
      for(const pid of (r.partners || [])) if(pid !== r.by) add(pid, r.made ? bid : (s.partnersLose ? -bid : 0));
      break;
    }
    case 'teampoints': add('t0', r.t?.[0] || 0); add('t1', r.t?.[1] || 0); break;
    case 'hands': add('t' + r.team, 1); break;
    case 'twentynine': add('t' + r.team, (r.made ? 1 : -1) * (r.mult || 1)); break;
    case 'stones': add('t' + r.team, -(Number(r.n) || 0)); break;
    case 'pick': add(r.p, 1); break;
  }
  return d;
}

export function standings(g: Game): Standing {
  const def: GameDef = gameById(g.def), s = g.s;
  const base = sidesOf(g);
  const start = (def.kind === 'pot' || def.kind === 'stones') ? (s.start || 0) : 0;
  const tot: Record<string, number> = {}; base.forEach(b => tot[b.id] = start);
  const out: Record<string, number> = {};      // when each side went out (round number)
  const series = base.map(b => ({ id: b.id, color: b.color, pts: [start] }));
  let last: Record<string, number> = {};
  let ri = 0;
  for(const r of g.rounds){
    const d = roundDeltas(g, r, ri);
    for(const b of base) tot[b.id] += d[b.id] || 0;
    if(r.adj){
      // a rejoin: the player comes back with the highest score among those still in
      for(const b of base) if(r.v?.[b.id] !== undefined) delete out[b.id];
    }else{
      last = d;
      ri++;
    }
    if(def.kind === 'points' && s.limit && s.onLimit === 'eliminate')
      for(const b of base) if(tot[b.id] >= s.limit && out[b.id] === undefined) out[b.id] = ri;
    if(def.kind === 'pot' && start > 0)
      for(const b of base) if(tot[b.id] <= 0 && out[b.id] === undefined) out[b.id] = ri;
    series.forEach(x => x.pts.push(tot[x.id]));
  }

  const low = def.kind === 'points' ? !!s.low : def.kind === 'pick' ? s.mode !== 'win' : false;
  const sides: Side[] = base.map(b => ({ ...b, total: tot[b.id], sub: '', rank: 0, last: ri ? (last[b.id] || 0) : undefined, out: out[b.id] !== undefined }));

  // Extra details per kind
  const counts = (team: number) => {
    const c: Record<string, number> = {};
    g.rounds.forEach(r => { if(r.team === team) c[r.type] = (c[r.type] || 0) + 1; });
    return c;
  };
  for(const x of sides){
    if(def.kind === 'points' && s.limit){
      x.progress = Math.max(0, Math.min(1, x.total / s.limit));
      x.sub = x.out ? 'Out' : `${Math.max(0, s.limit - x.total)} to ${s.limit}`;
    }
    if(def.kind === 'hands'){
      const c = counts(Number(x.id.slice(1)));
      x.sub = (def.types || []).filter(t => t.k !== 'win' && c[t.k]).map(t => `${c[t.k]} × ${t.label.split(' (')[0]}`).join(' · ');
    }
    if(def.kind === 'pick' && s.word){
      x.letters = s.word.slice(0, Math.min(x.total, s.word.length));
      if(x.total >= s.word.length) x.badge = s.word;
    }
    if(def.kind === 'stones') x.progress = Math.max(0, Math.min(1, x.total / (s.start || 10)));
    if(def.kind === 'twentynine' && s.limit) x.progress = Math.max(0, Math.min(1, (x.total + s.limit) / (2 * s.limit)));
    if(x.members) x.sub = x.members.join(' & ') + (x.sub ? ' · ' + x.sub : '');
  }

  // Ranking: players still in come first
  const order = [...sides].sort((a, b) => {
    if(!!a.out !== !!b.out) return a.out ? 1 : -1;
    if(a.out && b.out) return (out[b.id] - out[a.id]) || (low ? a.total - b.total : b.total - a.total);
    return low ? a.total - b.total : b.total - a.total;
  });
  order.forEach((x, i) => { x.rank = i > 0 && order[i - 1].total === x.total && !!order[i - 1].out === !!x.out ? order[i - 1].rank : i + 1; });

  // Is the game over?
  let over = false, winner: string | undefined, loser: string | undefined, headline: string | undefined;
  const alive = sides.filter(x => !x.out);
  const played = ri;
  if(played > 0){
    switch(def.kind){
      case 'points':
        if(s.limit && s.onLimit === 'eliminate' && sides.length > 1 && alive.length <= 1){ over = true; winner = alive[0]?.id; }
        else if(s.limit && s.onLimit === 'end' && sides.some(x => x.total >= s.limit!)) over = true;
        else if(s.limit && !s.onLimit && !s.low && sides.some(x => x.total >= s.limit!)) over = true;
        else if(s.rounds && played >= s.rounds) over = true;
        break;
      case 'pot':
        if(s.limit && sides.some(x => x.total >= s.limit!)) over = true;
        else if(s.rounds && played >= s.rounds) over = true;
        else if(start > 0 && sides.length > 1 && alive.length <= 1){ over = true; winner = alive[0]?.id; }
        break;
      case 'kachuful':
        if(played >= kachufulPlan(s.max || 7, s.order).length) over = true;
        break;
      case 'teampoints':
        if(s.limit && s.lead && Math.abs(sides[0].total - sides[1].total) >= s.limit) over = true;
        else if(s.limit && !s.lead && sides.some(x => x.total >= s.limit!)) over = true;
        break;
      case 'twentynine':
        if(s.limit && sides.some(x => Math.abs(x.total) >= s.limit!)){
          over = true;
          const t = sides.find(x => Math.abs(x.total) >= s.limit!)!;
          winner = t.total > 0 ? t.id : sides.find(x => x.id !== t.id)!.id;
        }
        break;
      case 'stones':
        if(sides.some(x => x.total <= 0)){ over = true; loser = sides.find(x => x.total <= 0)!.id; winner = sides.find(x => x.id !== loser)!.id; }
        break;
      case 'pick':
        if(s.word && sides.some(x => x.total >= s.word!.length)){
          over = true; loser = sides.find(x => x.total >= s.word!.length)!.id;
          headline = `${sides.find(x => x.id === loser)!.name} is the ${s.word.charAt(0) + s.word.slice(1).toLowerCase()}!`;
        }
        break;
    }
  }
  if(!winner && !loser && played > 0) winner = order[0]?.id;
  if(over && !winner && !loser) winner = order[0]?.id;
  if(!over && g.ended) over = true;
  return { sides: order, over, winner, loser, headline, series, played };
}

export function fmt(n: number){
  return (n < 0 ? '−' : '') + Math.abs(Math.round(n * 100) / 100).toLocaleString('en-IN');
}
export function signed(n: number){ return n > 0 ? '+' + fmt(n) : n < 0 ? fmt(n) : '0'; }

// A plain-text summary to share on WhatsApp
export function summaryText(g: Game){
  const def = gameById(g.def), st = standings(g);
  const medal = ['🥇', '🥈', '🥉'];
  const lines = st.sides.map((x, i) => `${medal[i] || `${x.rank}.`} ${x.name}${x.out ? ' (out)' : ''} — ${x.letters ?? fmt(x.total)}`);
  return `${def.emoji} ${g.title} · ${st.played} ${st.played === 1 ? 'round' : 'rounds'}\n${st.headline ? st.headline + '\n' : ''}\n${lines.join('\n')}\n\nScored with Patta 🃏 patta.web01labs.com`;
}
