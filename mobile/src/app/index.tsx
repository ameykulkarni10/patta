import React, { useEffect, useState } from 'react';
import { Linking as RNLinking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../lib/store';
import { GAMES, gameById } from '../lib/games';
import { standings, fmt, playedRounds } from '../lib/score';
import { readGameLink } from '../lib/share';
import { readLiveLink } from '../lib/live';
import { Avatar, Bg, Card, Label, Logo, Toggle, useToast } from '../ui/kit';
import { C, SERIF, tap } from '../ui/theme';

function ago(t: number){
  const m = Math.round((Date.now() - t) / 60000);
  if(m < 1) return 'just now';
  if(m < 60) return m + ' min ago';
  if(m < 1440) return Math.floor(m / 60) + ' h ago';
  return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function Home(){
  const app = useApp();
  const ins = useSafeAreaInsets();
  const toast = useToast();
  const [showAll, setShowAll] = useState(false);
  const [code, setCode] = useState('');
  const watch = () => { const c = code.trim().toUpperCase(); if(c.length !== 6) return toast('Codes have 6 letters'); tap(); setCode(''); router.push({ pathname: '/watch/[code]', params: { code: c } }); };

  // Someone opened a shared scoreboard link
  const url = Linking.useLinkingURL();
  useEffect(() => {
    const href = Platform.OS === 'web' && typeof location !== 'undefined' ? location.href : url;
    const code = readLiveLink(href);
    if(code){
      if(Platform.OS === 'web') try{ history.replaceState(null, '', location.pathname); }catch(e){}
      setTimeout(() => router.push({ pathname: '/watch/[code]', params: { code } }), 50);
      return;
    }
    const g = readGameLink(href);
    if(!g) return;
    if(Platform.OS === 'web') try{ history.replaceState(null, '', location.pathname); }catch(e){}
    const id = useApp.getState().importGame(g);
    toast('Shared scoreboard opened');
    setTimeout(() => router.push({ pathname: '/play/[id]', params: { id } }), 50);
  }, [url]);

  const live = app.games.filter(g => !standings(g).over);
  const done = app.games.filter(g => standings(g).over);

  return (
    <Bg>
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 14, paddingBottom: ins.bottom + 40, paddingHorizontal: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Logo size={42} />
          <View style={{ flex: 1 }}>
            <Text style={st.brand}>Patta</Text>
            <Text style={{ color: C.muted, fontSize: 13 }}>Card game scores, without the Excel sheet.</Text>
          </View>
        </View>

        {live.length > 0 && (
          <View>
            <Label>Continue playing</Label>
            <View style={{ gap: 10 }}>
              {live.map(g => <GameRow key={g.id} id={g.id} />)}
            </View>
          </View>
        )}

        <View style={st.watch}>
          <Text style={{ fontSize: 22 }}>📡</Text>
          <TextInput value={code} onChangeText={t => setCode(t.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase())} onSubmitEditing={watch}
            placeholder="Watch a game: enter code" placeholderTextColor={C.muted} autoCapitalize="characters" autoCorrect={false}
            style={{ flex: 1, minWidth: 0, width: 10, color: C.text, fontSize: 15, fontWeight: code ? '800' : '400', letterSpacing: code ? 3 : 0, paddingVertical: 4 }} />
          {code.length === 6 && <Pressable onPress={watch} style={st.watchGo}><Text style={{ color: C.ink, fontWeight: '900' }}>Watch</Text></Pressable>}
        </View>

        <View>
          <Label>Start a game</Label>
          <View style={st.grid}>
            {GAMES.map(d => (
              <Pressable key={d.id} onPress={() => { tap(); router.push({ pathname: '/new', params: { def: d.id } }); }}
                style={({ pressed }) => [st.tile, pressed && { backgroundColor: C.card2, transform: [{ scale: 0.98 }] }]} accessibilityRole="button" accessibilityLabel={'New ' + d.name}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Text style={{ fontSize: 26 }}>{d.emoji}</Text>
                  {!!d.tag && <Text style={st.tag}>{d.tag}</Text>}
                </View>
                <Text style={st.tileT} numberOfLines={1}>{d.name}</Text>
                <Text style={st.tileS} numberOfLines={1}>{d.aka || `${d.min}–${d.max} players`}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {done.length > 0 && (
          <View>
            <Label>Finished</Label>
            <View style={{ gap: 10 }}>
              {(showAll ? done : done.slice(0, 5)).map(g => <GameRow key={g.id} id={g.id} />)}
            </View>
            {done.length > 5 && (
              <Pressable onPress={() => setShowAll(!showAll)} style={{ paddingVertical: 12, alignItems: 'center' }}>
                <Text style={{ color: C.gold, fontWeight: '700' }}>{showAll ? 'Show less' : `Show all ${done.length}`}</Text>
              </Pressable>
            )}
          </View>
        )}

        <Card>
          <Toggle label="Vibration" sub="A little buzz when you save a round" value={app.haptics} onChange={app.setHaptics} />
          <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
            Free, no login, no ads. Your games stay on this phone unless you share them live.{' '}
            <Text style={{ color: C.gold }} onPress={() => RNLinking.openURL('https://patta.web01labs.com/privacy.html')}>Privacy</Text>
            {' · '}
            <Text style={{ color: C.gold }} onPress={() => RNLinking.openURL('https://web01labs.com')}>A web01labs app</Text>
          </Text>
        </Card>
      </ScrollView>
    </Bg>
  );
}

function GameRow({ id }: { id: string }){
  const g = useApp(s => s.games.find(x => x.id === id));
  if(!g) return null;
  const d = gameById(g.def), stg = standings(g);
  const lead = stg.sides[0];
  return (
    <Pressable onPress={() => { tap(); router.push({ pathname: '/play/[id]', params: { id } }); }}
      style={({ pressed }) => [st.row, pressed && { backgroundColor: C.card2 }]}>
      <Text style={{ fontSize: 26 }}>{d.emoji}</Text>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: '800' }} numberOfLines={1}>{g.title}</Text>
        <Text style={{ color: C.muted, fontSize: 12 }} numberOfLines={1}>
          {playedRounds(g)} {playedRounds(g) === 1 ? 'round' : 'rounds'} · {ago(g.rounds[g.rounds.length - 1]?.at || g.created)}
          {stg.played > 0 && lead ? ` · ${stg.over ? '🏆' : '👑'} ${lead.name}${lead.letters === undefined ? ' ' + fmt(lead.total) : ''}` : ''}
        </Text>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {g.players.slice(0, 4).map((p, i) => <View key={p.id} style={{ marginLeft: i ? -8 : 0, borderRadius: 14, borderWidth: 2, borderColor: '#0f2c22' }}><Avatar name={p.name} color={p.color} size={24} /></View>)}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  brand: { color: C.text, fontSize: 30, fontWeight: '800', fontFamily: SERIF, letterSpacing: -0.5 },
  watch: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  watchGo: { backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, padding: 13, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, gap: 4, minHeight: 104 },
  tileT: { color: C.text, fontSize: 15, fontWeight: '800', marginTop: 6 },
  tileS: { color: C.muted, fontSize: 12 },
  tag: { color: C.ink, backgroundColor: C.gold, fontSize: 10, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
});
