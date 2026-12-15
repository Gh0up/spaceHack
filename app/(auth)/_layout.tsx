import { Redirect, Stack } from 'expo-router';
import TimeMachineSplash from '../../src/screens/splash/TimeMachineSplash';
import { useAuthStore } from '../../src/store/useAuthStore';

export default function AuthLayout() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const isRestoring = useAuthStore((s) => s.isRestoring);

  if (isRestoring) return <TimeMachineSplash />;
  if (accessToken) return <Redirect href="/(tabs)/feed" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
