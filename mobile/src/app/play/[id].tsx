import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, LayoutAnimation, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { useApp } from '../../lib/store';
import { gameById, SUITS, SUIT_NAMES } from '../../lib/games';
import { Game, Side, dealerOf, fmt, kachufulRound, playedRounds, roundDeltas, signed, standings, summaryText, targetOf, sidesOf } from '../../lib/score';
import { gameLink } from '../../lib/share';
import { Avatar, Bg, Btn, Card, Confetti, Ghost, Label, Segs, Sheet, TopBar, s as ks, useToast } from '../../ui/kit';
import { Entry } from '../../ui/Entry';
import { C, SERIF, tap, thud, yay } from '../../ui/theme';
import { win as winSound } from '../../lib/fx';

const ANIM = { duration: 380, update: { type: LayoutAnimation.Types.spring, springDamping: 0.75 }, create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity }, delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity } };

export default function Play(){
  const { id } = useLocalSearchParams<{ id: string }>();
  const g = useApp(s => s.games.find(x => x.id === id));
  if(!g) return <Bg><TopBar title="Game not found" /><Text style={{ color: C.muted, padding: 20 }}>This game was deleted.</Text></Bg>;
  return <Board g={g} />;
}

function Board({ g }: { g: Game }){
  const app = useApp();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const def = gameById(g.def);
  const st = useMemo(() => standings(g), [g]);
  const [tab, setTab] = useState<'board' | 'rounds' | 'chart'>('board');
  const [entry, setEntry] = useState(false);
  const [menu, setMenu] = useState(false);
  const [rules, setRules] = useState(false);
  const [party, setParty] = useState(false);
  const [burst, setBurst] = useState(0);
  const wasOver = useRef(st.over);
  const ri = playedRounds(g);
  const bidsIn = def.kind === 'kachuful' && g.pending?.r === ri ? g.pending.bid : null;
  const outSet = new Set(st.sides.filter(x => x.out).map(x => x.id));
  let dealer = dealerOf(g, ri);
  for(let k = 1; dealer && outSet.has(dealer.id) && k <= g.players.length; k++) dealer = dealerOf(g, ri + k);

  useEffect(() => {
    if(st.over && !wasOver.current && !g.ended){ setParty(true); setBurst(b => b + 1); yay(); winSound(); }
    wasOver.current = st.over;
  }, [st.over]);

  function save(r: any){
    LayoutAnimation.configureNext(ANIM);
    app.addRound(g.id, r);
    setEntry(false); thud();
    toast(`Round ${ri + 1} saved`);
  }
  function undo(){
    if(!g.rounds.length && !g.pending) return;
    LayoutAnimation.configureNext(ANIM);
    const was = !!g.pending; app.undo(g.id); setMenu(false); toast(was ? 'Bids cleared' : 'Last round removed');
  }
  async function shareLink(){
    const url = gameLink(g);
    setMenu(false);
    try{
      if(Platform.OS === 'web' && !(navigator as any).share){ await Clipboard.setStringAsync(url); toast('Link copied'); return; }
      await Share.share({ message: `${def.emoji} ${g.title} — live scores\n${url}`, url, title: g.title });
    }catch(e){}
  }
  async function shareText(){
    setMenu(false);
    try{ await Share.share({ message: summaryText(g) }); }catch(e){ await Clipboard.setStringAsync(summaryText(g)); toast('Copied'); }
  }
  function confirm(msg: string, yes: string, go: () => void){
    if(Platform.OS === 'web'){ if(window.confirm(msg)) go(); return; }
    Alert.alert(msg, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: yes, style: 'destructive', onPress: go }]);
  }

  let sub = `Round ${ri + (st.over ? 0 : 1)}`;
  if(def.kind === 'kachuful'){ const k = kachufulRound(g, ri); sub = st.over ? `${k.total} rounds played` : `Round ${ri + 1} of ${k.total} · ${k.cards} cards · ${SUITS[k.suit]} ${SUIT_NAMES[k.suit]}`; }
  else if(g.s.rounds && (def.kind === 'points' || def.kind === 'pot')) sub = `${st.over ? 'Played' : 'Round ' + (ri + 1) + ' of'} ${g.s.rounds}`;
  if(dealer && !st.over && !def.teams) sub += ` · ${dealer.name} deals`;

  const winnerSide = st.sides.find(x => x.id === st.winner);
  const loserSide = st.sides.find(x => x.id === st.loser);
  const low = def.kind === 'points' ? !!g.s.low : def.kind === 'pick' ? g.s.mode !== 'win' : false;

  return (
    <Bg>
      <TopBar title={g.title} sub={sub} right={
        <Pressable onPress={() => { tap(); setMenu(true); }} style={ks.iconBtn} accessibilityLabel="Game menu"><Text style={{ color: C.text, fontSize: 20, marginTop: -6 }}>⋯</Text></Pressable>
      } />
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <Segs value={tab} options={[{ v: 'board', t: '🏆 Board' }, { v: 'rounds', t: '📋 Rounds' }, { v: 'chart', t: '📈 Chart' }]} onChange={v => setTab(v)} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: ins.bottom + 110, gap: 10 }}>
        {st.over && (winnerSide || loserSide) && (
          <Pressable onPress={() => { setParty(true); setBurst(b => b + 1); }} style={st2.winBanner}>
            <Text style={{ fontSize: 30 }}>{loserSide && !winnerSide ? '🫏' : '🏆'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '900', fontSize: 18 }} numberOfLines={1}>{st.headline || `${winnerSide?.name} ${winnerSide?.members ? 'win' : 'wins'}!`}</Text>
              <Text style={{ color: '#4a3a10', fontSize: 12 }}>Game over · tap to celebrate again</Text>
            </View>
          </Pressable>
        )}

        {tab === 'board' && <>
          {def.kind === 'targets' && !st.over && (
            <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {g.players.map(p => <Text key={p.id} style={{ color: C.text, fontSize: 13 }}>{p.name}: <Text style={{ color: C.gold, fontWeight: '800' }}>{targetOf(g, p.id, ri)}</Text></Text>)}
            </Card>
          )}
          {st.sides.map((x, i) => <Row key={x.id} x={x} bid={bidsIn ? bidsIn[x.id] : undefined} first={i === 0 && st.played > 0} low={low} dealer={!def.teams && dealer?.id === x.id && !st.over} unit={g.s.unit} over={st.over} winner={st.winner === x.id} loser={st.loser === x.id}
            onRejoin={def.id.startsWith('pool') && x.out && !st.over ? () => confirm(`Let ${x.name} rejoin?`, 'Rejoin', () => { LayoutAnimation.configureNext(ANIM); app.rejoin(g.id, x.id); toast(`${x.name} is back in`); }) : undefined} />)}
          {st.played === 0 && !bidsIn && <Text style={{ color: C.muted, textAlign: 'center', marginTop: 10 }}>{def.kind === 'kachuful' ? 'Tap “Take bids” before the hand is played.' : 'Play the first hand, then tap “Add round”.'}</Text>}
          {!!bidsIn && <Text style={{ color: C.muted, textAlign: 'center', marginTop: 4, fontSize: 13 }}>Bids are in. Play the hand, then tap “Tricks made”.</Text>}
        </>}

        {tab === 'rounds' && <Grid g={g} onDelete={i => confirm(`Delete round ${g.rounds.slice(0, i + 1).filter(r => !r.adj).length}?`, 'Delete', () => { LayoutAnimation.configureNext(ANIM); app.removeRound(g.id, i); })} />}
        {tab === 'chart' && <Chart g={g} />}
      </ScrollView>

      <View style={[st2.foot, { paddingBottom: ins.bottom + 12 }]}>
        {st.over
          ? <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn title="Rematch" icon="🔁" style={{ flex: 1 }} onPress={() => { const nid = app.rematch(g.id); router.replace({ pathname: '/play/[id]', params: { id: nid } }); }} />
              <Ghost title="Share" onPress={shareText} style={{ paddingHorizontal: 20 }} />
            </View>
          : <View style={{ flexDirection: 'row', gap: 10 }}>
              {(g.rounds.length > 0 || !!bidsIn) && <Ghost title="↶ Undo" onPress={undo} style={{ paddingHorizontal: 16 }} />}
              <Btn title={def.kind === 'kachuful' ? (bidsIn ? `Tricks made · round ${ri + 1}` : `Take bids · round ${ri + 1}`) : `Add round ${ri + 1}`} icon={def.kind === 'kachuful' ? (bidsIn ? '✓' : '✋') : '＋'} style={{ flex: 1 }} onPress={() => setEntry(true)} />
            </View>}
      </View>

      <Entry g={g} visible={entry} onClose={() => setEntry(false)} onSave={save} onBids={b => { LayoutAnimation.configureNext(ANIM); app.setBids(g.id, ri, b); setEntry(false); tap(); toast('Bids saved · play the hand'); }} />

      <Sheet visible={menu} onClose={() => setMenu(false)} title={g.title}>
        <View style={{ gap: 10 }}>
          <Ghost title="🔗  Share live score link" onPress={shareLink} />
          <Ghost title="💬  Share result as text" onPress={shareText} />
          <Ghost title="📖  How scoring works" onPress={() => { setMenu(false); setRules(true); }} />
          {g.rounds.length > 0 && <Ghost title="↶  Undo last round" onPress={undo} />}
          {st.over
            ? (g.ended ? <Ghost title="▶️  Continue this game" onPress={() => { app.reopen(g.id); setMenu(false); }} /> : null)
            : <Ghost title="🏁  End game now" onPress={() => { app.end(g.id); setMenu(false); setParty(true); setBurst(b => b + 1); yay(); }} />}
          <Ghost title="🔁  Rematch with same players" onPress={() => { setMenu(false); const nid = app.rematch(g.id); router.replace({ pathname: '/play/[id]', params: { id: nid } }); }} />
          <Ghost danger title="Delete game" onPress={() => confirm('Delete this game?', 'Delete', () => { setMenu(false); app.remove(g.id); router.replace('/'); })} />
        </View>
      </Sheet>

      <Sheet visible={rules} onClose={() => setRules(false)} title={`${def.emoji} ${def.name}`}>
        <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>{def.blurb}</Text>
        <Text style={{ color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 10 }}>{def.how}</Text>
        {!!g.s.limit && <Text style={{ color: C.gold, fontSize: 14, marginTop: 10 }}>This game: {def.kind === 'points' && g.s.onLimit === 'eliminate' ? `out at ${g.s.limit}` : def.kind === 'teampoints' && g.s.lead ? `win by a lead of ${g.s.limit}` : `ends at ${g.s.limit}`}{g.s.unit ? ' ' + g.s.unit : ''}.</Text>}
      </Sheet>

      <Modal visible={party} transparent animationType="fade" onRequestClose={() => setParty(false)} statusBarTranslucent>
        <Pressable style={st2.overlay} onPress={() => setParty(false)}>
          <View style={st2.party}>
            <Text style={{ fontSize: 54, textAlign: 'center' }}>{loserSide && !winnerSide ? '🫏' : '🏆'}</Text>
            <Text style={{ color: C.gold2, fontSize: 13, fontWeight: '800', letterSpacing: 1.5, textAlign: 'center', marginTop: 4 }}>GAME OVER</Text>
            <Text style={{ color: C.text, fontSize: 30, fontWeight: '900', textAlign: 'center', marginTop: 6, fontFamily: SERIF }} numberOfLines={2}>
              {st.headline || (winnerSide ? `${winnerSide.name} ${winnerSide.members ? 'win' : 'wins'}!` : 'Well played!')}
            </Text>
            <View style={{ marginTop: 14, gap: 6 }}>
              {st.sides.slice(0, 5).map((x, i) => (
                <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ width: 26, fontSize: 16 }}>{['🥇', '🥈', '🥉'][i] || ''}</Text>
                  <Text style={{ color: C.text, flex: 1, fontSize: 15 }} numberOfLines={1}>{x.name}</Text>
                  <Text style={{ color: C.gold2, fontWeight: '800', fontSize: 15 }}>{x.letters ?? fmt(x.total)}</Text>
                </View>
              ))}
            </View>
            <View style={{ gap: 8, marginTop: 18 }}>
              <Btn title="Share result" icon="💬" onPress={() => { setParty(false); shareText(); }} />
              <Ghost title="Close" onPress={() => setParty(false)} />
            </View>
          </View>
        </Pressable>
        <Confetti run={burst} />
      </Modal>
    </Bg>
  );
}

