import { useLocalSearchParams } from 'expo-router';
import { UserProfileScreen } from '../../src/components/profile/UserProfileScreen';

export default function UserProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <UserProfileScreen userId={String(id)} />;
}
