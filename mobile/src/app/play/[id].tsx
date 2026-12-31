import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, LayoutAnimation, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import Svg, { Circle, Defs, G, Line, LinearGradient as SvgGrad, Path, Stop, Text as SvgText } from 'react-native-svg';
import { useApp } from '../../lib/store';
import { gameById, SUITS, SUIT_NAMES } from '../../lib/games';
import { Game, Side, dealerOf, fmt, kachufulRound, playedRounds, roundDeltas, signed, standings, summaryText, targetOf, sidesOf } from '../../lib/score';
import { gameLink } from '../../lib/share';
import { goLive, pushLive, stopLive, watchLink } from '../../lib/live';
import { Avatar, Bg, Btn, Card, Confetti, Ghost, Label, Segs, Sheet, TopBar, s as ks, useToast } from '../../ui/kit';
import { Entry } from '../../ui/Entry';
import { C, SERIF, tap, thud, yay } from '../../ui/theme';
import { win as winSound } from '../../lib/fx';

const ANIM = { duration: 380, update: { type: LayoutAnimation.Types.spring, springDamping: 0.75 }, create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity }, delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity } };

export default function Play(){
  const { id, live } = useLocalSearchParams<{ id: string; live?: string }>();
  const g = useApp(s => s.games.find(x => x.id === id));
  if(!g) return <Bg><TopBar title="Game not found" /><Text style={{ color: C.muted, padding: 20 }}>This game was deleted.</Text></Bg>;
  return <Board g={g} autoLive={live === '1'} />;
}

