import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import TimeMachineSplash from '../src/screens/splash/TimeMachineSplash';
import { useAuthStore } from '../src/store/useAuthStore';

export default function SplashRoute() {
  const router = useRouter();
  const { status } = useAuthStore();

  useEffect(() => {
    const t = setTimeout(() => {
      if (status === 'authed') router.replace('/(tabs)/feed');
      else router.replace('/(auth)/login');
    }, 2600);
    return () => clearTimeout(t);
  }, [status]);

  return <TimeMachineSplash />;
}