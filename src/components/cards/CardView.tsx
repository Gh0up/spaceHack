import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts } from '../../theme/tokens';
import {
  CARD_FORMATS,
  hexToRgba,
  type CardDesign,
} from '../../logic/cardTemplates';

const STAR_SEED = Array.from({ length: 46 }, (_, i) => {
  const noise = (n: number) => {
    const value = Math.sin(n * 12.9898) * 43758.5453;
    return value - Math.floor(value);
  };
  return {
    left: noise(i * 5 + 2),
    top: noise(i * 5 + 3) * 0.8,
    size: 0.6 + noise(i * 5 + 4) * 1.9,
    alpha: 0.2 + noise(i * 7 + 9) * 0.55,
  };
});

interface Props {
  design: CardDesign;
  name: string;
  quote: string;
  photoUri?: string | null;
  width: number;
  /** Жесты перетаскивания текста вешает экран студии. */
  textHandlers?: Record<string, unknown>;
}

function Logo({ width, accent }: { width: number; accent: string }) {
  const r = width * 0.014;
  return (
    <View style={{ position: 'absolute', left: width * 0.064, top: width * 0.064 }}>
      <View
        style={{
          position: 'absolute',
          left: -r * 1.6,
          top: -r * 0.4,
          width: r * 4.6,
          height: r * 2,
          borderRadius: r,
          borderWidth: 1.4,
          borderColor: hexToRgba(accent, 0.9),
          transform: [{ rotate: '-17deg' }],
        }}
      />
      <LinearGradient
        colors={['#E7DCFF', '#7A5CFF']}
        style={{ width: r * 2, height: r * 2, borderRadius: r }}
      />
      <Text
        numberOfLines={1}
        style={{
          position: 'absolute',
          left: r * 3.2,
          top: -r * 0.2,
          width: width * 0.55,
          color: 'rgba(244, 241, 255, 0.94)',
          fontFamily: fonts.display,
          fontSize: Math.max(9, width * 0.031),
          letterSpacing: -0.2,
        }}
      >
        spaceHack
      </Text>
    </View>
  );
}

function Planet({ design, width, height }: { design: CardDesign; width: number; height: number }) {
  if (design.planet === 'none' || design.template.flat) return null;
  const radius = width * 0.235 * design.planetScale;
  const cx = design.planet === 'right' ? width * 0.83 : width * 0.17;
  const low = design.layout === 'top';
  const cy = height * (low ? 0.7 : 0.29);

  return (
    <View style={{ position: 'absolute', left: cx - radius * 2.1, top: cy - radius * 2.1 }}>
      <View
        style={{
          width: radius * 4.2,
          height: radius * 4.2,
          borderRadius: radius * 2.1,
          backgroundColor: hexToRgba(design.accent, 0.1),
        }}
      />
      <LinearGradient
        colors={['#EFE6FF', '#A98BFF', '#4C2F9C']}
        start={{ x: 0.15, y: 0.1 }}
        end={{ x: 0.9, y: 0.95 }}
        style={{
          position: 'absolute',
          left: radius * 1.1,
          top: radius * 1.1,
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
        }}
      />
    </View>
  );
}

/** Планетарные кольца — отдельным слоем, чтобы не масштабировать планету. */
function Rings({ design, width, height }: { design: CardDesign; width: number; height: number }) {
  if (design.planet === 'none' || design.template.flat) return null;
  const radius = width * 0.235 * design.planetScale;
  const cx = design.planet === 'right' ? width * 0.83 : width * 0.17;
  const cy = height * (design.layout === 'top' ? 0.7 : 0.29);

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: cx - radius * 1.9,
        top: cy - radius * 0.45,
        width: radius * 3.8,
        height: radius * 0.9,
        transform: [{ rotate: '-17deg' }],
      }}
    >
      <View
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          borderRadius: radius,
          borderWidth: Math.max(1, width * 0.004),
          borderColor: hexToRgba(design.accent, 0.75),
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: '8%',
          top: '16%',
          width: '84%',
          height: '68%',
          borderRadius: radius,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.34)',
        }}
      />
    </View>
  );
}