export function Board({ g, viewer, autoLive }: { g: Game; viewer?: { at: number; ended: boolean; offline: boolean; code: string }; autoLive?: boolean }){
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
  const [liveSheet, setLiveSheet] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);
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

  // host: send every change to viewers (debounced)
  useEffect(() => {
    if(viewer || !g.live) return;
    const t = setTimeout(() => { pushLive(g).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, [g]);
  async function startLive(){
    setLiveBusy(true);
    try{ const l = await goLive(g); app.setLive(g.id, l); yay(); }
    catch(e){ toast('Could not go live. Check your internet.'); }
    setLiveBusy(false);
  }
  // started with "Share scores live" switched on
  const autoDone = useRef(false);
  useEffect(() => {
    if(!autoLive || autoDone.current || g.live || viewer) return;
    autoDone.current = true; setLiveSheet(true); startLive();
  }, []);
  async function endLive(){
    await stopLive(g); app.setLive(g.id, undefined); setLiveSheet(false); toast('Stopped sharing live');
  }
  async function shareWatch(){
    if(!g.live) return;
    const url = watchLink(g.live.id);
    try{
      if(Platform.OS === 'web' && !(navigator as any).share){ await Clipboard.setStringAsync(url); toast('Link copied'); return; }
      await Share.share({ message: `${def.emoji} Watch our ${def.name} scores live on Patta\nCode ${g.live.id}\n${url}`, url, title: g.title });
    }catch(e){}
  }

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
      <TopBar title={g.title} sub={sub} right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {(viewer || g.live) && <Pressable onPress={() => { tap(); viewer ? setRules(true) : setLiveSheet(true); }} style={st2.livePill}>
          <LiveDot off={viewer ? viewer.offline || viewer.ended : false} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 11, letterSpacing: 1 }}>{viewer?.ended ? 'ENDED' : 'LIVE'}</Text>
        </Pressable>}
        {!viewer && !g.live && !st.over && <Pressable onPress={() => { tap(); setLiveSheet(true); }} style={st2.goLive} accessibilityLabel="Go live">
          <Text style={{ fontSize: 13 }}>📡</Text><Text style={{ color: C.gold2, fontWeight: '900', fontSize: 12 }}>Go live</Text>
        </Pressable>}
        {!viewer && <Pressable onPress={() => { tap(); setMenu(true); }} style={ks.iconBtn} accessibilityLabel="Game menu"><Text style={{ color: C.text, fontSize: 20, marginTop: -6 }}>⋯</Text></Pressable>}
      </View>} />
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
            onRejoin={!viewer && def.id.startsWith('pool') && x.out && !st.over ? () => confirm(`Let ${x.name} rejoin?`, 'Rejoin', () => { LayoutAnimation.configureNext(ANIM); app.rejoin(g.id, x.id); toast(`${x.name} is back in`); }) : undefined} />)}
          {!viewer && !g.live && !st.over && st.played < 2 && <Pressable onPress={() => { tap(); setLiveSheet(true); }} style={st2.liveTip}>
            <Text style={{ fontSize: 22 }}>📡</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontWeight: '800', fontSize: 14 }}>Show scores on everyone's phone</Text>
              <Text style={{ color: C.muted, fontSize: 12 }}>Go live and share a code. They watch, you keep scoring.</Text>
            </View>
            <Text style={{ color: C.gold2, fontWeight: '900' }}>Go live ›</Text>
          </Pressable>}
          {!viewer && !!g.live && <Pressable onPress={() => { tap(); setLiveSheet(true); }} style={[st2.liveTip, { borderColor: 'rgba(255,77,77,0.45)', backgroundColor: 'rgba(255,77,77,0.08)' }]}>
            <LiveDot />
            <Text style={{ color: C.text, flex: 1, fontSize: 13 }}>Live · code <Text style={{ fontWeight: '900', color: C.gold2, letterSpacing: 1 }}>{g.live.id}</Text></Text>
            <Text style={{ color: C.gold2, fontWeight: '800', fontSize: 13 }}>Share ›</Text>
          </Pressable>}
          {st.played === 0 && !bidsIn && <Text style={{ color: C.muted, textAlign: 'center', marginTop: 10 }}>{viewer ? 'Waiting for the first round…' : def.kind === 'kachuful' ? 'Tap “Take bids” before the hand is played.' : 'Play the first hand, then tap “Add round”.'}</Text>}
          {!!bidsIn && <Text style={{ color: C.muted, textAlign: 'center', marginTop: 4, fontSize: 13 }}>{viewer ? 'Bids are in. The hand is being played…' : 'Bids are in. Play the hand, then tap “Tricks made”.'}</Text>}
        </>}

        {tab === 'rounds' && <Grid g={g} onDelete={viewer ? () => {} : i => confirm(`Delete round ${g.rounds.slice(0, i + 1).filter(r => !r.adj).length}?`, 'Delete', () => { LayoutAnimation.configureNext(ANIM); app.removeRound(g.id, i); })} />}
        {tab === 'chart' && <Chart g={g} />}
      </ScrollView>

      {viewer ? <View style={[st2.foot, { paddingBottom: ins.bottom + 12 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LiveDot off={viewer.offline || viewer.ended} />
          <Text style={{ color: C.text, flex: 1, fontSize: 13 }}>{viewer.ended ? 'The host stopped sharing. These are the final scores.' : viewer.offline ? 'Reconnecting…' : `Watching live · code ${viewer.code} · updated ${ago(viewer.at)}`}</Text>
          <Ghost small title="Save copy" onPress={() => { const nid = app.importGame(g); toast('Saved to your games'); router.replace({ pathname: '/play/[id]', params: { id: nid } }); }} />
        </View>
      </View> :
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
      </View>}

      {!viewer && <Sheet visible={liveSheet} onClose={() => setLiveSheet(false)} title="📡 Share scores live">
        {g.live ? <View style={{ gap: 12 }}>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>Anyone with this code or link can watch the scores update on their phone. They can only look, not change anything.</Text>
          <View style={st2.codeBox}><Text style={st2.code}>{g.live.id.split('').join(' ')}</Text></View>
          <Btn title="Share watch link" icon="🔗" onPress={shareWatch} />
          <Ghost title="Copy code" onPress={async () => { await Clipboard.setStringAsync(g.live!.id); toast('Code copied'); }} />
          <Ghost danger title="Stop sharing live" onPress={endLive} />
        </View> : <View style={{ gap: 12 }}>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>Let others follow this game on their own phones. You keep scoring here as usual; every round you save shows up for them in a couple of seconds.</Text>
          <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>Needs internet. Player names and scores are sent to Patta's live server and deleted 3 days after the last update.</Text>
          <Btn title={liveBusy ? 'Starting…' : 'Go live'} icon="📡" onPress={startLive} disabled={liveBusy} />
        </View>}
      </Sheet>}

      {!viewer && <Entry g={g} visible={entry} onClose={() => setEntry(false)} onSave={save} onBids={b => { LayoutAnimation.configureNext(ANIM); app.setBids(g.id, ri, b); setEntry(false); tap(); toast('Bids saved · play the hand'); }} />}

      <Sheet visible={menu} onClose={() => setMenu(false)} title={g.title}>
        <View style={{ gap: 10 }}>
          <Ghost title={g.live ? '📡  Live sharing is on' : '📡  Share scores live'} onPress={() => { setMenu(false); setLiveSheet(true); }} />
          <Ghost title="🔗  Share a snapshot link" onPress={shareLink} />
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

function ago(t: number){
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 10 ? 'just now' : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}
function LiveDot({ off }: { off?: boolean }){
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if(off) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 0.25, duration: 700, useNativeDriver: Platform.OS !== 'web' }), Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' })]));
    loop.start(); return () => loop.stop();
  }, [off]);
  return <Animated.View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: off ? C.muted : '#ff4d4d', opacity: off ? 1 : a }} />;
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

