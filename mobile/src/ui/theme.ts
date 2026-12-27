import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useApp } from '../lib/store';

export const C = {
  bg: '#0a1f18', felt: '#12402f', card: 'rgba(255,255,255,0.06)', card2: 'rgba(255,255,255,0.1)', line: 'rgba(255,255,255,0.12)',
  text: '#f4efe0', muted: '#a7b7ad', gold: '#e8c36a', gold2: '#f6dc98', red: '#ff7a6b', green: '#4cd39b', ink: '#1a1408',
};
export const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, "Times New Roman", serif' });

export function tap(){ if(Platform.OS !== 'web' && useApp.getState().haptics) Haptics.selectionAsync().catch(() => {}); }
export function thud(){ if(Platform.OS !== 'web' && useApp.getState().haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); }
export function yay(){ if(Platform.OS !== 'web' && useApp.getState().haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
