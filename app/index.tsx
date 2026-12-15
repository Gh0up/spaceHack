import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import TimeMachineSplash, { SPLASH_DURATION } from '../src/screens/splash/TimeMachineSplash';
import { useAuthStore } from '../src/store/useAuthStore';

export default function SplashRoute() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const isRestoring = useAuthStore((s) => s.isRestoring);
  const navigate = useCallback(() => {
    router.replace(accessToken ? '/(tabs)/feed' : '/(auth)/login');
  }, [accessToken, router]);
  const left = useRef(false);

  useEffect(() => {
    if (isRestoring) return;
    const timeout = setTimeout(() => {
      if (left.current) return;
      left.current = true;
      navigate();
    }, SPLASH_DURATION + 200);
    return () => clearTimeout(timeout);
  }, [isRestoring, navigate]);

  return (
    <TimeMachineSplash
      onSkip={() => {
        if (left.current || isRestoring) return;
        left.current = true;
        navigate();
      }}
    />
  );
}
