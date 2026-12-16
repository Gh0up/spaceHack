import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from '../src/navigation/RootNavigator';
import { initServerUrl } from '../src/api/server';
import { usePrefsStore } from '../src/store/usePrefsStore';
import { useAppFonts } from '../src/theme/fonts';
import { palette } from '../src/theme/tokens';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const { loaded: fontsLoaded } = useAppFonts();
  const hydratePrefs = usePrefsStore((state) => state.hydrate);

  // Сначала читаем сохранённый адрес сервера и локальные настройки:
  // первый запрос и первый рендер не должны уходить с дефолтами.
  useEffect(() => {
    void Promise.all([initServerUrl(), hydratePrefs()]).finally(() => setReady(true));
  }, [hydratePrefs]);

  if (!ready || !fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: palette.void }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RootNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
