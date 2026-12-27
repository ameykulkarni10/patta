import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ViewStyle, TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { C, SERIF, tap } from './theme';
import { PCOLORS } from '../lib/store';

export function Bg({ children }: { children: React.ReactNode }){
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={[C.felt, C.bg]} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.75 }} />
      {children}
    </View>
  );
}

export function Logo({ size = 34 }: { size?: number }){
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M14 10 h26 a5 5 0 0 1 5 5 v34 a5 5 0 0 1 -5 5 h-26 a5 5 0 0 1 -5 -5 v-34 a5 5 0 0 1 5 -5z" fill="#f4efe0" transform="rotate(-12 27 32)" />
      <Path d="M26 12 h26 a5 5 0 0 1 5 5 v34 a5 5 0 0 1 -5 5 h-26 a5 5 0 0 1 -5 -5 v-34 a5 5 0 0 1 5 -5z" fill={C.gold} transform="rotate(8 39 34)" />
      <SvgText x="40" y="42" fontSize="20" fontWeight="900" fill={C.ink} textAnchor="middle" transform="rotate(8 39 34)">♠</SvgText>
    </Svg>
  );
}

export function TopBar({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }){
  const ins = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: ins.top + 8, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Pressable onPress={() => { tap(); router.canGoBack() ? router.back() : router.replace('/'); }} style={s.iconBtn} accessibilityLabel="Back" hitSlop={6}>
        <Text style={{ color: C.text, fontSize: 24, marginTop: -3 }}>‹</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.text, fontSize: 20, fontWeight: '800' }} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={{ color: C.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{sub}</Text>}
      </View>
      {right}
    </View>
  );
}

export function Btn({ title, onPress, disabled, style, small, icon }: { title: string; onPress(): void; disabled?: boolean; style?: ViewStyle; small?: boolean; icon?: string }){
  return (
    <Pressable onPress={() => { tap(); onPress(); }} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [{ borderRadius: 16, overflow: 'hidden', opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      <LinearGradient colors={[C.gold2, C.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingVertical: small ? 11 : 16, paddingHorizontal: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {!!icon && <Text style={{ fontSize: small ? 15 : 18 }}>{icon}</Text>}
        <Text style={{ color: C.ink, fontSize: small ? 15 : 17, fontWeight: '800' }}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export function Ghost({ title, onPress, style, small, danger, active }: { title: string; onPress(): void; style?: ViewStyle; small?: boolean; danger?: boolean; active?: boolean }){
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button"
      style={({ pressed }) => [{ paddingVertical: small ? 8 : 12, paddingHorizontal: small ? 12 : 14, borderRadius: 13, borderWidth: 1, borderColor: active ? C.gold : C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? 'rgba(232,195,106,0.16)' : pressed ? C.card2 : 'transparent' }, style]}>
      <Text style={{ color: danger ? C.red : active ? C.gold2 : C.text, fontWeight: '700', fontSize: small ? 13 : 14 }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }){
  return <View style={[{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14 }, style]}>{children}</View>;
}

export function Label({ children, style }: { children: React.ReactNode; style?: TextStyle }){
  return <Text style={[{ color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }, style]}>{children}</Text>;
}

export function Avatar({ name, color, size = 34 }: { name: string; color: string; size?: number }){
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.ink, fontWeight: '900', fontSize: size * 0.44 }}>{(name.trim()[0] || '?').toUpperCase()}</Text>
    </View>
  );
}

export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange(v: boolean): void }){
  return (
    <Pressable onPress={() => { tap(); onChange(!value); }} accessibilityRole="switch" accessibilityState={{ checked: value }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{label}</Text>
        {!!sub && <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>{sub}</Text>}
      </View>
      <View style={{ width: 44, height: 26, borderRadius: 99, padding: 3, backgroundColor: value ? C.green : '#2f4a3f' }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', transform: [{ translateX: value ? 18 : 0 }] }} />
      </View>
    </Pressable>
  );
}

// A row of options, one selected
export function Segs<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; t: string }[]; onChange(v: T): void }){
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(o => <Ghost key={String(o.v)} small title={o.t} active={o.v === value} onPress={() => onChange(o.v)} />)}
    </View>
  );
}

