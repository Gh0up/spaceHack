import { Redirect, Tabs } from 'expo-router';
import TimeMachineSplash from '../../src/screens/splash/TimeMachineSplash';
import { Dock } from '../../src/components/ui/Dock';
import { useAuthStore } from '../../src/store/useAuthStore';
import { palette } from '../../src/theme/tokens';

export default function MainTabs() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const isRestoring = useAuthStore((s) => s.isRestoring);

  if (isRestoring) return <TimeMachineSplash />;
  if (!accessToken) return <Redirect href="/(auth)/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.void },
      }}
      tabBar={(props) => <Dock {...props} />}
    >
      <Tabs.Screen name="feed" options={{ title: 'Лента' }} />
      <Tabs.Screen name="friends" options={{ title: 'Друзья' }} />
      <Tabs.Screen name="cards" options={{ title: 'Карточки' }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль' }} />
      <Tabs.Screen name="settings" options={{ title: 'Настройки' }} />
    </Tabs>
  );
}