function Row({ x, first, low, dealer, unit, over, winner, loser, onRejoin, bid }: { x: Side; first: boolean; low: boolean; dealer: boolean; unit?: string; over: boolean; winner: boolean; loser: boolean; onRejoin?: () => void; bid?: number }){
  const pop = useRef(new Animated.Value(1)).current;
  const prev = useRef(x.total);
  useEffect(() => {
    if(prev.current !== x.total){
      pop.setValue(1.25);
      Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }).start();
      prev.current = x.total;
    }
  }, [x.total]);
  const good = x.last === undefined || x.last === 0 ? null : (x.last > 0) !== low;
  const danger = x.progress !== undefined && !x.out && x.progress >= 0.75 && low;
  return (
    <View style={[st2.row, first && !x.out && st2.lead, x.out && { opacity: 0.5 }, loser && { borderColor: C.red }]}>
      <Text style={[st2.rank, first && !x.out && { color: C.gold }]}>{x.out ? '–' : x.rank}</Text>
      {x.members
        ? <View style={[st2.teamDot, { backgroundColor: x.color }]}><Text style={{ color: C.ink, fontWeight: '900' }}>{x.name.trim()[0]?.toUpperCase()}</Text></View>
        : <Avatar name={x.name} color={x.color} size={38} />}
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={st2.name} numberOfLines={1}>{x.name}</Text>
          {first && !x.out && <Text style={{ fontSize: 15 }}>{over && winner ? '🏆' : '👑'}</Text>}
          {dealer && <Text style={st2.dealer}>DEALS</Text>}
          {bid !== undefined && <Text style={st2.bidTag}>BID {bid}</Text>}
          {x.out && <Text style={st2.outTag}>OUT</Text>}
        </View>
        {!!x.sub && <Text style={{ color: C.muted, fontSize: 12 }} numberOfLines={1}>{x.sub}</Text>}
        {x.progress !== undefined && (
          <View style={st2.bar}><View style={[st2.barIn, { width: `${Math.round(x.progress * 100)}%`, backgroundColor: danger ? C.red : x.members ? x.color : C.gold }]} /></View>
        )}
        {!!onRejoin && <Pressable onPress={onRejoin}><Text style={{ color: C.gold, fontWeight: '700', fontSize: 13, marginTop: 2 }}>↩ Rejoin</Text></Pressable>}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {x.letters !== undefined
          ? <Animated.Text style={[st2.total, { letterSpacing: 2, transform: [{ scale: pop }] }]}>{x.letters || '·'}</Animated.Text>
          : <Animated.Text style={[st2.total, { transform: [{ scale: pop }] }]}>{fmt(x.total)}</Animated.Text>}
        {x.last !== undefined && x.last !== 0 && x.letters === undefined && (
          <Text style={[st2.delta, { color: good ? C.green : C.red, backgroundColor: good ? 'rgba(76,211,155,0.14)' : 'rgba(255,122,107,0.14)' }]}>{signed(x.last)}</Text>
        )}
        {x.letters !== undefined && <Text style={{ color: C.muted, fontSize: 11 }}>{x.total} {x.total === 1 ? 'time' : 'times'}</Text>}
      </View>
    </View>
  );
}