export const CardView = memo(function CardView({
  design,
  name,
  quote,
  photoUri,
  width,
  textHandlers,
}: Props) {
  const ratio = CARD_FORMATS.find((item) => item.key === design.format)?.ratio ?? 1.25;
  const height = width * ratio;
  const pad = width * 0.064;
  const hasPhoto = Boolean(photoUri);
  const coverPhoto = hasPhoto && design.photoMode === 'cover';
  const framedPhoto = hasPhoto && design.photoMode === 'frame';
  const veilAlpha = Math.min(0.95, design.veil / 100);
  const bodySize = Math.max(9, width * 0.031);
  const nameSize = Math.max(17, width * 0.082);

  const namePlacement =
    design.layout === 'classic'
      ? { bottom: pad * 1.3 + bodySize * 5.1 }
      : design.layout === 'center'
        ? { top: height * 0.4 }
        : { top: pad + width * (design.showLogo ? 0.108 : 0.045) };

  const nameBox = StyleSheet.flatten([
    { position: 'absolute' as const, left: pad, right: pad },
    namePlacement,
    { transform: [{ translateX: width * design.textX }, { translateY: height * design.textY }] },
  ]);

  const quotePlacement =
    design.layout === 'classic'
      ? { bottom: pad * 1.3 }
      : design.layout === 'split'
        ? { bottom: pad * 1.4 }
        : { top: ((namePlacement as { top?: number }).top ?? 0) + nameSize * 2.3 + 10 };

  const quoteBox = StyleSheet.flatten([
    { position: 'absolute' as const, left: pad, right: pad },
    quotePlacement,
    { transform: [{ translateX: width * design.textX }, { translateY: height * design.textY }] },
  ]);

  return (
    <View style={{ width, height, borderRadius: 18, overflow: 'hidden' }}>
      {coverPhoto && photoUri ? (
        <View style={StyleSheet.absoluteFill}>
          <Image
            source={{ uri: photoUri }}
            style={{
              width,
              height,
              transform: [{ scale: design.photoZoom }, { translateY: ((design.photoShift - 50) / 100) * height * 0.25 }],
            }}
            contentFit="cover"
          />
          <LinearGradient
            colors={[
              hexToRgba(design.template.colors[0], 0.35),
              hexToRgba(design.template.colors[2], 0.5),
            ]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : (
        <LinearGradient
          colors={design.template.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      {!coverPhoto && !design.template.flat ? (
        <>
          <View
            style={{
              position: 'absolute',
              left: width * 0.05,
              top: height * 0.02,
              width: width * 0.9,
              height: width * 0.9,
              borderRadius: width * 0.45,
              backgroundColor: hexToRgba(design.accent, 0.07),
            }}
          />
          {STAR_SEED.map((star, index) => (
            <View
              key={index}
              style={{
                position: 'absolute',
                left: star.left * width,
                top: star.top * height,
                width: star.size,
                height: star.size,
                borderRadius: star.size,
                backgroundColor: '#FFFFFF',
                opacity: star.alpha,
              }}
            />
          ))}
          <Planet design={design} width={width} height={height} />
          <Rings design={design} width={width} height={height} />
        </>
      ) : null}

      {/* Затемнение под текст — по раскладке. */}
      <LinearGradient
        pointerEvents="none"
        colors={
          design.layout === 'top'
            ? [`rgba(6,4,20,${veilAlpha})`, `rgba(6,4,20,${veilAlpha * 0.5})`, 'rgba(6,4,20,0)']
            : ['rgba(6,4,20,0)', `rgba(6,4,20,${veilAlpha * 0.55})`, `rgba(6,4,20,${veilAlpha})`]
        }
        locations={design.layout === 'top' ? [0, 0.5, 1] : [0, 0.45, 1]}
        start={{ x: 0.5, y: design.layout === 'top' ? 0 : 0.3 }}
        end={{ x: 0.5, y: design.layout === 'top' ? 0.75 : 1 }}
        style={StyleSheet.absoluteFill}
      />

      {framedPhoto && photoUri ? (
        <View
          style={{
            position: 'absolute',
            right: pad * 0.9,
            top: pad + width * 0.12,
            width: width * 0.4 + 14,
            paddingBottom: 16,
            paddingTop: 7,
            paddingHorizontal: 7,
            borderRadius: width * 0.018,
            backgroundColor: 'rgba(248, 245, 255, 0.94)',
            transform: [{ rotate: '-3.7deg' }],
          }}
        >
          <Image
            source={{ uri: photoUri }}
            style={{ width: '100%', aspectRatio: 1 / 1.14, borderRadius: width * 0.01 }}
            contentFit="cover"
          />
          <Text
            style={{
              marginTop: 8,
              textAlign: 'center',
              color: 'rgba(24, 14, 52, 0.78)',
              fontFamily: fonts.medium,
              fontSize: Math.max(8, width * 0.024),
            }}
          >
            spaceHack
          </Text>
        </View>
      ) : null}

      {/* Орбита внизу — держит композицию. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: width * 0.2,
          top: height * 0.84,
          width: width * 1.04,
          height: width * 0.3,
          borderRadius: width,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.1)',
          transform: [{ rotate: '-12deg' }],
        }}
      />

      {design.showLogo ? <Logo width={width} accent={design.accent} /> : null}

      <View {...(textHandlers as object | undefined)} style={nameBox as never}>
        <Text
          numberOfLines={2}
          style={{
            color: '#FFFFFF',
            fontFamily: fonts.display,
            fontSize: nameSize,
            lineHeight: nameSize * 1.12,
            letterSpacing: -0.5,
            textAlign: design.layout === 'center' ? 'center' : 'left',
            textShadowColor: 'rgba(4, 2, 20, 0.45)',
            textShadowRadius: 14,
          }}
        >
          {name.trim() || 'Без имени'}
        </Text>
      </View>

      {design.showQuote && quote.trim() ? (
        <View
          pointerEvents="none"
          style={[
            quoteBox as never,
            design.layout === 'center' ? { alignItems: 'center' } : null,
          ]}
        >
          <Text
            numberOfLines={design.layout === 'split' ? 2 : 3}
            style={{
              color: 'rgba(244, 241, 255, 0.82)',
              fontFamily: fonts.body,
              fontSize: bodySize,
              lineHeight: bodySize * 1.5,
              textAlign: design.layout === 'center' ? 'center' : 'left',
            }}
          >
            {quote.trim()}
          </Text>
        </View>
      ) : null}

      {design.showFrame ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: pad * 0.55,
            top: pad * 0.55,
            right: pad * 0.55,
            bottom: pad * 0.55,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
            borderRadius: 14,
          }}
        />
      ) : null}
    </View>
  );
});
