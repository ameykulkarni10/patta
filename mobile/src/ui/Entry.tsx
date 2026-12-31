// The "add a round" sheet. One form per kind of scoring.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Game, Round, dealerOf, kachufulRound, playedRounds, signed, standings, targetOf } from '../lib/score';
import { gameById, kachufulScore, SUITS, SUIT_NAMES } from '../lib/games';
import { useApp } from '../lib/store';
import { TimerPick, timerLabel } from './TimerPick';
import { Avatar, Btn, Ghost, Label, NumBox, Segs, Sheet } from './kit';
import { C, tap, thud } from './theme';

type Props = { g: Game; visible: boolean; onClose(): void; onSave(r: Omit<Round, 'at'>): void; onBids?(bid: Record<string, number> | null): void };

export function Entry({ g, visible, onClose, onSave, onBids }: Props){
  const def = gameById(g.def);
  const ri = playedRounds(g);
  const stand = useMemo(() => standings(g), [g]);
  const outIds = new Set(stand.sides.filter(x => x.out).map(x => x.id));
  const active = g.players.filter(p => !outIds.has(p.id));
  const team = (i: number) => g.teams?.[i] || [];
  const tn = (i: number) => g.teamNames?.[i] || (i ? 'Team B' : 'Team A');

  const [v, setV] = useState<Record<string, string>>({});
  const [w, setW] = useState<string>('');
  const [bid, setBid] = useState<Record<string, string>>({});
  const [got, setGot] = useState<Record<string, string>>({});
  const [tm, setTm] = useState<number>(-1);
  const [type, setType] = useState('win');
  const [made, setMade] = useState(true);
  const [mult, setMult] = useState(1);
  const [n, setN] = useState('1');
  const [b, setB] = useState('');
  const [partners, setPartners] = useState<string[]>([]);
  const [t, setT] = useState<[string, string]>(['', '']);
  const [phase, setPhase] = useState<'bid' | 'made'>('bid');
  const [clock, setClock] = useState({ who: '', left: 0 });
  const [timerEdit, setTimerEdit] = useState(false);
  const setSettings = useApp(a => a.setSettings);

  useEffect(() => {
    if(!visible) return;
    setV({}); setW(''); setTm(-1); setType('win'); setMade(true); setMult(1); setN('1'); setPartners([]); setT(['', '']);
    setB(def.kind === 'twentynine' ? '16' : def.kind === 'kaliteeri' ? '150' : '');
    const pb = g.pending && g.pending.r === ri ? g.pending.bid : null;
    setBid(pb ? Object.fromEntries(Object.entries(pb).map(([k, x]) => [k, String(x)])) : {});
    setGot({}); setPhase(pb ? 'made' : 'bid');
  }, [visible]);

  // bid timer: runs for whoever is next to bid
  const timerTurn = useMemo(() => {
    if(def.kind !== 'kachuful' || !g.s.timer || phase !== 'bid' || !visible) return '';
    const d = dealerOf(g, ri); const di = d ? g.players.findIndex(p => p.id === d.id) : -1;
    const order = di < 0 ? g.players : [...g.players.slice(di + 1), ...g.players.slice(0, di + 1)];
    return order.find(p => bid[p.id] === undefined || bid[p.id] === '')?.id || '';
  }, [bid, phase, visible, ri, g.s.timer]);
  useEffect(() => {
    if(!timerTurn){ setClock({ who: '', left: 0 }); return; }
    setClock({ who: timerTurn, left: g.s.timer || 0 });
    const iv = setInterval(() => setClock(c => {
      if(c.who !== timerTurn || c.left <= 0) return c;
      if(c.left === 1) thud(); else if(c.left <= 4) tap();
      return { ...c, left: c.left - 1 };
    }), 1000);
    return () => clearInterval(iv);
  }, [timerTurn, g.s.timer]);

  const num = (x?: string) => Number(x) || 0;
  let body: React.ReactNode = null, ok = true, note = '', save = () => {};
  const title = def.kind === 'kachuful' ? `Round ${ri + 1} · ${phase === 'bid' ? 'Bids' : 'Tricks made'}` : `Round ${ri + 1}`;

  switch(def.kind){
    case 'points': {
      const total = active.reduce((a, p) => a + num(v[p.id]), 0);
      if(def.id === 'hearts' && total !== 26 && total !== 78) note = `Hearts adds up to 26 (now ${total})`;
      body = active.map(p => (
        <View key={p.id} style={{ marginBottom: 12 }}>
          <PRow p={p}><NumBox value={v[p.id] ?? ''} onChange={x => setV({ ...v, [p.id]: x })} step={def.id.includes('rummy') || def.id.startsWith('pool') ? 5 : 1} signed={def.id === 'custom'} /></PRow>
          {!!def.quick && (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, marginLeft: 40, flexWrap: 'wrap' }}>
              {def.quick.map(q => <Ghost key={q.label} small title={q.label} active={v[p.id] === String(q.value)} onPress={() => setV({ ...v, [p.id]: String(q.value) })} style={{ paddingVertical: 6 }} />)}
            </View>
          )}
        </View>
      ));
      save = () => onSave({ v: Object.fromEntries(active.map(p => [p.id, num(v[p.id])])) });
      break;
    }
    case 'pot': {
      const others = active.filter(p => p.id !== w);
      const sum = others.reduce((a, p) => a + num(v[p.id]), 0);
      ok = !!w;
      if(w) note = `${g.players.find(p => p.id === w)?.name} gets ${sum}`;
      body = <>
        <Label>Who won?</Label>
        <PlayerPick value={w} onPick={setW} list={active} />
        {!!w && <>
          <Label style={{ marginTop: 16 }}>{def.id === 'teenpatti' ? 'Chips each player put in' : def.id === 'uno' ? 'Card points left with each player' : 'Points of the others'}</Label>
          {others.map(p => (
            <View key={p.id} style={{ marginBottom: 12 }}>
              <PRow p={p}><NumBox value={v[p.id] ?? ''} onChange={x => setV({ ...v, [p.id]: x })} step={def.id === 'teenpatti' ? 10 : 5} min={0} width={74} /></PRow>
              {!!def.quick && <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, marginLeft: 40, flexWrap: 'wrap' }}>
                {def.quick.map(q => <Ghost key={q.label} small title={q.label} onPress={() => setV({ ...v, [p.id]: String(q.label.startsWith('+') ? num(v[p.id]) + q.value : q.value) })} style={{ paddingVertical: 6 }} />)}
              </View>}
            </View>
          ))}
        </>}
      </>;
      save = () => onSave({ w, v: Object.fromEntries(others.map(p => [p.id, num(v[p.id])])) });
      break;
    }
    case 'kachuful': {
      const k = kachufulRound(g, ri);
      const dealer = dealerOf(g, ri);
      const di = dealer ? g.players.findIndex(p => p.id === dealer.id) : -1;
      const order = di < 0 ? g.players : [...g.players.slice(di + 1), ...g.players.slice(0, di + 1)];  // dealer bids last
      const filled = (o: Record<string, string>, id: string) => o[id] !== undefined && o[id] !== '';
      const bids = g.players.reduce((a, p) => a + num(bid[p.id]), 0);
      const allBid = g.players.every(p => filled(bid, p.id));
      const hooked = !!g.s.hook && allBid && bids === k.cards;
      const banner = (
        <View style={st.banner}>
          <Text style={st.bannerBig}>{k.cards} {k.cards === 1 ? 'card' : 'cards'}</Text>
          <Text style={[st.bannerBig, { color: k.suit % 2 ? C.red : C.text }]}>{SUITS[k.suit]} {SUIT_NAMES[k.suit]}</Text>
        </View>
      );
      if(phase === 'bid'){
        const turn = order.find(p => !filled(bid, p.id));
        ok = allBid && !hooked;
        note = !allBid ? 'Enter everyone\'s bid. Dealer bids last.' : hooked ? `${dealer?.name} (dealer) can't bid ${num(bid[dealer!.id])}: bids can't add up to ${k.cards}` : '';
        body = <>
          {banner}
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <Text style={{ color: hooked ? C.red : C.muted, fontSize: 13 }}>
              Step 1 of 2 · Bids {bids} of {k.cards}{allBid ? (bids > k.cards ? ' · overbid' : bids < k.cards ? ' · underbid' : '') : ''}
            </Text>
            <Pressable onPress={() => { tap(); setTimerEdit(!timerEdit); }} hitSlop={8} style={st.timerChip}>
              <Text style={{ color: g.s.timer ? C.gold2 : C.muted, fontWeight: '800', fontSize: 12 }}>⏱ {timerLabel(g.s.timer)} ▾</Text>
            </Pressable>
          </View>
          {timerEdit && <View style={[st.kRow, { gap: 6 }]}>
            <Text style={{ color: C.text, fontWeight: '800' }}>Bid timer</Text>
            <TimerPick value={g.s.timer} onChange={v => setSettings(g.id, { timer: v })} />
          </View>}
          {order.map((p, i) => {
            const isD = dealer?.id === p.id;
            // what the dealer can't say
            const rest = order.slice(0, -1).every(q => filled(bid, q.id)) ? k.cards - order.slice(0, -1).reduce((a, q) => a + num(bid[q.id]), 0) : -1;
            return (
              <View key={p.id} style={[st.kRow, { flexDirection: 'row', alignItems: 'center', gap: 10 }, !!g.s.timer && turn?.id === p.id && { borderColor: clock.left <= 5 ? C.red : C.gold, borderWidth: 1.5 }]}>
                <Text style={{ color: C.muted, width: 14, fontWeight: '800' }}>{i + 1}</Text>
                <Avatar name={p.name} color={p.color} size={30} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{p.name}</Text>
                  {!!g.s.timer && turn?.id === p.id && clock.who === p.id && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                      <View style={{ width: `${Math.max(0, clock.left) / g.s.timer * 100}%`, height: 5, backgroundColor: clock.left <= 5 ? C.red : C.gold }} />
                    </View>
                    <Text style={{ color: clock.left <= 5 ? C.red : C.gold, fontWeight: '900', fontSize: 12, width: 34, textAlign: 'right' }}>{clock.left > 0 ? `${clock.left}s` : 'Time!'}</Text>
                  </View>}
                  {isD && <Text style={{ color: g.s.hook && rest >= 0 && rest <= k.cards ? C.gold : C.muted, fontSize: 11 }}>{g.s.hook && rest >= 0 && rest <= k.cards ? `Dealer · can't say ${rest}` : 'Dealer · bids last'}</Text>}
                </View>
                <NumBox value={bid[p.id] ?? ''} onChange={x => setBid({ ...bid, [p.id]: x })} min={0} max={k.cards} width={44} />
              </View>
            );
          })}
        </>;
        save = () => { onBids?.(Object.fromEntries(g.players.map(p => [p.id, num(bid[p.id])]))); };
        break;
      }
      // step 2: what each player made, against the saved bids
      const tricks = g.players.reduce((a, p) => a + num(got[p.id]), 0);
      const allGot = g.players.every(p => filled(got, p.id));
      const empty = g.players.filter(p => !filled(got, p.id));
      const left = k.cards - tricks;
      ok = allGot && tricks === k.cards;
      note = left < 0 ? `Too many tricks: ${tricks} of ${k.cards}` : !allGot ? `Tap ✓ Made, or set the tricks · ${left} ${left === 1 ? 'trick' : 'tricks'} left` : tricks !== k.cards ? `Tricks must add up to ${k.cards} (now ${tricks})` : '';
      body = <>
        {banner}
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <Text style={{ color: C.muted, fontSize: 13 }}>Step 2 of 2 · Bids {bids} of {k.cards}</Text>
          <Pressable onPress={() => { tap(); setPhase('bid'); }} hitSlop={8}><Text style={{ color: C.gold, fontWeight: '700', fontSize: 13 }}>✎ Edit bids</Text></Pressable>
        </View>
        {order.map(p => {
          const has = filled(got, p.id);
          const bd = num(bid[p.id]);
          const hit = has && num(got[p.id]) === bd;
          const pts = has ? kachufulScore(bd, num(got[p.id]), g.s.scoring) : 0;
          const auto = !has && empty.length === 1 && left >= 0 ? left : -1;
          return (
            <View key={p.id} style={[st.kRow, hit && { borderColor: 'rgba(76,211,155,0.5)' }, has && !hit && { borderColor: 'rgba(240,96,96,0.45)' }]}>
              <View style={[st.prow, { marginBottom: 10 }]}>
                <Avatar name={p.name} color={p.color} size={26} />
                <Text style={{ color: C.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>{p.name}</Text>
                {dealer?.id === p.id && <Text style={st.dTag}>DEALER</Text>}
                <Text style={st.bidChip}>BID {bd}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pressable onPress={() => { tap(); setGot({ ...got, [p.id]: hit ? '' : String(bd) }); }} style={[st.madeBtn, hit && st.madeOn]}>
                  <Text style={{ color: hit ? C.ink : C.green, fontWeight: '900', fontSize: 14 }}>{hit ? '✓ Made it' : '✓ Made'}</Text>
                </Pressable>
                {auto >= 0 && auto !== bd
                  ? <Pressable onPress={() => { tap(); setGot({ ...got, [p.id]: String(auto) }); }} style={st.restBtn}><Text style={{ color: C.gold, fontWeight: '800', fontSize: 13 }}>Got {auto}</Text></Pressable>
                  : <View style={{ flex: 1 }} />}
                <NumBox value={got[p.id] ?? ''} onChange={x => setGot({ ...got, [p.id]: x })} min={0} max={k.cards} width={40} compact />
              </View>
              {has && <Text style={{ color: pts > 0 ? C.green : pts < 0 ? C.red : C.muted, fontWeight: '800', fontSize: 13, marginTop: 8, textAlign: 'right' }}>
                {hit ? 'Exact · ' : `Made ${num(got[p.id])} · ${Math.abs(num(got[p.id]) - bd)} off · `}{signed(pts)}
              </Text>}
            </View>
          );
        })}
      </>;
      save = () => onSave({ bid: Object.fromEntries(g.players.map(p => [p.id, num(bid[p.id])])), got: Object.fromEntries(g.players.map(p => [p.id, num(got[p.id])])) });
      break;
    }
    case 'targets': {
      const tricks = g.players.reduce((a, p) => a + num(v[p.id]), 0);
      note = tricks !== 10 ? `Tricks add up to 10 (now ${tricks})` : '';
      body = g.players.map(p => (
        <View key={p.id} style={{ marginBottom: 12 }}>
          <PRow p={p} sub={`Target ${targetOf(g, p.id, ri)}`}><NumBox value={v[p.id] ?? ''} onChange={x => setV({ ...v, [p.id]: x })} min={0} max={10} /></PRow>
        </View>
      ));
      save = () => onSave({ got: Object.fromEntries(g.players.map(p => [p.id, num(v[p.id])])) });
      break;
    }
    case 'kaliteeri': {
      ok = !!w && num(b) > 0;
      body = <>
        <Label>Who won the bid?</Label>
        <PlayerPick value={w} list={active} onPick={id => { setW(id); setPartners(partners.filter(x => x !== id)); }} />
        <Label style={{ marginTop: 16 }}>Bid</Label>
        <NumBox value={b} onChange={setB} step={5} min={0} max={500} width={80} big />
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {[150, 175, 200, 225, 250].map(x => <Ghost key={x} small title={String(x)} active={b === String(x)} onPress={() => setB(String(x))} />)}
        </View>
        {!!w && <>
          <Label style={{ marginTop: 16 }}>Partners (called cards)</Label>
          <PlayerPick multi value={partners} list={active.filter(p => p.id !== w)} onPick={id => setPartners(partners.includes(id) ? partners.filter(x => x !== id) : [...partners, id])} />
        </>}
        <Label style={{ marginTop: 16 }}>Result</Label>
        <Segs value={made ? 'y' : 'n'} options={[{ v: 'y', t: '✅ Made the bid' }, { v: 'n', t: '❌ Failed' }]} onChange={x => setMade(x === 'y')} />
      </>;
      save = () => onSave({ by: w, bid: num(b), partners, made });
      break;
    }
    case 'teampoints':
      body = <>
        {[0, 1].map(i => (
          <View key={i} style={[st.prow, { marginBottom: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: i ? '#6fb7ff' : C.gold, fontWeight: '800', fontSize: 16 }}>{tn(i)}</Text>
              <Text style={{ color: C.muted, fontSize: 12 }} numberOfLines={1}>{team(i).map(id => g.players.find(p => p.id === id)?.name).join(' & ')}</Text>
            </View>
            <NumBox value={t[i]} onChange={x => { const n2 = [...t] as [string, string]; n2[i] = x; setT(n2); }} step={def.id === 'literature' ? 1 : 5} min={0} width={70} />
          </View>
        ))}
      </>;
      if(def.id === 'literature' && num(t[0]) + num(t[1]) > 9) note = 'There are only 8 sets (9 with jokers)';
      save = () => onSave({ t: [num(t[0]), num(t[1])] });
      break;
    case 'hands':
      ok = tm >= 0;
      body = <>
        <TeamPick g={g} tm={tm} setTm={setTm} label="Who won the hand?" />
        <Label style={{ marginTop: 16 }}>How</Label>
        <Segs value={type} options={(def.types || []).map(x => ({ v: x.k, t: def.id === 'mendikot' && x.k === 'mendi' ? `Mendikot (all ${4 * (g.s.decks || 1)} tens)` : x.label }))} onChange={x => setType(String(x))} />
      </>;
      save = () => onSave({ team: tm, type });
      break;
    case 'twentynine':
      ok = tm >= 0 && num(b) >= 16 && num(b) <= 28;
      body = <>
        <TeamPick g={g} tm={tm} setTm={setTm} label="Bidding team" />
        <Label style={{ marginTop: 16 }}>Bid</Label>
        <NumBox value={b} onChange={setB} min={16} max={28} big />
        <Label style={{ marginTop: 16 }}>Result</Label>
        <Segs value={made ? 'y' : 'n'} options={[{ v: 'y', t: '✅ Made it' }, { v: 'n', t: '❌ Failed' }]} onChange={x => setMade(x === 'y')} />
        <Label style={{ marginTop: 16 }}>Doubled?</Label>
        <Segs value={mult} options={[{ v: 1, t: 'No' }, { v: 2, t: 'Double ×2' }, { v: 4, t: 'Redouble ×4' }]} onChange={x => setMult(Number(x))} />
      </>;
      if(tm >= 0) note = `${tn(tm)} ${made ? '+' : '−'}${mult}`;
      save = () => onSave({ team: tm, bid: num(b), made, mult });
      break;
    case 'stones':
      ok = tm >= 0 && num(n) > 0;
      body = <>
        <TeamPick g={g} tm={tm} setTm={setTm} label="Which team loses stones?" />
        <Label style={{ marginTop: 16 }}>How many stones</Label>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <NumBox value={n} onChange={setN} min={1} max={20} big />
          {[1, 2, 3, 4].map(x => <Ghost key={x} small title={String(x)} active={n === String(x)} onPress={() => setN(String(x))} />)}
        </View>
      </>;
      save = () => onSave({ team: tm, n: num(n) });
      break;
    case 'pick':
      ok = false;
      body = <>
        <Label>{g.s.mode === 'win' ? 'Who won this hand?' : def.id === 'gulamchor' ? 'Who is the Chor?' : 'Who lost this hand?'}</Label>
        <View style={st.pickWrap}>
          {active.map(p => (
            <Pressable key={p.id} onPress={() => { tap(); onSave({ p: p.id }); }} style={({ pressed }) => [st.bigPick, pressed && { borderColor: C.gold, backgroundColor: 'rgba(232,195,106,0.16)' }]}>
              <Avatar name={p.name} color={p.color} size={44} />
              <Text style={{ color: C.text, fontWeight: '800', fontSize: 15, marginTop: 8 }} numberOfLines={1}>{p.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 10, textAlign: 'center' }}>Tap a name to save the round.</Text>
      </>;
      break;
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={title}
      footer={def.kind === 'pick' ? undefined : <>
        {!!note && <Text style={{ color: ok ? C.muted : C.red, fontSize: 13, textAlign: 'center', marginBottom: 8 }}>{note}</Text>}
        <Btn title={def.kind === 'kachuful' && phase === 'bid' ? 'Save bids · play the hand' : `Save round ${ri + 1}`} onPress={save} disabled={!ok} />
      </>}>
      {body}
    </Sheet>
  );
}

type P = Game['players'][0];
function PlayerPick({ value, onPick, list, multi }: { value: string | string[]; onPick(id: string): void; list: P[]; multi?: boolean }){
  return (
    <View style={st.pickWrap}>
      {list.map(p => {
        const on = multi ? (value as string[]).includes(p.id) : value === p.id;
        return (
          <Pressable key={p.id} onPress={() => { tap(); onPick(p.id); }} style={[st.pick, on && { borderColor: C.gold, backgroundColor: 'rgba(232,195,106,0.16)' }]}>
            <Avatar name={p.name} color={p.color} size={26} />
            <Text style={{ color: on ? C.gold2 : C.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{p.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
function TeamPick({ g, tm, setTm, label = 'Which team?' }: { g: Game; tm: number; setTm(i: number): void; label?: string }){
  const tn = (i: number) => g.teamNames?.[i] || (i ? 'Team B' : 'Team A');
  return (
    <View>
      <Label>{label}</Label>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[0, 1].map(i => (
          <Pressable key={i} onPress={() => { tap(); setTm(i); }} style={[st.teamBtn, tm === i && { borderColor: i ? '#6fb7ff' : C.gold, backgroundColor: i ? 'rgba(111,183,255,0.14)' : 'rgba(232,195,106,0.16)' }]}>
            <Text style={{ color: i ? '#6fb7ff' : C.gold, fontWeight: '800', fontSize: 16 }}>{tn(i)}</Text>
            <Text style={{ color: C.muted, fontSize: 12, marginTop: 3 }} numberOfLines={2}>{(g.teams?.[i] || []).map(id => g.players.find(p => p.id === id)?.name).join(' & ')}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
function PRow({ p, children, sub }: { p: P; children: React.ReactNode; sub?: string }){
  return (
    <View style={st.prow}>
      <Avatar name={p.name} color={p.color} size={30} />
      <View style={{ flex: 1, minWidth: 70 }}>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>{p.name}</Text>
        {!!sub && <Text style={{ color: C.muted, fontSize: 11 }}>{sub}</Text>}
      </View>
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  prow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 7, paddingRight: 12, borderRadius: 99, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, maxWidth: '100%' },
  bigPick: { width: '30%', flexGrow: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  teamBtn: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card },
  banner: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', padding: 14, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.25)', marginBottom: 10 },
  bannerBig: { color: C.text, fontSize: 22, fontWeight: '800' },
  kRow: { padding: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, marginBottom: 10 },
  dTag: { color: C.ink, backgroundColor: C.gold, fontSize: 9, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  timerChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(232,195,106,0.4)' },
  bidChip: { color: C.gold2, backgroundColor: 'rgba(232,195,106,0.16)', borderWidth: 1, borderColor: 'rgba(232,195,106,0.45)', fontSize: 13, fontWeight: '900', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  madeBtn: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(76,211,155,0.6)', backgroundColor: 'rgba(76,211,155,0.08)' },
  madeOn: { backgroundColor: C.green, borderColor: C.green },
  restBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(232,195,106,0.45)' },
  colH: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
});