function Grid({ g, onDelete }: { g: Game; onDelete(i: number): void }){
  const sides = sidesOf(g);
  const def = gameById(g.def);
  const st = standings(g);
  if(!g.rounds.length) return <Text style={{ color: C.muted, textAlign: 'center', marginTop: 20 }}>No rounds yet.</Text>;
  let ri = 0;
  const rows = g.rounds.map((r, i) => {
    const d = roundDeltas(g, r, ri);
    const label = r.adj ? 'Rejoin' : String(++ri);
    let extra = '';
    if(def.kind === 'kachuful' && !r.adj){ const k = kachufulRound(g, ri - 1); extra = `${k.cards}${SUITS[k.suit]}`; }
    if(def.kind === 'twentynine') extra = `${r.bid}${r.mult > 1 ? '×' + r.mult : ''}`;
    if(def.kind === 'kaliteeri') extra = String(r.bid);
    return { i, label, extra, d, r };
  });
  const W = Math.max(64, Math.min(96, 300 / sides.length));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={[st2.gRow, { borderBottomColor: C.line }]}>
          <Text style={[st2.gCell, { width: 56, textAlign: 'left', color: C.muted }]}>#</Text>
          {sides.map(x => <Text key={x.id} style={[st2.gCell, { width: W, color: x.color, fontWeight: '800' }]} numberOfLines={1}>{x.name}</Text>)}
        </View>
        {rows.map(row => (
          <Pressable key={row.i} onLongPress={() => onDelete(row.i)} delayLongPress={350} style={({ pressed }) => [st2.gRow, pressed && { backgroundColor: C.card2 }]}>
            <View style={{ width: 56 }}>
              <Text style={[st2.gCell, { textAlign: 'left', width: 56, color: C.text, fontWeight: '700' }]}>{row.label}</Text>
              {!!row.extra && <Text style={{ color: C.muted, fontSize: 10 }}>{row.extra}</Text>}
            </View>
            {sides.map(x => {
              const v = row.d[x.id] || 0;
              let txt = v === 0 ? '·' : def.kind === 'pick' ? '●' : signed(v);
              if(def.kind === 'kachuful' && !row.r.adj){ const bid = row.r.bid?.[x.id], got = row.r.got?.[x.id]; txt = `${v || 0}`; return (
                <View key={x.id} style={{ width: W, alignItems: 'center' }}>
                  <Text style={[st2.gCell, { width: W, color: bid === got ? C.green : C.muted }]}>{txt}</Text>
                  <Text style={{ color: C.muted, fontSize: 10 }}>{bid}/{got}</Text>
                </View>); }
              return <Text key={x.id} style={[st2.gCell, { width: W, color: v === 0 ? C.muted : C.text }]}>{txt}</Text>;
            })}
          </Pressable>
        ))}
        <View style={[st2.gRow, { borderTopWidth: 1, borderTopColor: C.gold, borderBottomWidth: 0 }]}>
          <Text style={[st2.gCell, { width: 56, textAlign: 'left', color: C.gold, fontWeight: '800' }]}>Total</Text>
          {sides.map(x => { const s = st.sides.find(y => y.id === x.id)!; return <Text key={x.id} style={[st2.gCell, { width: W, color: C.gold2, fontWeight: '900', fontSize: 16 }]}>{s.letters ?? fmt(s.total)}</Text>; })}
        </View>
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 10 }}>Long-press a round to delete it.</Text>
      </View>
    </ScrollView>
  );
}

