import React, { useEffect } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    Extrapolation,
    interpolate,
    SharedValue,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { colors } from '../../constants/colors';

const { width: W, height: H } = Dimensions.get('window');

/** Длительность заставки. Тот же таймлайн держит app/index.tsx. */
export const SPLASH_DURATION = 3000;

const TONES = ['#9BEAFF', '#8C74FF', '#5CA0FF'];
const DIAL_SIZE = Math.min(W, H) * 0.66;
const DIAL_RADIUS = DIAL_SIZE / 2;
const DIAL_TICKS = 44;
const ORB = Math.min(W, H) * 0.52;
const FILL = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

/** Детерминированный «шум» вместо Math.random — разметка не меняется между рендерами. */
function noise(i: number) {
    const value = Math.sin(i * 12.9898) * 43758.5453;
    return value - Math.floor(value);
}

const STREAKS = Array.from({ length: 38 }, (_, i) => ({
    left: ((i * 0.618034 + noise(i + 5) * 0.02) % 1) * W,
    phase: (i * 0.381966 + noise(i + 47) * 0.05) % 1,
    width: 1 + noise(i + 93) * 2.2,
    length: 26 + noise(i + 141) * 90,
    tone: i % TONES.length,
}));

const STARS = Array.from({ length: 54 }, (_, i) => ({
    left: noise(i + 201) * W,
    top: noise(i + 307) * H,
    size: 1 + Math.round(noise(i + 401) * 1.6),
    opacity: 0.18 + noise(i + 509) * 0.55,
}));

const DIAL = Array.from({ length: DIAL_TICKS }, (_, i) => {
    const angle = (Math.PI * 2 * i) / DIAL_TICKS;
    const major = i % 4 === 0;
    const width = major ? 2.5 : 1.5;
    const height = major ? 16 : 8;
    return {
        angle,
        width,
        height,
        left: DIAL_RADIUS + Math.sin(angle) * DIAL_RADIUS - width / 2,
        top: DIAL_RADIUS - Math.cos(angle) * DIAL_RADIUS - height / 2,
        major,
    };
});

const RAIL = ['РАЗГОН', 'ПРЫЖОК', 'ПРИБЫТИЕ'];

/**
 * 0 → 1: насколько «разогналась» машина времени.
 *
 * Обязательно worklet: функция вызывается внутри useAnimatedStyle на UI-потоке.
 * Без директивы Reanimated 4 падает с «Tried to synchronously call a Remote Function».
 */
function boostAt(progress: number) {
    'worklet';
    return interpolate(
        progress,
        [0, 0.3, 0.44, 0.56, 0.74, 0.9, 1],
        [0, 0.22, 1, 0.94, 0.3, 0.06, 0.04],
        Extrapolation.CLAMP,
    );
}

/**
 * Мягкое «облако»: сумма вложенных кругов вместо радиального градиента,
 * которого в чистом React Native нет. Без blur и blend mode — дёшево для GPU.
 */
function Glob({ size, color, alpha }: { size: number; color: string; alpha: number }) {
    const steps = 9;
    return (
        <View style={[s.glob, { width: size, height: size }]} pointerEvents="none">
            {Array.from({ length: steps }, (_, i) => {
                const diameter = size * (0.2 + 0.8 * (i / (steps - 1)));
                return (
                    <View
                        key={i}
                        style={{
                            position: 'absolute',
                            left: (size - diameter) / 2,
                            top: (size - diameter) / 2,
                            width: diameter,
                            height: diameter,
                            borderRadius: diameter,
                            backgroundColor: color,
                            opacity: alpha,
                        }}
                    />
                );
            })}
        </View>
    );
}

