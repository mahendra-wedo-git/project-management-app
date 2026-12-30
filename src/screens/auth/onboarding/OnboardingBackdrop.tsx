import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import {
  ONBOARDING_SLIDES,
  getOnboardingSurfacePalette,
} from './onboardingData';

interface OnboardingBackdropProps {
  width: number;
  height: number;
  isDark: boolean;
  progress: SharedValue<number>;
  ambient: SharedValue<number>;
  dragY: SharedValue<number>;
}

const DOT_COLS = 8;
const DOT_ROWS = 10;

/**
 * Continuous spatial backdrop with cross-morphing radial glow orbs,
 * subtle rotating orbital arcs, and parallax blueprint dot matrix.
 */
export const OnboardingBackdrop: React.FC<OnboardingBackdropProps> = ({
  width,
  height,
  isDark,
  progress,
  ambient,
  dragY,
}) => {
  const palette = getOnboardingSurfacePalette(isDark);
  const orbSize = Math.max(width * 1.15, 420);
  const stageCenterY = height * 0.34;

  const gridDots = useMemo(() => {
    const pts: Array<{ cx: number; cy: number; key: string }> = [];
    const padX = width * 0.08;
    const padY = height * 0.07;
    const spanW = width - padX * 2;
    const spanH = height * 0.56;
    for (let r = 0; r < DOT_ROWS; r++) {
      for (let c = 0; c < DOT_COLS; c++) {
        pts.push({
          cx: padX + (spanW / (DOT_COLS - 1)) * c,
          cy: padY + (spanH / (DOT_ROWS - 1)) * r,
          key: `${r}-${c}`,
        });
      }
    }
    return pts;
  }, [width, height]);

  // Slide 0 Blue orb
  const orb0Style = useAnimatedStyle(() => {
    const opacity = interpolate(
      progress.value,
      [-0.4, 0, 1, 1.8],
      [0.5, 1, 0.14, 0],
      Extrapolation.CLAMP,
    );
    const tx = interpolate(
      progress.value,
      [0, 1, 2],
      [-orbSize * 0.18, -orbSize * 0.48, -orbSize * 0.58],
    );
    const breath = interpolate(ambient.value, [0, 1], [0.96, 1.05]);
    const ty = interpolate(ambient.value, [0, 1], [-10, 12]);
    return {
      opacity,
      transform: [
        { translateX: tx },
        { translateY: ty + dragY.value * 0.12 },
        { scale: breath },
      ],
    };
  });

  // Slide 1 Emerald orb
  const orb1Style = useAnimatedStyle(() => {
    const opacity = interpolate(
      progress.value,
      [0, 0.75, 1, 1.9, 2.2],
      [0, 0.88, 1, 0.2, 0],
      Extrapolation.CLAMP,
    );
    const tx = interpolate(
      progress.value,
      [0, 1, 2],
      [orbSize * 0.35, -orbSize * 0.04, -orbSize * 0.45],
    );
    const breath = interpolate(ambient.value, [0, 1], [1.04, 0.96]);
    const ty = interpolate(ambient.value, [0, 1], [14, -12]);
    return {
      opacity,
      transform: [
        { translateX: tx },
        { translateY: ty + dragY.value * 0.1 },
        { scale: breath },
      ],
    };
  });

  // Slide 2 Violet orb
  const orb2Style = useAnimatedStyle(() => {
    const opacity = interpolate(
      progress.value,
      [0.6, 1.2, 2, 2.4],
      [0, 0.25, 1, 0.85],
      Extrapolation.CLAMP,
    );
    const tx = interpolate(
      progress.value,
      [0, 1, 2],
      [orbSize * 0.55, orbSize * 0.32, -orbSize * 0.14],
    );
    const breath = interpolate(ambient.value, [0, 1], [0.95, 1.06]);
    const ty = interpolate(ambient.value, [0, 1], [-8, 14]);
    return {
      opacity,
      transform: [
        { translateX: tx },
        { translateY: ty + dragY.value * 0.14 },
        { scale: breath },
      ],
    };
  });

  // Secondary bottom-right soft glow that shifts diagonally across slides
  const accentBlobStyle = useAnimatedStyle(() => {
    const tx = interpolate(progress.value, [0, 1, 2], [width * 0.24, -width * 0.22, width * 0.1]);
    const ty = interpolate(progress.value, [0, 1, 2], [0, -28, 18]);
    const scale = interpolate(progress.value, [0, 1, 2], [0.9, 1.12, 1.0]);
    const opacity = isDark ? 0.55 : 0.42;
    return {
      opacity,
      transform: [{ translateX: tx }, { translateY: ty }, { scale }],
    };
  });

  // Subtle parallax dot matrix
  const gridStyle = useAnimatedStyle(() => {
    const tx = interpolate(progress.value, [0, 1, 2], [18, 0, -18]);
    const ty = interpolate(ambient.value, [0, 1], [0, -8]);
    const opacity = interpolate(
      progress.value,
      [0, 0.5, 1, 1.5, 2],
      [0.95, 0.55, 0.8, 0.55, 0.9],
      Extrapolation.CLAMP,
    );
    return {
      opacity,
      transform: [{ translateX: tx }, { translateY: ty }],
    };
  });

  // Architectural rotating rings centered behind hero visual
  const ringStyle = useAnimatedStyle(() => {
    const rot = interpolate(progress.value, [0, 1, 2], [-18, 42, 108]);
    const ambientRot = interpolate(ambient.value, [0, 1], [0, 6]);
    const scale = interpolate(
      progress.value,
      [0, 0.5, 1, 1.5, 2],
      [0.96, 1.12, 1.04, 0.9, 1.08],
    );
    const opacity = interpolate(
      progress.value,
      [0, 1, 2],
      [0.72, 1, 0.65],
      Extrapolation.CLAMP,
    );
    return {
      opacity,
      transform: [
        { rotate: `${rot + ambientRot}deg` },
        { scale },
      ],
    };
  });

  const ringSize = Math.min(width * 0.94, 380);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.bg }]} pointerEvents="none">
      {/* Glow Orb 0: Electric Blue */}
      <Animated.View
        style={[
          styles.orb,
          {
            width: orbSize,
            height: orbSize,
            top: stageCenterY - orbSize * 0.54,
            left: width * 0.5,
          },
          orb0Style,
        ]}>
        <Svg width={orbSize} height={orbSize}>
          <Defs>
            <RadialGradient id="glow0" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={
                  isDark
                    ? ONBOARDING_SLIDES[0].accent.glowDark
                    : ONBOARDING_SLIDES[0].accent.glowLight
                }
                stopOpacity="1"
              />
              <Stop offset="55%" stopColor="#325ECC" stopOpacity={isDark ? '0.09' : '0.04'} />
              <Stop offset="100%" stopColor="#325ECC" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={orbSize / 2} cy={orbSize / 2} r={orbSize / 2} fill="url(#glow0)" />
        </Svg>
      </Animated.View>

      {/* Glow Orb 1: Timely Cobalt Blue */}
      <Animated.View
        style={[
          styles.orb,
          {
            width: orbSize,
            height: orbSize,
            top: stageCenterY - orbSize * 0.5,
            left: width * 0.5,
          },
          orb1Style,
        ]}>
        <Svg width={orbSize} height={orbSize}>
          <Defs>
            <RadialGradient id="glow1" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={
                  isDark
                    ? ONBOARDING_SLIDES[1].accent.glowDark
                    : ONBOARDING_SLIDES[1].accent.glowLight
                }
                stopOpacity="1"
              />
              <Stop offset="55%" stopColor="#325ECC" stopOpacity={isDark ? '0.09' : '0.04'} />
              <Stop offset="100%" stopColor="#325ECC" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={orbSize / 2} cy={orbSize / 2} r={orbSize / 2} fill="url(#glow1)" />
        </Svg>
      </Animated.View>

      {/* Glow Orb 2: Deep Sapphire Blue */}
      <Animated.View
        style={[
          styles.orb,
          {
            width: orbSize,
            height: orbSize,
            top: stageCenterY - orbSize * 0.52,
            left: width * 0.5,
          },
          orb2Style,
        ]}>
        <Svg width={orbSize} height={orbSize}>
          <Defs>
            <RadialGradient id="glow2" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={
                  isDark
                    ? ONBOARDING_SLIDES[2].accent.glowDark
                    : ONBOARDING_SLIDES[2].accent.glowLight
                }
                stopOpacity="1"
              />
              <Stop offset="55%" stopColor="#2C53B3" stopOpacity={isDark ? '0.1' : '0.04'} />
              <Stop offset="100%" stopColor="#2C53B3" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={orbSize / 2} cy={orbSize / 2} r={orbSize / 2} fill="url(#glow2)" />
        </Svg>
      </Animated.View>

      {/* Lower ambient counter-glow */}
      <Animated.View
        style={[
          styles.orb,
          {
            width: orbSize * 0.72,
            height: orbSize * 0.72,
            bottom: -orbSize * 0.25,
            left: width * 0.5 - orbSize * 0.36,
          },
          accentBlobStyle,
        ]}>
        <Svg width={orbSize * 0.72} height={orbSize * 0.72}>
          <Defs>
            <RadialGradient id="glowBottom" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={isDark ? '#3F76FF' : '#60A5FA'}
                stopOpacity={isDark ? '0.26' : '0.14'}
              />
              <Stop offset="100%" stopColor="#3F76FF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle
            cx={(orbSize * 0.72) / 2}
            cy={(orbSize * 0.72) / 2}
            r={(orbSize * 0.72) / 2}
            fill="url(#glowBottom)"
          />
        </Svg>
      </Animated.View>

      {/* Parallax blueprint dot grid */}
      <Animated.View style={[StyleSheet.absoluteFill, gridStyle]}>
        <Svg width={width} height={height * 0.68}>
          {gridDots.map(pt => (
            <Circle key={pt.key} cx={pt.cx} cy={pt.cy} r={1.35} fill={palette.gridDot} />
          ))}
        </Svg>
      </Animated.View>

      {/* Rotating geometric orbital frame */}
      <Animated.View
        style={[
          styles.ringFrame,
          {
            width: ringSize,
            height: ringSize,
            top: stageCenterY - ringSize / 2,
            left: (width - ringSize) / 2,
          },
          ringStyle,
        ]}>
        <Svg width={ringSize} height={ringSize} viewBox="0 0 360 360">
          <Circle
            cx="180"
            cy="180"
            r="168"
            stroke={palette.ringStroke}
            strokeWidth="1"
            strokeDasharray="6 10"
            fill="none"
          />
          <Circle
            cx="180"
            cy="180"
            r="128"
            stroke={palette.ringStroke}
            strokeWidth="0.9"
            fill="none"
          />
          <G opacity="0.55">
            <Line x1="180" y1="6" x2="180" y2="26" stroke={palette.ringStroke} strokeWidth="1" />
            <Line x1="180" y1="334" x2="180" y2="354" stroke={palette.ringStroke} strokeWidth="1" />
            <Line x1="6" y1="180" x2="26" y2="180" stroke={palette.ringStroke} strokeWidth="1" />
            <Line x1="334" y1="180" x2="354" y2="180" stroke={palette.ringStroke} strokeWidth="1" />
          </G>
          <Circle cx="180" cy="12" r="3.5" fill={isDark ? '#6591FF' : '#3F76FF'} opacity="0.7" />
          <Circle cx="308" cy="180" r="2.8" fill={isDark ? '#6591FF' : '#3F76FF'} opacity="0.55" />
          <Circle cx="92" cy="272" r="3" fill={isDark ? '#6591FF' : '#3F76FF'} opacity="0.6" />
        </Svg>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  orb: {
    position: 'absolute',
  },
  ringFrame: {
    position: 'absolute',
  },
});
