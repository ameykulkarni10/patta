import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, UIManager, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '../ui/kit';
import { C } from '../ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
if(Platform.OS === 'android') try{ UIManager.setLayoutAnimationEnabledExperimental?.(true); }catch(e){}

export default function Root(){
  useEffect(() => { setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 50); }, []);
  const web = Platform.OS === 'web';
  return (
    <View style={{ flex: 1, backgroundColor: web ? '#06130e' : C.bg }}>
      <View style={web ? { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', overflow: 'hidden' } : { flex: 1 }}>
        <SafeAreaProvider>
          <ToastHost>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
              <Stack.Screen name="index" options={{ animation: 'fade' }} />
            </Stack>
          </ToastHost>
        </SafeAreaProvider>
      </View>
    </View>
  );
}
