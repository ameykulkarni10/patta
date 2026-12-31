// Games and players, saved on this phone only.
import { create } from 'zustand';
import { kv } from './kv';
import { Game, Round, Player, standings } from './score';
import { Settings, gameById } from './games';

const KEY = 'patta';
export const PCOLORS = ['#ff7a6b', '#e8c36a', '#6fb7ff', '#4cd39b', '#c58bff', '#ff9f43', '#2ed3c6', '#ff6fb1', '#a3e05a', '#8fa3ff', '#f7e35a', '#ff8f8f'];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

type Data = { games: Game[]; names: string[]; haptics: boolean };

function load(): Data {
  const d: Data = { games: [], names: [], haptics: true };
  try{
    const raw = kv.getItemSync(KEY);
    if(raw){
      const o = JSON.parse(raw);
      if(Array.isArray(o.games)) d.games = o.games;
      if(Array.isArray(o.names)) d.names = o.names;
      if(typeof o.haptics === 'boolean') d.haptics = o.haptics;
    }
  }catch(e){}
  return d;
}

type State = Data & {
  create(def: string, names: string[], s: Settings, teams?: [number[], number[]], teamNames?: [string, string], dealer0?: number): string;
  addRound(id: string, r: Omit<Round, 'at'>): void;
  undo(id: string): void;
  removeRound(id: string, index: number): void;
  rejoin(id: string, pid: string): void;
  end(id: string): void;
  reopen(id: string): void;
  remove(id: string): void;
  rematch(id: string): string;
  importGame(g: Game): string;
  setBids(id: string, r: number, bid: Record<string, number> | null): void;
  setLive(id: string, live: { id: string; key: string } | undefined): void;
  setSettings(id: string, s: Partial<Settings>): void;
  setHaptics(v: boolean): void;
  forgetName(n: string): void;
};

let t: any;
function persist(s: Data){
  clearTimeout(t);
  t = setTimeout(() => { try{ kv.setItemSync(KEY, JSON.stringify({ games: s.games, names: s.names, haptics: s.haptics })); }catch(e){} }, 120);
}

export const useApp = create<State>((set, get) => {
  const up = (p: Partial<Data>) => { set(p as any); persist(get()); };
  const edit = (id: string, f: (g: Game) => Game) => up({ games: get().games.map(g => g.id === id ? f(g) : g) });
  const remember = (names: string[]) => {
    const all = [...names, ...get().names.filter(n => !names.some(m => m.toLowerCase() === n.toLowerCase()))];
    return all.slice(0, 40);
  };
  return {
    ...load(),
    create(def, names, s, teams, teamNames, dealer0 = 0){
      const players: Player[] = names.map((n, i) => ({ id: 'p' + i + uid().slice(-3), name: n, color: PCOLORS[i % PCOLORS.length] }));
      const d = gameById(def);
      const g: Game = {
        id: uid(), def, title: d.name, players, s: { ...d.s, ...s }, rounds: [], created: Date.now(), dealer0,
        teams: teams ? [teams[0].map(i => players[i].id), teams[1].map(i => players[i].id)] : undefined,
        teamNames: teams ? (teamNames || ['Team A', 'Team B']) : undefined,
      };
      up({ games: [g, ...get().games], names: remember(names) });
      return g.id;
    },
    addRound: (id, r) => edit(id, g => ({ ...g, rounds: [...g.rounds, { ...r, at: Date.now() }], ended: undefined, pending: undefined })),
    undo: (id) => edit(id, g => g.pending ? { ...g, pending: undefined } : ({ ...g, rounds: g.rounds.slice(0, -1), ended: undefined })),
    removeRound: (id, i) => edit(id, g => ({ ...g, rounds: g.rounds.filter((_, j) => j !== i), ended: undefined, pending: undefined })),
    setLive: (id, live) => edit(id, g => ({ ...g, live })),
    setSettings: (id, p) => edit(id, g => ({ ...g, s: { ...g.s, ...p } })),
    setBids: (id, r, bid) => edit(id, g => ({ ...g, pending: bid ? { r, bid } : undefined })),
    rejoin(id, pid){
      const g = get().games.find(x => x.id === id); if(!g) return;
      const st = standings(g);
      const alive = st.sides.filter(x => !x.out);
      const top = alive.length ? Math.max(...alive.map(x => x.total)) : 0;
      const me = st.sides.find(x => x.id === pid); if(!me) return;
      get().addRound(id, { adj: true, v: { [pid]: top - me.total } });
    },
    end: (id) => edit(id, g => ({ ...g, ended: Date.now() })),
    reopen: (id) => edit(id, g => ({ ...g, ended: undefined })),
    remove: (id) => up({ games: get().games.filter(g => g.id !== id) }),
    rematch(id){
      const g = get().games.find(x => x.id === id)!;
      const n: Game = { ...g, id: uid(), rounds: [], created: Date.now(), ended: undefined, pending: undefined, live: undefined, dealer0: (g.dealer0 + 1) % g.players.length };
      up({ games: [n, ...get().games] });
      return n.id;
    },
    importGame(g){
      const n: Game = { ...g, id: uid(), live: undefined };
      up({ games: [n, ...get().games] });
      return n.id;
    },
    setHaptics: (v) => up({ haptics: v }),
    forgetName: (n) => up({ names: get().names.filter(x => x !== n) }),
  };
});
