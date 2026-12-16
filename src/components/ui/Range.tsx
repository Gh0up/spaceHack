import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { fonts, palette } from '../../theme/tokens';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Ползунок в стиле веба: трек, заполнение и круглая ручка. */
export function Range({ label, value, min, max, step = 1, disabled = false, onChange }: Props) {
  const [width, setWidth] = useState(0);
  const origin = useRef<{ x: number; value: number } | null>(null);

  const emit = (raw: number) => {
    const stepped = Math.round(raw / step) * step;
    onChange(clamp(stepped, min, max));
  };

  const valueAt = (x: number) => min + clamp(x / Math.max(width, 1), 0, 1) * (max - min);

  // Обработчики создаются на рендер и держат актуальные min/max/step.
  const handlers = {
    onStartShouldSetResponder: () => !disabled,
    onMoveShouldSetResponder: () => !disabled,
    onResponderGrant: (event: GestureResponderEvent) => {
      const x = event.nativeEvent.locationX;
      const next = valueAt(x);
      origin.current = { x, value: next };
      emit(next);
    },
    onResponderMove: (event: GestureResponderEvent) => {
      const start = origin.current;
      if (!start) return;
      const delta = ((event.nativeEvent.locationX - start.x) / Math.max(width, 1)) * (max - min);
      emit(start.value + delta);
    },
    onResponderRelease: () => {
      origin.current = null;
    },
    onResponderTerminate: () => {
      origin.current = null;
    },
  };

  const ratio = clamp((value - min) / Math.max(max - min, 1), 0, 1);
  const percent = `${Math.round(ratio * 100)}%`;

  return (
    <View style={[s.wrap, disabled && s.disabled]}>
      <View style={s.head}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.value}>{value}</Text>
      </View>
      <View
        style={s.touch}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value }}
        {...handlers}
      >
        <View style={s.track}>
          <View style={[s.fill, { width: percent }]} />
        </View>
        {width > 0 ? (
          <View style={[s.knob, { left: Math.max(0, Math.min(width - 18, ratio * width - 9)) }]} />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  disabled: { opacity: 0.42 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 12 },
  value: { color: palette.cyan, fontFamily: fonts.semibold, fontSize: 11.5 },
  touch: { height: 28, justifyContent: 'center' },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(168, 150, 255, 0.18)',
    overflow: 'hidden',
  },
  fill: { height: 4, borderRadius: 2, backgroundColor: palette.cyan },
  knob: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#E7F9FF',
    backgroundColor: palette.cyanDeep,
  },
});
