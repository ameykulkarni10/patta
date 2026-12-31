import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Ghost, NumBox } from './kit';
import { C } from './theme';

const PRESETS = [0, 10, 20, 30, 60];
export const timerLabel = (s?: number) => !s ? 'Off' : s < 60 ? `${s}s` : s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60} min`;

// Bid timer: quick presets, or any number of seconds
export function TimerPick({ value, onChange }: { value?: number; onChange(v: number): void }){
  const v = value || 0;
  const [custom, setCustom] = useState(!PRESETS.includes(v));
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {PRESETS.map(p => <Ghost key={p} small title={timerLabel(p)} active={!custom && v === p} onPress={() => { setCustom(false); onChange(p); }} />)}
        <Ghost small title="Custom" active={custom} onPress={() => { setCustom(true); if(!v || PRESETS.includes(v)) onChange(45); }} />
      </View>
      {custom && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <NumBox value={String(v || 45)} onChange={x => onChange(Math.max(5, Math.min(600, Number(x) || 5)))} step={5} min={5} max={600} width={70} />
          <Text style={{ color: C.muted, fontSize: 13 }}>seconds per player ({timerLabel(v)})</Text>
        </View>
      )}
    </View>
  );
}
