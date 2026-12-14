import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import TimeMachineSplash from '../public/src/screens/splash/TimeMachineSplash';
import { useAuthStore } from '../public/src/store/useAuthStore';

export default function SplashRoute() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const isLoading = useAuthStore((s) => s.isLoading);

  useEffect(() => {
    if (isLoading) return;
    const t = setTimeout(() => {
      router.replace(token ? '/(tabs)/feed' : '/(auth)/login');
    }, 2600);
    return () => clearTimeout(t);
  }, [token, isLoading]);

  return <TimeMachineSplash />;
}