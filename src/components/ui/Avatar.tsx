import { memo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts } from '../../theme/tokens';
import { TINTS, initials, type DemoPerson } from '../../logic/demoPeople';

type Tint = DemoPerson['tint'];

const TINT_KEYS: Tint[] = ['violet', 'blue', 'cyan', 'orchid'];

function tintFor(seed: string): Tint {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return TINT_KEYS[hash % TINT_KEYS.length];
}

interface Props {
  name: string;
  username?: string | null;
  uri?: string | null;
  size?: number;
  tint?: Tint;
  /** Градиентное кольцо вокруг аватара — как у друзей в ленте. */
  ring?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Аватар: фото, а без фото — инициалы на градиенте из палитры профиля. */
export const Avatar = memo(function Avatar({
  name,
  username,
  uri,
  size = 44,
  tint,
  ring = false,
  style,
}: Props) {
  const palette = TINTS[tint ?? tintFor(username || name)];
  const label = initials(name || username || '?');
  const radius = size / 2;
  const ringPad = ring ? 2 : 0;

  return (
    <View
      style={[
        {
          width: size + ringPad * 2,
          height: size + ringPad * 2,
          borderRadius: radius + ringPad,
          // Кольцо-градиент рисуется квадратом и без обрезки торчит по углам.
          overflow: 'hidden',
        },
        ring && { padding: ringPad },
        style,
      ]}
    >
      {ring ? (
        <LinearGradient
          colors={['#63E6FF', '#8B6DFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: palette[0],
        }}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={{ width: size, height: size }}
            contentFit="cover"
            transition={180}
          />
        ) : (
          <LinearGradient
            colors={palette}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontFamily: fonts.semibold,
                fontSize: Math.round(size * 0.36),
                letterSpacing: 0.4,
              }}
            >
              {label}
            </Text>
          </LinearGradient>
        )}
      </View>
    </View>
  );
});
