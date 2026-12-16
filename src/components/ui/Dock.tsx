import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DOCK_GAP, DOCK_HEIGHT, fonts, palette, radius, shadows } from '../../theme/tokens';

/**
 * Подмножество пропсов таб-бара Expo Router (SDK 58 отдаёт emitter и
 * navigateToTab вместо navigation). Своя структура не тянет внутренние типы.
 */
interface DockProps {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  emitter: {
    emit: (event: { type: 'tabPress' | 'tabLongPress'; target: string; canPreventDefault?: boolean }) => {
      type?: string;
      defaultPrevented?: boolean;
    };
  };
  navigateToTab: (routeKey: string) => void;
}

const LABELS: Record<string, string> = {
  feed: 'Лента',
  friends: 'Друзья',
  cards: 'Карточки',
  profile: 'Профиль',
  settings: 'Настройки',
};

const ICONS: Record<string, { on: keyof typeof Ionicons.glyphMap; off: keyof typeof Ionicons.glyphMap }> = {
  feed: { on: 'planet', off: 'planet-outline' },
  friends: { on: 'people', off: 'people-outline' },
  cards: { on: 'sparkles', off: 'sparkles-outline' },
  profile: { on: 'person', off: 'person-outline' },
  settings: { on: 'settings', off: 'settings-outline' },
};

/**
 * Плавающий док по центру — единственная навигация приложения.
 * Иконка + подпись, активная вкладка подсвечена бирюзовым.
 */
export function Dock({ state, emitter, navigateToTab }: DockProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[s.bar, { bottom: insets.bottom + DOCK_GAP }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const icon = ICONS[route.name] ?? ICONS.feed;
        const label = LABELS[route.name] ?? route.name;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={label}
            style={({ pressed }) => [s.tab, focused && s.tabActive, pressed && { opacity: 0.75 }]}
          >
            <Ionicons
              name={focused ? icon.on : icon.off}
              size={21}
              color={focused ? palette.cyan : palette.inkFaint}
            />
            <Text style={[s.label, focused && s.labelActive]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: DOCK_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(9, 6, 28, 0.97)',
    ...shadows.card,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 3,
    borderRadius: radius.field,
  },
  tabActive: { backgroundColor: 'rgba(99, 230, 255, 0.08)' },
  label: { color: palette.inkFaint, fontFamily: fonts.medium, fontSize: 9.5 },
  labelActive: { color: palette.cyan },
});
