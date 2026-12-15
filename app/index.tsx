import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import TimeMachineSplash from '../src/screens/splash/TimeMachineSplash';
import { useAuthStore } from '../src/store/useAuthStore';

export default function SplashRoute() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const isLoading = useAuthStore((s) => s.isLoading);

  useEffect(() => {
    if (isLoading) return;
    const timeout = setTimeout(() => {
      router.replace(accessToken ? '/(tabs)/feed' : '/(auth)/login');
    }, 2600);
    return () => clearTimeout(timeout);
  }, [accessToken, isLoading, router]);

  return <TimeMachineSplash />;
}