function Chart({ g }: { g: Game }){
  const { width } = useWindowDimensions();
  const st = standings(g);
  const W = Math.min(width, 560) - 32, H = 260, P = 30;
  const n = Math.max(1, st.series[0]?.pts.length - 1 || 1);
  const all = st.series.flatMap(s => s.pts);
  let lo = Math.min(0, ...all), hi = Math.max(1, ...all);
  if(hi === lo) hi = lo + 1;
  const X = (i: number) => P + (i / n) * (W - 20 - P - 12);
  const Y = (v: number) => 10 + (1 - (v - lo) / (hi - lo)) * (H - 40);
  const names = Object.fromEntries(sidesOf(g).map(x => [x.id, x.name]));
  if(st.played === 0) return <Text style={{ color: C.muted, textAlign: 'center', marginTop: 20 }}>The chart appears after the first round.</Text>;
  return (
    <Card style={{ padding: 10 }}>
      <Svg width={W - 20} height={H}>
        {[lo, (lo + hi) / 2, hi].map((v, i) => (
          <React.Fragment key={i}>
            <Line x1={P} x2={W - 20} y1={Y(v)} y2={Y(v)} stroke="rgba(255,255,255,0.1)" strokeDasharray="4 4" />
            <SvgText x={P - 6} y={Y(v) + 4} fill={C.muted} fontSize={10} textAnchor="end">{Math.round(v)}</SvgText>
          </React.Fragment>
        ))}
        {g.s.limit && gameById(g.def).kind === 'points' ? <Line x1={P} x2={W - 20} y1={Y(g.s.limit)} y2={Y(g.s.limit)} stroke={C.red} strokeWidth={1.5} /> : null}
        {st.series.map(s => (
          <React.Fragment key={s.id}>
            <Polyline points={s.pts.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" />
            <Circle cx={X(s.pts.length - 1)} cy={Y(s.pts[s.pts.length - 1])} r={4} fill={s.color} />
          </React.Fragment>
        ))}
        <SvgText x={X(0)} y={H - 8} fill={C.muted} fontSize={10}>Start</SvgText>
        <SvgText x={X(n)} y={H - 8} fill={C.muted} fontSize={10} textAnchor="end">Round {st.played}</SvgText>
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6, paddingHorizontal: 6 }}>
        {st.series.map(s => (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
            <Text style={{ color: C.text, fontSize: 12 }}>{names[s.id]}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const st2 = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  lead: { borderColor: 'rgba(232,195,106,0.55)', backgroundColor: 'rgba(232,195,106,0.08)' },
  rank: { color: C.muted, fontSize: 16, fontWeight: '900', width: 18, textAlign: 'center', fontFamily: SERIF },
  name: { color: C.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  total: { color: C.text, fontSize: 28, fontWeight: '800', fontFamily: SERIF },
  delta: { fontSize: 12, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, overflow: 'hidden' },
  dealer: { color: C.ink, backgroundColor: C.gold, fontSize: 9, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  outTag: { color: '#fff', backgroundColor: C.red, fontSize: 9, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  bar: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginTop: 3 },
  barIn: { height: 5, borderRadius: 3 },
  teamDot: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bidTag: { color: C.ink, backgroundColor: C.gold2, fontSize: 10, fontWeight: '900', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  winBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.gold },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(10,31,24,0.95)', borderTopWidth: 1, borderTopColor: C.line },
  gRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  gCell: { color: C.text, fontSize: 14, textAlign: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(4,14,10,0.8)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  party: { width: '100%', maxWidth: 380, padding: 22, borderRadius: 26, backgroundColor: '#123528', borderWidth: 1, borderColor: 'rgba(232,195,106,0.5)' },
});