// smooth curve through points (Catmull-Rom → cubic Bézier)
function smooth(pts: [number, number][]){
  if(pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for(let i = 0; i < pts.length - 1; i++){
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}
const niceStep = (span: number) => { const r = span / 4, m = Math.pow(10, Math.floor(Math.log10(r || 1))); return [1, 2, 5, 10].map(k => k * m).find(k => k >= r) || m * 10; };

function Chart({ g }: { g: Game }){
  const { width } = useWindowDimensions();
  const st = standings(g);
  const [mode, setMode] = useState<'race' | 'rounds'>('race');
  const [focus, setFocus] = useState<string | null>(null);
  const [cur, setCur] = useState<number | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { fade.setValue(0); Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }).start(); }, [mode, st.played]);
  const sides = sidesOf(g);
  const names = Object.fromEntries(sides.map(x => [x.id, x.name]));
  if(st.played === 0) return <Card style={{ alignItems: 'center', paddingVertical: 34 }}><Text style={{ fontSize: 34 }}>📈</Text><Text style={{ color: C.muted, textAlign: 'center', marginTop: 8 }}>The chart appears after the first round.</Text></Card>;

  const W = Math.min(width, 560) - 52, H = 250, L = 34, R = 34, T = 16, B = 26;
  const n = Math.max(1, (st.series[0]?.pts.length || 1) - 1);
  const all = st.series.flatMap(s => s.pts);
  const step = niceStep((Math.max(...all) - Math.min(0, ...all)) || 10);
  const lo = Math.floor(Math.min(0, ...all) / step) * step, hi = Math.max(step, Math.ceil(Math.max(...all) / step) * step);
  const X = (i: number) => L + (i / n) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks: number[] = []; for(let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const ri = cur ?? n;
  const at = st.series.map(s => ({ ...s, v: s.pts[Math.min(ri, s.pts.length - 1)], d: ri > 0 ? s.pts[ri] - s.pts[ri - 1] : 0 })).sort((a, b) => b.v - a.v);
  const pick = (x: number) => { const i = Math.round(((x - L) / (W - L - R)) * n); setCur(Math.max(0, Math.min(n, i))); };
  const dim = (id: string) => focus && focus !== id;

  // stats
  let best = { id: '', d: -Infinity, r: 0 }, worst = { id: '', d: Infinity, r: 0 }, lead: Record<string, number> = {};
  st.series.forEach(s => s.pts.forEach((v, i) => { if(!i) return; const d = v - s.pts[i - 1]; if(d > best.d) best = { id: s.id, d, r: i }; if(d < worst.d) worst = { id: s.id, d, r: i }; }));
  for(let i = 1; i <= n; i++){ const top = [...st.series].sort((a, b) => b.pts[i] - a.pts[i])[0]; if(top) lead[top.id] = (lead[top.id] || 0) + 1; }
  const mostLed = Object.entries(lead).sort((a, b) => b[1] - a[1])[0];
  const deltas = at.map(s => s.d); const dMax = Math.max(1, ...deltas.map(Math.abs));

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Segs value={mode} options={[{ v: 'race', t: '🏁 Race' }, { v: 'rounds', t: '📊 Each round' }]} onChange={v => { tap(); setMode(v); }} />
      </View>

      <Card style={{ padding: 10, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, marginBottom: 4 }}>
          <Text style={{ color: C.gold2, fontFamily: SERIF, fontSize: 18, fontWeight: '800' }}>{ri === 0 ? 'Start' : `After round ${ri}`}</Text>
          {cur !== null && <Pressable onPress={() => setCur(null)} hitSlop={8}><Text style={{ color: C.muted, fontSize: 12 }}>Latest ›</Text></Pressable>}
        </View>
        {mode === 'race' ? (
          <Animated.View style={{ opacity: fade }}
            onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
            onResponderGrant={e => pick(e.nativeEvent.locationX)} onResponderMove={e => pick(e.nativeEvent.locationX)}>
            <Svg width={W} height={H}>
              <Defs>
                {st.series.map(s => (
                  <SvgGrad key={s.id} id={`g${s.id}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={s.color} stopOpacity={0.35} />
                    <Stop offset="1" stopColor={s.color} stopOpacity={0} />
                  </SvgGrad>
                ))}
              </Defs>
              {ticks.map(v => (
                <G key={v}>
                  <Line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.07)'} strokeWidth={v === 0 ? 1.2 : 1} />
                  <SvgText x={L - 6} y={Y(v) + 4} fill={C.muted} fontSize={10} textAnchor="end">{fmt(v)}</SvgText>
                </G>
              ))}
              {g.s.limit && gameById(g.def).kind === 'points' && g.s.limit <= hi ? <G>
                <Line x1={L} x2={W - R} y1={Y(g.s.limit)} y2={Y(g.s.limit)} stroke={C.red} strokeWidth={1.5} strokeDasharray="6 4" />
                <SvgText x={W - R} y={Y(g.s.limit) - 4} fill={C.red} fontSize={10} textAnchor="end">OUT {g.s.limit}</SvgText>
              </G> : null}
              <Line x1={X(ri)} x2={X(ri)} y1={T} y2={H - B} stroke="rgba(246,220,152,0.45)" strokeWidth={1} strokeDasharray="3 3" />
              {/* areas: only for the focused / leading line so it stays readable */}
              {st.series.filter(s => focus ? s.id === focus : s.id === at[0].id).map(s => {
                const pts = s.pts.map((v, i) => [X(i), Y(v)] as [number, number]);
                return <Path key={'a' + s.id} d={`${smooth(pts)} L${X(s.pts.length - 1)},${Y(lo)} L${X(0)},${Y(lo)} Z`} fill={`url(#g${s.id})`} />;
              })}
              {st.series.map(s => {
                const pts = s.pts.map((v, i) => [X(i), Y(v)] as [number, number]);
                const last = pts[pts.length - 1];
                return (
                  <G key={s.id} opacity={dim(s.id) ? 0.18 : 1}>
                    <Path d={smooth(pts)} fill="none" stroke={s.color} strokeWidth={focus === s.id ? 5 : 8} strokeOpacity={0.15} strokeLinecap="round" />
                    <Path d={smooth(pts)} fill="none" stroke={s.color} strokeWidth={focus === s.id ? 3.5 : 2.5} strokeLinecap="round" strokeLinejoin="round" />
                    <Circle cx={last[0]} cy={last[1]} r={9} fill={s.color} />
                    <SvgText x={last[0]} y={last[1] + 3.5} fill={C.ink} fontSize={10} fontWeight="900" textAnchor="middle">{(names[s.id] || '?')[0].toUpperCase()}</SvgText>
                  </G>
                );
              })}
              {cur !== null && cur < n && at.map(s => <Circle key={'c' + s.id} cx={X(ri)} cy={Y(s.v)} r={dim(s.id) ? 0 : 5} fill={C.bg} stroke={s.color} strokeWidth={2.5} />)}
              {Array.from({ length: n + 1 }, (_, i) => i).filter(i => n <= 10 || i % Math.ceil(n / 8) === 0 || i === n).map(i => (
                <SvgText key={'x' + i} x={X(i)} y={H - 8} fill={i === ri ? C.gold2 : C.muted} fontSize={10} fontWeight={i === ri ? '800' : '400'} textAnchor="middle">{i === 0 ? '0' : `R${i}`}</SvgText>
              ))}
            </Svg>
          </Animated.View>
        ) : (
          <Animated.View style={{ opacity: fade }}>
            <View style={{ flexDirection: 'row', gap: 4, height: 150, alignItems: 'center', paddingHorizontal: 6 }}>
              {Array.from({ length: n }, (_, k) => k + 1).map(r => {
                const ds = st.series.map(s => s.pts[r] - s.pts[r - 1]);
                const m = Math.max(1, ...st.series.flatMap(s => s.pts.slice(1).map((v, i) => Math.abs(v - s.pts[i]))));
                return (
                  <Pressable key={r} onPress={() => { tap(); setCur(r); }} style={{ flex: 1, height: '100%', justifyContent: 'center', borderRadius: 6, backgroundColor: r === ri ? 'rgba(246,220,152,0.1)' : 'transparent' }}>
                    <View style={{ height: '50%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1 }}>
                      {st.series.map((s, j) => <View key={s.id} style={{ flex: 1, maxWidth: 8, height: `${Math.max(0, ds[j]) / m * 100}%`, backgroundColor: s.color, opacity: dim(s.id) ? 0.2 : 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />)}
                    </View>
                    <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.25)' }} />
                    <View style={{ height: '50%', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 1 }}>
                      {st.series.map((s, j) => <View key={s.id} style={{ flex: 1, maxWidth: 8, height: `${Math.max(0, -ds[j]) / m * 100}%`, backgroundColor: s.color, opacity: dim(s.id) ? 0.2 : 0.55, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }} />)}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 6 }}>Above the line = points won · below = points lost · tap a round</Text>
          </Animated.View>
        )}

        {/* who is where at the selected round */}
        <View style={{ marginTop: 8, gap: 6 }}>
          {at.map((s, i) => (
            <Pressable key={s.id} onPress={() => { tap(); setFocus(focus === s.id ? null : s.id); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12, backgroundColor: focus === s.id ? 'rgba(255,255,255,0.08)' : 'transparent', opacity: dim(s.id) ? 0.45 : 1 }}>
              <Text style={{ color: C.muted, width: 16, fontWeight: '800', fontFamily: SERIF }}>{i + 1}</Text>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
              <Text style={{ color: C.text, fontWeight: '700', fontSize: 14, width: 84 }} numberOfLines={1}>{names[s.id]}</Text>
              <View style={{ flex: 1, height: 8, flexDirection: 'row' }}>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>{s.d < 0 && <View style={{ width: `${-s.d / dMax * 100}%`, height: 8, borderRadius: 4, backgroundColor: C.red }} />}</View>
                <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.25)' }} />
                <View style={{ flex: 1 }}>{s.d > 0 && <View style={{ width: `${s.d / dMax * 100}%`, height: 8, borderRadius: 4, backgroundColor: C.green }} />}</View>
              </View>
              <Text style={{ color: s.d > 0 ? C.green : s.d < 0 ? C.red : C.muted, fontSize: 12, fontWeight: '800', width: 40, textAlign: 'right' }}>{ri ? signed(s.d) : ''}</Text>
              <Text style={{ color: C.text, fontSize: 17, fontWeight: '800', fontFamily: SERIF, width: 50, textAlign: 'right' }}>{fmt(s.v)}</Text>
            </Pressable>
          ))}
          <Text style={{ color: C.muted, fontSize: 11, textAlign: 'center' }}>Drag across the chart to replay · tap a name to spotlight</Text>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[
          { e: '🚀', t: 'Best round', v: best.id ? `${names[best.id]} ${signed(best.d)}` : '—', s: best.id ? `round ${best.r}` : '' },
          { e: '💥', t: 'Worst round', v: worst.id && worst.d < 0 ? `${names[worst.id]} ${signed(worst.d)}` : '—', s: worst.id && worst.d < 0 ? `round ${worst.r}` : '' },
          { e: '👑', t: 'Led most', v: mostLed ? names[mostLed[0]] : '—', s: mostLed ? `${mostLed[1]} of ${n} rounds` : '' },
        ].map(x => (
          <Card key={x.t} style={{ flex: 1, padding: 10, gap: 2 }}>
            <Text style={{ fontSize: 18 }}>{x.e}</Text>
            <Text style={{ color: C.muted, fontSize: 11 }}>{x.t}</Text>
            <Text style={{ color: C.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{x.v}</Text>
            {!!x.s && <Text style={{ color: C.muted, fontSize: 11 }}>{x.s}</Text>}
          </Card>
        ))}
      </View>
    </View>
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
  goLive: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1.5, borderColor: 'rgba(232,195,106,0.7)', backgroundColor: 'rgba(232,195,106,0.1)' },
  liveTip: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(232,195,106,0.4)', backgroundColor: 'rgba(232,195,106,0.07)' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: 'rgba(255,77,77,0.22)', borderWidth: 1, borderColor: 'rgba(255,77,77,0.6)' },
  codeBox: { alignItems: 'center', paddingVertical: 16, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderColor: 'rgba(232,195,106,0.4)' },
  code: { color: C.gold2, fontSize: 34, fontWeight: '900', fontFamily: SERIF, letterSpacing: 2 },
  winBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.gold },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(10,31,24,0.95)', borderTopWidth: 1, borderTopColor: C.line },
  gRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  gCell: { color: C.text, fontSize: 14, textAlign: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(4,14,10,0.8)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  party: { width: '100%', maxWidth: 380, padding: 22, borderRadius: 26, backgroundColor: '#123528', borderWidth: 1, borderColor: 'rgba(232,195,106,0.5)' },
});
