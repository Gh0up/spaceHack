import React, { useEffect } from 'react';
import { View, StyleSheet, Image, Dimensions } from 'react-native';
import Animated, {
    useSharedValue, useAnimatedStyle, withTiming, withDelay, withSequence,
    withRepeat, Easing, interpolate, Extrapolation, SharedValue,
} from 'react-native-reanimated';
import { colors } from '../../constants/colors';

const { width: W, height: H } = Dimensions.get('window');

// Слои из assets/time-machine/
const layers = [
    require('../../../assets/time-machine/layer-1-bg.png'),
    require('../../../assets/time-machine/layer-2-mid.png'),
    require('../../../assets/time-machine/layer-3-fg.png'),
    require('../../../assets/time-machine/layer-4-particles.png'),
    require('../../../assets/time-machine/layer-5-overlay.png'),
];

function Layer({ src, index, progress }: { src: any; index: number; progress: SharedValue<number> }) {
    const style = useAnimatedStyle(() => {
        // Параллакс: чем дальше слой, тем меньше сдвиг. Частицы и overlay — быстрее.
        const speed = [0.15, 0.3, 0.5, 1.0, 0.8][index];
        const translateY = interpolate(progress.value, [0, 1], [H * 0.4 * speed, -H * 0.4 * speed], Extrapolation.CLAMP);
        const scale = interpolate(progress.value, [0, 1], [1.15 - index * 0.02, 1 + index * 0.02]);
        const opacity = interpolate(progress.value, [0, 0.1, 0.9, 1], [0, 1, 1, 0]);
        return { transform: [{ translateY }, { scale }], opacity };
    });

    return (
        <Animated.Image
            source={src}
            resizeMode="cover"
            style={[StyleSheet.absoluteFill, style]}
            blurRadius={index === 0 ? 2 : 0}
        />
    );
}

// Центральный «портал»
function Portal({ pulse }: { pulse: SharedValue<number> }) {
    const style = useAnimatedStyle(() => ({
        transform: [{ scale: pulse.value }],
        opacity: 0.9,
    }));
    return <Animated.View style={[s.portal, style]} />;
}

export default function TimeMachineSplash() {
    const progress = useSharedValue(0);
    const pulse = useSharedValue(0.6);

    useEffect(() => {
        // Основная таймлайн-анимация 2.6s
        progress.value = withTiming(1, { duration: 2600, easing: Easing.bezier(0.2, 0, 0.2, 1) });
        // Пульс портала
        pulse.value = withSequence(
            withTiming(1.2, { duration: 900, easing: Easing.out(Easing.cubic) }),
            withRepeat(withTiming(0.85, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true),
        );
    }, []);

    return (
        <View style={s.root}>
            {layers.map((src, i) => (
                <Layer key={i} src={src} index={i} progress={progress} />
            ))}
            <Portal pulse={pulse} />
            <Animated.Text style={s.title}>SpaceHack</Animated.Text>
        </View>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    portal: {
        width: W * 0.55, height: W * 0.55, borderRadius: W,
        backgroundColor: colors.primary,
        opacity: 0.25,
        shadowColor: colors.primary,
        shadowOpacity: 1, shadowRadius: 40, shadowOffset: { width: 0, height: 0 },
        elevation: 20,
    },
    title: { position: 'absolute', color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: 4 },
});