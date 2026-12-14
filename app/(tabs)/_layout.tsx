import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../public/src/constants/colors';

const iconColor = (color: unknown) =>
  typeof color === 'string' ? color : colors.text;

export default function MainTabs() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Лента',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" color={iconColor(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="friends"
        options={{
          title: 'Друзья',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={iconColor(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Профиль',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={iconColor(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="cards"
        options={{
          title: 'Карточки',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="albums-outline" color={iconColor(color)} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}