// Number box with − / + and an optional sign switch
export function NumBox({ value, onChange, step = 1, min, max, signed, width = 64, big, compact }: { value: string; onChange(v: string): void; step?: number; min?: number; max?: number; signed?: boolean; width?: number; big?: boolean; compact?: boolean }){
  const sw = compact ? { width: 30 } : null;
  const n = Number(value) || 0;
  const clamp = (x: number) => Math.max(min ?? -1e9, Math.min(max ?? 1e9, x));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable onPress={() => { tap(); onChange(String(clamp(n - step))); }} style={[s.step, sw]} hitSlop={4} accessibilityLabel="Less"><Text style={s.stepT}>−</Text></Pressable>
      <TextInput value={value} onChangeText={t => onChange(t.replace(signed ? /[^0-9-]/g : /[^0-9]/g, '').replace(/(?!^)-/g, ''))}
        keyboardType={signed && Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'number-pad'} selectTextOnFocus
        style={[s.num, { width, fontSize: big ? 22 : 18 }]} placeholder="0" placeholderTextColor="#5f7a6d" />
      <Pressable onPress={() => { tap(); onChange(String(clamp(n + step))); }} style={[s.step, sw]} hitSlop={4} accessibilityLabel="More"><Text style={s.stepT}>+</Text></Pressable>
      {signed && Platform.OS !== 'ios' && <Pressable onPress={() => { tap(); onChange(String(-n)); }} style={[s.step, { width: 34 }]} accessibilityLabel="Change sign"><Text style={[s.stepT, { fontSize: 15 }]}>±</Text></Pressable>}
    </View>
  );
}

// Bottom sheet
export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose(): void; title: string; children: React.ReactNode; footer?: React.ReactNode }){
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: ins.bottom + 12, maxHeight: Dimensions.get('window').height * 0.9 }, Platform.OS === 'web' && { width: '100%', maxWidth: 520, alignSelf: 'center' }]}>
          <View style={{ alignItems: 'center', paddingTop: 8 }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.line }} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 }}>
            <Text style={{ flex: 1, color: C.text, fontSize: 19, fontWeight: '800', fontFamily: SERIF }}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Text style={{ color: C.muted, fontSize: 22 }}>✕</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 10 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {!!footer && <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Toasts
const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: React.ReactNode }){
  const [msg, setMsg] = useState('');
  const y = useRef(new Animated.Value(0)).current;
  const t = useRef<any>(null);
  const show = useCallback((m: string) => {
    setMsg(m); clearTimeout(t.current);
    Animated.spring(y, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
    t.current = setTimeout(() => Animated.timing(y, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 1900);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 96, alignSelf: 'center', opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
        <View style={{ backgroundColor: C.text, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 99 }}>
          <Text style={{ color: C.ink, fontWeight: '700', fontSize: 14 }}>{msg}</Text>
        </View>
      </Animated.View>
    </ToastCtx.Provider>
  );
}

// Confetti
export function Confetti({ run }: { run: number }){
  const { width, height } = Dimensions.get('window');
  const parts = useMemo(() => Array.from({ length: 70 }, () => ({
    v: new Animated.Value(0), c: PCOLORS[Math.floor(Math.random() * PCOLORS.length)],
    w: 6 + Math.random() * 7, h: 4 + Math.random() * 5,
    dx: (Math.random() - 0.5) * width * 1.1, dy: -(height * (0.2 + Math.random() * 0.35)), spin: (Math.random() - 0.5) * 12,
  })), [run]);
  useEffect(() => {
    if(!run) return;
    Animated.parallel(parts.map(p => Animated.timing(p.v, { toValue: 1, duration: 2300, easing: Easing.linear, useNativeDriver: true }))).start();
  }, [run]);
  if(!run) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {parts.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: width / 2, top: height * 0.42, width: p.w, height: p.h, backgroundColor: p.c, borderRadius: 1.5,
          opacity: p.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
            { translateY: p.v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, p.dy, p.dy + height * 0.9] }) },
            { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0rad', p.spin + 'rad'] }) },
          ],
        }} />
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  iconBtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  step: { width: 38, height: 40, borderRadius: 12, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  stepT: { color: C.text, fontSize: 20, fontWeight: '700' },
  num: { height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(0,0,0,0.25)', color: C.text, textAlign: 'center', fontWeight: '800', paddingHorizontal: 4 },
  sheet: { backgroundColor: '#10291f', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: C.line },
  input: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(0,0,0,0.25)', color: C.text, fontSize: 16 },
});
