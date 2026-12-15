import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from '../src/navigation/RootNavigator';
import { initServerUrl } from '../src/api/server';
import { colors } from '../src/constants/colors';

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  // Сначала читаем сохранённый адрес сервера, иначе первый запрос уйдёт не туда.
  useEffect(() => {
    void initServerUrl().finally(() => setReady(true));
  }, []);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RootNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}