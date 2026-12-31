import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TextInputInstance } from 'react-native';
import { useApp, PCOLORS } from '../lib/store';
import { Settings, gameById, kachufulPlan } from '../lib/games';
import { Avatar, Bg, Btn, Card, Ghost, Label, NumBox, Segs, Toggle, TopBar, s as ks, useToast } from '../ui/kit';
import { C, tap } from '../ui/theme';
import { TimerPick, timerLabel } from '../ui/TimerPick';

export default function NewGame(){
  const { def: defId } = useLocalSearchParams<{ def: string }>();
  const def = gameById(defId || 'custom');
  const app = useApp();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const input = useRef<TextInputInstance>(null);
  const [names, setNames] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [title, setTitle] = useState(def.id === 'custom' ? '' : def.name);
  const [s, setS] = useState<Settings>({ ...def.s });
  const [side, setSide] = useState<number[]>([]);          // team of each player (0/1)
  const [teamNames, setTeamNames] = useState<[string, string]>(['Team A', 'Team B']);
  const [dealer, setDealer] = useState(0);
  const set = (p: Partial<Settings>) => setS(x => ({ ...x, ...p }));
  const [shareLive, setShareLive] = useState(false);

  function add(raw = text){
    const parts = raw.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
    let list = [...names];
    for(const p of parts){
      if(list.length >= def.max){ toast(`${def.name} is for up to ${def.max} players`); break; }
      if(list.some(n => n.toLowerCase() === p.toLowerCase())){ toast(`${p} is already in`); continue; }
      list.push(p.slice(0, 20));
    }
    setNames(list);
    setSide(list.map((_, i) => side[i] ?? i % 2));   // seat partners opposite each other: 1&3 vs 2&4
    setText('');
  }
  function removeAt(i: number){
    setNames(names.filter((_, j) => j !== i));
    setSide(side.filter((_, j) => j !== i));
    if(dealer >= names.length - 1) setDealer(0);
  }
  function move(i: number, dir: number){
    const j = i + dir; if(j < 0 || j >= names.length) return;
    const n = [...names]; [n[i], n[j]] = [n[j], n[i]]; setNames(n);
    const sd = [...side]; [sd[i], sd[j]] = [sd[j], sd[i]]; setSide(sd);
  }

  const recent = app.names.filter(n => !names.some(m => m.toLowerCase() === n.toLowerCase())).slice(0, 14);
  const maxCards = Math.max(1, Math.floor(52 / Math.max(names.length, 1)));
  const plan = useMemo(() => kachufulPlan(s.max || 7, s.order), [s.max, s.order]);

  const teamA = names.filter((_, i) => side[i] === 0), teamB = names.filter((_, i) => side[i] === 1);
  let problem = '';
  if(names.length < def.min) problem = `Add at least ${def.min} players`;
  else if(def.teams && (!teamA.length || !teamB.length)) problem = 'Both teams need players';
  else if(def.id === 'mendikot' && names.length % 2) problem = 'Mendikot needs an even number of players';
  else if(def.teams && def.id !== 'seep' && teamA.length !== teamB.length) problem = 'Teams should be the same size';
  else if(def.kind === 'kachuful' && (s.max || 0) * names.length > 52) problem = `Max ${maxCards} cards each with ${names.length} players`;

  function start(){
    if(text.trim()) add();
    if(problem){ toast(problem); return; }
    const teams = def.teams ? [side.map((t, i) => t === 0 ? i : -1).filter(i => i >= 0), side.map((t, i) => t === 1 ? i : -1).filter(i => i >= 0)] as [number[], number[]] : undefined;
    const id = app.create(def.id, names, s, teams, teams ? teamNames : undefined, dealer);
    if(title.trim() && title.trim() !== def.name) useApp.setState(st => ({ games: st.games.map(g => g.id === id ? { ...g, title: title.trim() } : g) }));
    router.replace({ pathname: '/play/[id]', params: shareLive ? { id, live: '1' } : { id } });
  }

  return (
    <Bg>
      <TopBar title={`${def.emoji}  ${def.name}`} sub={def.aka} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ins.bottom + 110, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ color: C.text, fontSize: 15, lineHeight: 21 }}>{def.blurb}</Text>
          <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19, marginTop: 8 }}>{def.how}</Text>
        </Card>

        <View>
          <Label>Players · {names.length}/{def.max}</Label>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput ref={input} value={text} onChangeText={setText} onSubmitEditing={() => add()} submitBehavior="submit" returnKeyType="done"
              placeholder="Type a name and press +" placeholderTextColor="#5f7a6d" style={[ks.input, { flex: 1 }]} maxLength={60} />
            <Pressable onPress={() => add()} style={st.plus} accessibilityLabel="Add player"><Text style={{ color: C.ink, fontSize: 24, fontWeight: '800', marginTop: -2 }}>+</Text></Pressable>
          </View>
          {recent.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {recent.map(n => (
                <Pressable key={n} onPress={() => { tap(); add(n); }} style={st.chip}><Text style={{ color: C.text, fontSize: 13 }}>+ {n}</Text></Pressable>
              ))}
            </View>
          )}
          <View style={{ gap: 8, marginTop: 12 }}>
            {names.map((n, i) => (
              <View key={n} style={st.player}>
                <Avatar name={n} color={PCOLORS[i % PCOLORS.length]} size={30} />
                <Text style={{ color: C.text, fontSize: 15, fontWeight: '700', flex: 1 }} numberOfLines={1}>{n}</Text>
                {def.teams && (
                  <Pressable onPress={() => { tap(); const sd = [...side]; sd[i] = sd[i] ? 0 : 1; setSide(sd); }} style={[st.team, { borderColor: side[i] ? '#6fb7ff' : C.gold }]}>
                    <Text style={{ color: side[i] ? '#6fb7ff' : C.gold, fontWeight: '800', fontSize: 12 }}>{side[i] ? 'B' : 'A'}</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => { tap(); setDealer(i); }} style={[st.dealer, dealer === i && { backgroundColor: C.gold, borderColor: C.gold }]} accessibilityLabel={`${n} deals first`}>
                  <Text style={{ color: dealer === i ? C.ink : C.muted, fontWeight: '800', fontSize: 11 }}>{dealer === i ? 'DEALS' : 'D'}</Text>
                </Pressable>
                <Pressable onPress={() => move(i, -1)} hitSlop={6} style={st.mini}><Text style={st.miniT}>↑</Text></Pressable>
                <Pressable onPress={() => removeAt(i)} hitSlop={6} style={st.mini} accessibilityLabel={'Remove ' + n}><Text style={st.miniT}>✕</Text></Pressable>
              </View>
            ))}
          </View>
          {names.length > 1 && <Text style={{ color: C.muted, fontSize: 12, marginTop: 8 }}>List players in seating order. Tap D to choose who deals first{def.teams ? ', and A/B to switch teams' : ''}.</Text>}
        </View>

        {def.teams && (
          <View>
            <Label>Team names</Label>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[0, 1].map(i => (
                <TextInput key={i} value={teamNames[i]} onChangeText={t => { const n = [...teamNames] as [string, string]; n[i] = t.slice(0, 18); setTeamNames(n); }}
                  style={[ks.input, { flex: 1, borderColor: i ? '#6fb7ff66' : '#e8c36a66' }]} placeholderTextColor="#5f7a6d" />
              ))}
            </View>
            <Text style={{ color: C.muted, fontSize: 12, marginTop: 8 }}>A: {teamA.join(', ') || '—'}   ·   B: {teamB.join(', ') || '—'}</Text>
          </View>
        )}

        <View>
          <Label>Rules</Label>
          <Card style={{ gap: 12 }}>
            {def.id === 'custom' && <>
              <TextInput value={title} onChangeText={setTitle} placeholder="Game name, e.g. Saturday Rummy" placeholderTextColor="#5f7a6d" style={ks.input} />
              <Segs value={s.low ? 'low' : 'high'} options={[{ v: 'high', t: 'Highest wins' }, { v: 'low', t: 'Lowest wins' }]} onChange={v => set({ low: v === 'low' })} />
              <Row label="Game ends at score" hint="0 = no target"><NumBox value={String(s.limit || 0)} onChange={v => set({ limit: Number(v) || 0, onLimit: 'end' })} step={50} min={0} width={74} /></Row>
            </>}
            {(def.id === 'pool101' || def.id === 'pool201') &&
              <Row label="Out at" hint="Players reaching this are out"><NumBox value={String(s.limit)} onChange={v => set({ limit: Number(v) || 0 })} step={50} min={50} width={74} /></Row>}
            {def.id === 'hearts' && <Row label="Game ends at"><NumBox value={String(s.limit)} onChange={v => set({ limit: Number(v) || 0 })} step={25} min={25} width={74} /></Row>}
            {(def.kind === 'points' && (def.id === 'pointsrummy' || def.id === 'custom' || def.id === 'sattepesatta')) &&
              <Row label="Number of rounds" hint="0 = play until you stop"><NumBox value={String(s.rounds || 0)} onChange={v => set({ rounds: Number(v) || 0 })} min={0} /></Row>}
            {def.kind === 'pot' && <>
              {def.id !== 'uno' && <Row label="Starting chips"><NumBox value={String(s.start || 0)} onChange={v => set({ start: Number(v) || 0 })} step={def.id === 'teenpatti' ? 100 : 80} min={0} width={80} /></Row>}
              {def.id === 'dealsrummy' && <Row label="Number of deals"><Segs value={s.rounds || 2} options={[2, 3, 4, 6].map(v => ({ v, t: String(v) }))} onChange={v => set({ rounds: v })} /></Row>}
              {def.id === 'uno' && <Row label="Play to"><NumBox value={String(s.limit || 500)} onChange={v => set({ limit: Number(v) || 0 })} step={100} min={100} width={80} /></Row>}
            </>}
            {def.kind === 'kachuful' && <>
              <Row label="Most cards in a round" hint={`Up to ${maxCards} with ${names.length || '?'} players`}><NumBox value={String(s.max)} onChange={v => set({ max: Math.max(1, Number(v) || 1) })} min={1} max={13} /></Row>
              <View><Text style={st.rl}>Round order</Text>
                <Segs value={s.order || 'down-up'} options={[{ v: 'down-up', t: `${s.max}→1→${s.max}` }, { v: 'up-down', t: `1→${s.max}→1` }, { v: 'down', t: `${s.max}→1` }, { v: 'up', t: `1→${s.max}` }]} onChange={v => set({ order: v })} />
                <Text style={st.hint}>{plan.length} rounds: {plan.join(' · ')}</Text>
              </View>
              <View><Text style={st.rl}>Points for an exact bid</Text>
                <Segs value={s.scoring || 'x10-miss'} options={[{ v: 'x10-miss', t: '×10, miss −10' }, { v: '10+bid', t: '10 + bid' }, { v: 'bid*10', t: 'bid × 10' }, { v: '1+bid', t: '1 + bid' }, { v: 'bid+tricks', t: 'Miss = tricks' }]} onChange={v => set({ scoring: v })} />
              </View>
              <View><Text style={st.rl}>Bid timer</Text>
                <TimerPick value={s.timer} onChange={v => set({ timer: v })} />
                <Text style={st.hint}>{s.timer ? `Each player gets ${timerLabel(s.timer)} to say their bid. You can change this during the game.` : 'No time limit on bids. You can turn it on during the game.'}</Text>
              </View>
              <Toggle label="Dealer can't balance the bids" sub="Warn if total bids equal the cards dealt" value={!!s.hook} onChange={v => set({ hook: v })} />
            </>}
            {def.id === 'mendikot' && <>
              <View><Text style={st.rl}>Decks</Text>
                <Segs value={s.decks || 1} options={[{ v: 1, t: '1 deck · 4 tens' }, { v: 2, t: '2 decks · 8 tens' }]} onChange={v => set({ decks: v })} />
                <Text style={st.hint}>Any even number of players, split into two equal teams.{names.length >= 8 && (s.decks || 1) === 1 ? ' With 8 or more players, most groups use 2 decks.' : ''}</Text>
              </View>
            </>}
            {def.id === 'seep' && <>
              <Row label="Win by" hint={s.lead ? 'Lead of this many points' : 'First to this total'}><NumBox value={String(s.limit)} onChange={v => set({ limit: Number(v) || 0 })} step={50} min={0} width={74} /></Row>
              <Toggle label="Count it as a lead" sub="Off = first team to reach the score" value={!!s.lead} onChange={v => set({ lead: v })} />
            </>}
            {def.kind === 'twentynine' && <Row label="Game points to win"><NumBox value={String(s.limit)} onChange={v => set({ limit: Number(v) || 1 })} min={1} max={20} /></Row>}
            {def.kind === 'stones' && <Row label="Stones per team"><NumBox value={String(s.start)} onChange={v => set({ start: Number(v) || 1 })} min={1} max={30} /></Row>}
            {def.kind === 'kaliteeri' && <Toggle label="Partners also lose" sub="When the bid fails, partners lose the bid too" value={!!s.partnersLose} onChange={v => set({ partnersLose: v })} />}
            {(def.kind === 'pick' || (def.kind === 'hands' && def.id !== 'mendikot') || def.kind === 'targets' || def.id === 'literature') &&
              <Text style={{ color: C.muted, fontSize: 13 }}>Nothing to set. Just play.</Text>}
          </Card>
        </View>
      </ScrollView>
      <View style={[st.foot, { paddingBottom: ins.bottom + 12 }]}>
        <View style={st.liveRow}>
          <Text style={{ fontSize: 20 }}>📡</Text>
          <View style={{ flex: 1 }}>
            <Toggle label="Share scores live" sub="Others can follow on their phones with a code" value={shareLive} onChange={setShareLive} />
          </View>
        </View>
        {!!problem && names.length > 0 && <Text style={{ color: C.muted, fontSize: 12, textAlign: 'center', marginBottom: 8 }}>{problem}</Text>}
        <Btn title="Start game" icon="🃏" onPress={start} disabled={!!problem && !text.trim()} />
      </View>
    </Bg>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }){
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <View style={{ flex: 1, minWidth: 140 }}>
        <Text style={st.rl}>{label}</Text>
        {!!hint && <Text style={st.hint}>{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: 'rgba(255,77,77,0.08)', borderWidth: 1, borderColor: 'rgba(255,77,77,0.3)' },
  plus: { width: 52, borderRadius: 14, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 99, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  player: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  team: { width: 30, height: 30, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dealer: { minWidth: 30, height: 30, paddingHorizontal: 6, borderRadius: 9, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  mini: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  miniT: { color: C.muted, fontSize: 15 },
  rl: { color: C.text, fontSize: 15, fontWeight: '700' },
  hint: { color: C.muted, fontSize: 12, marginTop: 3 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(10,31,24,0.94)', borderTopWidth: 1, borderTopColor: C.line },
});