function Streak({
    streak,
    cycle,
    progress,
}: {
    streak: (typeof STREAKS)[number];
    cycle: SharedValue<number>;
    progress: SharedValue<number>;
}) {
    const style = useAnimatedStyle(() => {
        const boost = boostAt(progress.value);
        const position = (cycle.value + streak.phase) % 1;
        const travel = -0.3 * H + position * 1.6 * H;
        const stretch = 1 + boost * 7;
        const edge = Math.sin(position * Math.PI);
        return {
            opacity: (0.14 + 0.6 * boost) * (0.35 + 0.65 * edge),
            transform: [{ rotate: '9deg' }, { translateY: travel }, { scaleY: stretch }],
        };
    });

    return (
        <Animated.View
            style={[
                s.streak,
                {
                    left: streak.left,
                    width: streak.width,
                    height: streak.length,
                    backgroundColor: TONES[streak.tone],
                },
                style,
            ]}
        />
    );
}

function Dial({ progress, cycle }: { progress: SharedValue<number>; cycle: SharedValue<number> }) {
    const style = useAnimatedStyle(() => ({
        opacity: interpolate(progress.value, [0, 0.12, 0.62, 0.74, 1], [0.25, 0.6, 0.42, 0.1, 0.06], Extrapolation.CLAMP),
        transform: [
            { scale: interpolate(progress.value, [0, 0.45, 0.6, 1], [1, 1.08, 1.5, 1.06], Extrapolation.CLAMP) },
            { rotate: `${interpolate(cycle.value, [0, 1], [0, 110], Extrapolation.CLAMP)}deg` },
        ],
    }));

    return (
        <Animated.View style={[s.dial, style]} pointerEvents="none">
            <View style={s.dialRing} />
            {DIAL.map((tick, i) => (
                <View
                    key={i}
                    style={[
                        s.dialTick,
                        tick.major ? s.dialTickMajor : null,
                        {
                            width: tick.width,
                            height: tick.height,
                            left: tick.left,
                            top: tick.top,
                            transform: [{ rotate: `${(tick.angle * 180) / Math.PI}deg` }],
                        },
                    ]}
                />
            ))}
        </Animated.View>
    );
}

function RailItem({
    label,
    index,
    progress,
}: {
    label: string;
    index: number;
    progress: SharedValue<number>;
}) {
    // useAnimatedStyle — хук, поэтому он живёт в компоненте, а не внутри map.
    const style = useAnimatedStyle(() => {
        const start = 0.12 + index * 0.28;
        return {
            opacity: interpolate(
                progress.value,
                [start - 0.1, start, start + 0.22, start + 0.34],
                [0.22, 1, 1, 0.22],
                Extrapolation.CLAMP,
            ),
        };
    });

    return (
        <Animated.View style={[s.railItem, style]}>
            <View style={s.railDot} />
            <Text style={s.railLabel}>{label}</Text>
        </Animated.View>
    );
}

function Rail({ progress }: { progress: SharedValue<number> }) {
    return (
        <View style={s.rail} pointerEvents="none">
            {RAIL.map((label, index) => (
                <RailItem key={label} label={label} index={index} progress={progress} />
            ))}
        </View>
    );
}

function Flash({ progress }: { progress: SharedValue<number> }) {
    const style = useAnimatedStyle(() => ({
        opacity: interpolate(progress.value, [0.41, 0.46, 0.5, 0.56], [0, 0.28, 0.2, 0], Extrapolation.CLAMP),
    }));
    return <Animated.View style={[s.flash, style]} pointerEvents="none" />;
}

