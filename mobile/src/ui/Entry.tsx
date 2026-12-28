// The "add a round" sheet. One form per kind of scoring.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Game, Round, dealerOf, kachufulRound, playedRounds, signed, standings, targetOf } from '../lib/score';
import { gameById, kachufulScore, SUITS, SUIT_NAMES } from '../lib/games';
import { Avatar, Btn, Ghost, Label, NumBox, Segs, Sheet } from './kit';
import { C, tap } from './theme';

type Props = { g: Game; visible: boolean; onClose(): void; onSave(r: Omit<Round, 'at'>): void };

// Kachuful bids survive closing the sheet (bids are made before the hand is played)
const drafts: Record<string, { bid: Record<string, string>; got: Record<string, string>; round: number }> = {};

export function Entry({ g, visible, onClose, onSave }: Props){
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

  useEffect(() => {
    if(!visible) return;
    setV({}); setW(''); setTm(-1); setType('win'); setMade(true); setMult(1); setN('1'); setPartners([]); setT(['', '']);
    setB(def.kind === 'twentynine' ? '16' : def.kind === 'kaliteeri' ? '150' : '');
    const d = drafts[g.id];
    if(def.kind === 'kachuful' && d && d.round === ri){ setBid(d.bid); setGot(d.got); }
    else { setBid({}); setGot({}); }
  }, [visible]);
  useEffect(() => { if(def.kind === 'kachuful' && visible) drafts[g.id] = { bid, got, round: ri }; }, [bid, got]);

  const num = (x?: string) => Number(x) || 0;
  let body: React.ReactNode = null, ok = true, note = '', save = () => {};
  const title = `Round ${ri + 1}`;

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
      const bids = g.players.reduce((a, p) => a + num(bid[p.id]), 0);
      const tricks = g.players.reduce((a, p) => a + num(got[p.id]), 0);
      const allBid = g.players.every(p => bid[p.id] !== undefined && bid[p.id] !== '');
      ok = allBid && tricks === k.cards;
      note = !allBid ? 'Enter everyone\'s bid' : tricks !== k.cards ? `Tricks must add up to ${k.cards} (now ${tricks})` : '';
      const dealer = dealerOf(g, ri);
      body = <>
        <View style={st.banner}>
          <Text style={st.bannerBig}>{k.cards} {k.cards === 1 ? 'card' : 'cards'}</Text>
          <Text style={[st.bannerBig, { color: k.suit % 2 ? C.red : C.text }]}>{SUITS[k.suit]} {SUIT_NAMES[k.suit]}</Text>
        </View>
        <Text style={{ color: g.s.hook && allBid && bids === k.cards ? C.red : C.muted, fontSize: 13, marginBottom: 12, textAlign: 'center' }}>
          Bids {bids} of {k.cards}{g.s.hook && allBid && bids === k.cards ? ` — ${dealer?.name} (dealer) can't make it ${k.cards}` : bids > k.cards ? ' · overbid' : bids < k.cards ? ' · underbid' : ''}
        </Text>
        {g.players.map(p => {
          const both = bid[p.id] !== undefined && bid[p.id] !== '' && got[p.id] !== undefined && got[p.id] !== '';
          const hit = both && num(bid[p.id]) === num(got[p.id]);
          const pts = both ? kachufulScore(num(bid[p.id]), num(got[p.id]), g.s.scoring) : 0;
          return (
            <View key={p.id} style={[st.kRow, hit && { borderColor: 'rgba(76,211,155,0.5)' }, both && !hit && pts < 0 && { borderColor: 'rgba(240,96,96,0.45)' }]}>
              <View style={[st.prow, { marginBottom: 8 }]}>
                <Avatar name={p.name} color={p.color} size={26} />
                <Text style={{ color: C.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>{p.name}</Text>
                {dealer?.id === p.id && <Text style={st.dTag}>DEALER</Text>}
                {both && <Text style={{ color: pts > 0 ? C.green : pts < 0 ? C.red : C.muted, fontWeight: '800', fontSize: 13 }}>{hit ? '✓ ' : ''}{signed(pts)}</Text>}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={st.colH}>BID</Text><NumBox value={bid[p.id] ?? ''} onChange={x => setBid({ ...bid, [p.id]: x })} min={0} max={k.cards} width={40} compact /></View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={st.colH}>MADE</Text><NumBox value={got[p.id] ?? ''} onChange={x => setGot({ ...got, [p.id]: x })} min={0} max={k.cards} width={40} compact /></View>
              </View>
            </View>
          );
        })}
      </>;
      save = () => { onSave({ bid: Object.fromEntries(g.players.map(p => [p.id, num(bid[p.id])])), got: Object.fromEntries(g.players.map(p => [p.id, num(got[p.id])])) }); delete drafts[g.id]; };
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
        <Segs value={type} options={(def.types || []).map(x => ({ v: x.k, t: x.label }))} onChange={x => setType(String(x))} />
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
        <Btn title={`Save round ${ri + 1}`} onPress={save} disabled={!ok} />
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
  colH: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
});
