import type { ReactNode } from 'react';
import {
  RefreshControlProps,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from './Sky';
import { DOCK_GAP, DOCK_HEIGHT, fonts, palette, spacing, type ThemeName } from '../../theme/tokens';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  theme?: ThemeName;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

/**
 * Каркас экрана: космический фон, отступы под плавающий док.
 * Контент прокручивается, док и фон остаются на месте.
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  theme = 'space',
  style,
  contentStyle,
  refreshControl,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottom = DOCK_HEIGHT + insets.bottom + DOCK_GAP + 28;

  return (
    <View style={[s.root, style]}>
      <Sky theme={theme} />
      {scroll ? (
        <ScrollView
          style={s.root}
          contentContainerStyle={[
            {
              paddingTop: insets.top + 10,
              paddingHorizontal: padded ? spacing.lg : 0,
              paddingBottom: bottom,
              gap: spacing.lg,
            },
            contentStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View
          style={[
            s.root,
            {
              paddingTop: insets.top + 10,
              paddingHorizontal: padded ? spacing.lg : 0,
              paddingBottom: bottom,
            },
            contentStyle,
          ]}
        >
          {children}
        </View>
      )}
    </View>
  );
}

export function PageHeader({
  title,
  lead,
  eyebrow,
  right,
}: {
  title: string;
  lead?: string;
  eyebrow?: string;
  right?: ReactNode;
}) {
  return (
    <View style={s.header}>
      <View style={s.headerCopy}>
        {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
        <Text style={s.title}>{title}</Text>
        {lead ? <Text style={s.lead}>{lead}</Text> : null}
      </View>
      {right ? <View style={s.headerRight}>{right}</View> : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={s.sectionTitle}>{children}</Text>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  headerCopy: { flex: 1, gap: 6 },
  headerRight: { paddingTop: 2 },
  eyebrow: {
    color: palette.cyan,
    fontFamily: fonts.semibold,
    fontSize: 10,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  title: {
    color: palette.ink,
    fontFamily: fonts.display,
    fontSize: 24,
    letterSpacing: -0.4,
  },
  lead: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  sectionTitle: {
    color: palette.inkDim,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
});