export default function TimeMachineSplash({ onSkip }: { onSkip?: () => void }) {
    // Системная настройка «меньше движения»: сразу показываем кадр прибытия.
    const reducedMotion = useReducedMotion();
    const progress = useSharedValue(0);
    const cycle = useSharedValue(0);

    useEffect(() => {
        if (reducedMotion) {
            progress.value = 1;
            cycle.value = 0.86;
            return;
        }
        progress.value = withTiming(1, { duration: SPLASH_DURATION, easing: Easing.linear });
        cycle.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.linear }), -1, false);
    }, [cycle, progress, reducedMotion]);

    const orbStyle = useAnimatedStyle(() => {
        const pulse = 1 + Math.sin(cycle.value * Math.PI * 2) * 0.03;
        return {
            transform: [
                {
                    scale:
                        interpolate(
                            progress.value,
                            [0, 0.36, 0.48, 0.6, 0.78, 1],
                            [0.4, 0.62, 1.9, 1.15, 1, 0.92],
                            Extrapolation.CLAMP,
                        ) * pulse,
                },
            ],
            opacity: interpolate(progress.value, [0, 0.1, 0.6, 0.72, 1], [0, 0.9, 0.7, 0.05, 0.04], Extrapolation.CLAMP),
        };
    });

    const yearStyle = useAnimatedStyle(() => ({
        opacity: interpolate(progress.value, [0.3, 0.4, 0.5, 0.62], [0, 1, 1, 0], Extrapolation.CLAMP),
        transform: [
            { scale: interpolate(progress.value, [0.3, 0.62], [0.86, 2.6], Extrapolation.CLAMP) },
            { translateY: interpolate(progress.value, [0.3, 0.62], [0, -60], Extrapolation.CLAMP) },
        ],
    }));

    const brandStyle = useAnimatedStyle(() => ({
        opacity: interpolate(progress.value, [0.7, 0.86], [0, 1], Extrapolation.CLAMP),
        transform: [{ translateY: interpolate(progress.value, [0.7, 0.92], [22, 0], Extrapolation.CLAMP) }],
    }));

    const hintStyle = useAnimatedStyle(() => ({
        opacity: interpolate(progress.value, [0.18, 0.34, 0.82, 0.92], [0, 0.55, 0.55, 0], Extrapolation.CLAMP),
    }));

    return (
        <Pressable
            style={s.root}
            onPress={onSkip}
            accessibilityRole="button"
            accessibilityLabel="Пропустить заставку"
        >
            <View style={s.space} />

            <View style={[s.globWrap, s.globOne]}>
                <Glob size={W * 1.5} color="#3A2380" alpha={0.05} />
            </View>
            <View style={[s.globWrap, s.globTwo]}>
                <Glob size={W * 1.3} color="#0E4B72" alpha={0.05} />
            </View>

            <View style={s.stars} pointerEvents="none">
                {STARS.map((star, i) => (
                    <View
                        key={i}
                        style={[
                            s.star,
                            {
                                left: star.left,
                                top: star.top,
                                width: star.size,
                                height: star.size,
                                borderRadius: star.size,
                                opacity: star.opacity,
                            },
                        ]}
                    />
                ))}
            </View>

            {STREAKS.map((streak, i) => (
                <Streak key={i} streak={streak} cycle={cycle} progress={progress} />
            ))}

            <Flash progress={progress} />

            <Dial progress={progress} cycle={cycle} />

            <Animated.View style={[s.orb, orbStyle]} pointerEvents="none">
                <View style={[s.orbRing, s.orbRingOuter]} />
                <View style={[s.orbRing, s.orbRingInner]} />
                <View style={s.orbCore} />
            </Animated.View>

            <Animated.Text style={[s.year, yearStyle]} pointerEvents="none">
                2026
            </Animated.Text>

            <Animated.View style={[s.planet, brandStyle]} pointerEvents="none" />

            <Animated.View style={[s.halo, brandStyle]} pointerEvents="none">
                <Glob size={W * 1.05} color="#5B3FE0" alpha={0.032} />
            </Animated.View>

            <Animated.View style={[s.brand, brandStyle]} pointerEvents="none">
                <View style={s.brandRule} />
                <Text style={s.brandEyebrow}>машина времени</Text>
                <Text style={s.brandTitle}>
                    space<Text style={s.brandTitleAccent}>Hack</Text>
                </Text>
                <Text style={s.brandLead}>Вход на орбиту</Text>
            </Animated.View>

            <Rail progress={progress} />

            <Animated.View style={[s.hint, hintStyle]} pointerEvents="none">
                <Text style={s.hintText}>нажмите, чтобы пропустить</Text>
            </Animated.View>
        </Pressable>
    );
}

