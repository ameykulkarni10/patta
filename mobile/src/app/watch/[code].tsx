import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Bg, Btn, TopBar } from '../../ui/kit';
import { C } from '../../ui/theme';
import { readLive } from '../../lib/live';
import type { Game } from '../../lib/score';
import { Board } from '../play/[id]';

// Someone else's game, followed live. Read-only; refreshes every few seconds.
export default function Watch(){
  const { code } = useLocalSearchParams<{ code: string }>();
  const [data, setData] = useState<{ g: Game; v: number; at: number; ended: boolean } | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [, tick] = useState(0);
  const ver = useRef(0);

  useEffect(() => {
    let stop = false, timer: any;
    const load = async () => {
      try{
        const r = await readLive(String(code));
        if(stop) return;
        setOffline(false);
        if(!r){ setMissing(true); }
        else if(r.v !== ver.current || r.ended !== data?.ended){ ver.current = r.v; setData(r); setMissing(false); }
        else setData(d => d ? { ...d, at: r.at } : r);
        if(r?.ended) return;          // final scores: stop polling
      }catch(e){ if(!stop) setOffline(true); }
      if(!stop) timer = setTimeout(load, AppState.currentState === 'active' ? 3000 : 15000);
    };
    load();
    const clock = setInterval(() => tick(t => t + 1), 5000);
    return () => { stop = true; clearTimeout(timer); clearInterval(clock); };
  }, [code]);

  if(missing) return (
    <Bg><TopBar title="Live game" />
      <View style={{ padding: 24, alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 40 }}>🃏</Text>
        <Text style={{ color: C.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>No live game with code {String(code).toUpperCase()}</Text>
        <Text style={{ color: C.muted, textAlign: 'center' }}>Check the code with the host. Live games disappear 3 days after their last update.</Text>
      </View>
    </Bg>
  );
  if(!data) return (
    <Bg><TopBar title="Live game" sub={`Code ${String(code).toUpperCase()}`} />
      <View style={{ padding: 40, alignItems: 'center', gap: 12 }}>
        <ActivityIndicator color={C.gold} />
        <Text style={{ color: C.muted }}>{offline ? 'No internet. Trying again…' : 'Joining the game…'}</Text>
      </View>
    </Bg>
  );
  return <Board g={{ ...data.g, id: 'live-' + code }} viewer={{ at: data.at, ended: data.ended, offline, code: String(code).toUpperCase() }} />;
}