const s = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    space: { ...FILL, backgroundColor: '#070714' },
    globWrap: { position: 'absolute' },
    glob: { alignItems: 'center', justifyContent: 'center' },
    globOne: { left: -W * 0.85, top: -H * 0.22 },
    globTwo: { right: -W * 0.95, bottom: -H * 0.18 },
    stars: { ...FILL },
    star: { position: 'absolute', backgroundColor: '#CFD8FF' },
    streak: { position: 'absolute', top: -180, borderRadius: 4 },
    dial: {
        position: 'absolute',
        width: DIAL_SIZE,
        height: DIAL_SIZE,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dialRing: {
        ...FILL,
        borderRadius: DIAL_RADIUS,
        borderWidth: 1,
        borderColor: 'rgba(140, 170, 255, 0.16)',
    },
    dialTick: {
        position: 'absolute',
        borderRadius: 2,
        backgroundColor: '#8FC6FF',
        opacity: 0.45,
    },
    dialTickMajor: { backgroundColor: '#CFE8FF', opacity: 0.85 },
    orb: {
        position: 'absolute',
        width: ORB,
        height: ORB,
        alignItems: 'center',
        justifyContent: 'center',
    },
    orbRing: { position: 'absolute', borderRadius: 9999, borderWidth: 1 },
    orbRingOuter: { width: ORB, height: ORB, borderColor: 'rgba(160, 200, 255, 0.32)' },
    orbRingInner: { width: ORB * 0.72, height: ORB * 0.72, borderColor: 'rgba(123, 92, 255, 0.5)' },
    orbCore: { width: ORB * 0.4, height: ORB * 0.4, borderRadius: 9999, backgroundColor: '#4B34C9', opacity: 0.5 },
    planet: {
        position: 'absolute',
        right: -W * 0.22,
        top: H * 0.045,
        width: W * 0.6,
        height: W * 0.6,
        borderRadius: 9999,
        borderWidth: 1,
        borderColor: 'rgba(124, 92, 255, 0.22)',
        backgroundColor: '#100E26',
    },
    year: {
        position: 'absolute',
        color: '#EAF2FF',
        fontSize: 58,
        fontWeight: '800',
        letterSpacing: 6,
        opacity: 0,
    },
    halo: { position: 'absolute', left: -W * 0.025, top: (H - W * 1.05) / 2, width: W * 1.05, height: W * 1.05 },
    brand: { position: 'absolute', alignItems: 'center', paddingHorizontal: 32 },
    brandRule: { width: 34, height: 2, borderRadius: 2, backgroundColor: '#7B5CFF', marginBottom: 18 },
    brandEyebrow: {
        color: '#9FB4FF',
        fontSize: 11,
        letterSpacing: 4,
        textTransform: 'uppercase',
        marginBottom: 10,
    },
    brandTitle: { color: colors.text, fontSize: 38, fontWeight: '800', letterSpacing: 0.5 },
    brandTitleAccent: { color: '#9B8AFF' },
    brandLead: { color: 'rgba(226, 232, 255, 0.55)', fontSize: 13, letterSpacing: 2, marginTop: 10 },
    rail: {
        position: 'absolute',
        bottom: 54,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 18,
    },
    railItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    railDot: { width: 4, height: 4, borderRadius: 4, backgroundColor: '#5CA0FF' },
    railLabel: { color: 'rgba(200, 214, 255, 0.72)', fontSize: 9, letterSpacing: 2 },
    hint: { position: 'absolute', bottom: 26 },
    hintText: { color: 'rgba(160, 176, 220, 0.6)', fontSize: 10, letterSpacing: 1.5 },
    flash: { ...FILL, backgroundColor: '#D6E6FF' },
});
