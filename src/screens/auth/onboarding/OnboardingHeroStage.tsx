import React from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import {
  Calendar,
  Check,
  Clock,
  Flame,
  Layers,
  Sparkles,
  TrendingUp,
} from 'lucide-react-native';
import { ImageAssets, SvgAssets } from '../../../assets';
import { CustomText } from '../../../components/CustomText';
import { getOnboardingSurfacePalette } from './onboardingData';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

interface OnboardingHeroStageProps {
  width: number;
  isDark: boolean;
  progress: SharedValue<number>;
  ambient: SharedValue<number>;
  dragY: SharedValue<number>;
}

const cardShadow = (isDark: boolean, tint: string) =>
  Platform.select({
    ios: {
      shadowColor: isDark ? tint : '#1E293B',
      shadowOffset: { width: 0, height: isDark ? 14 : 16 },
      shadowOpacity: isDark ? 0.28 : 0.14,
      shadowRadius: isDark ? 26 : 24,
    },
    android: {
      elevation: 10,
    },
    default: {},
  });

const chipShadow = (isDark: boolean) =>
  Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.35 : 0.12,
      shadowRadius: 14,
    },
    android: {
      elevation: 6,
    },
    default: {},
  });

const IssuesScene: React.FC<{
  cardWidth: number;
  isDark: boolean;
  progress: SharedValue<number>;
  ambient: SharedValue<number>;
  dragY: SharedValue<number>;
}> = ({ cardWidth, isDark, progress, ambient, dragY }) => {
  const palette = getOnboardingSurfacePalette(isDark);

  const stageStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = interpolate(p, [-0.5, 0, 0.55, 0.95], [0.4, 1, 0.35, 0], Extrapolation.CLAMP);
    const scale = interpolate(p, [-0.5, 0, 0.85], [0.9, 1, 0.78], Extrapolation.CLAMP);
    const tx = interpolate(p, [-0.5, 0, 1], [80, 0, -cardWidth * 0.42]);
    const ty = interpolate(p, [0, 1], [0, -24]) + dragY.value * 0.12;
    const rotY = interpolate(p, [-0.5, 0, 0.9], [-22, 0, 32], Extrapolation.CLAMP);
    const rotZ = interpolate(p, [0, 0.9], [-1, -8], Extrapolation.CLAMP);
    const rotX = interpolate(dragY.value, [-120, 0, 120], [6, 0, -5], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [
        { perspective: 1100 },
        { translateX: tx },
        { translateY: ty },
        { rotateX: `${rotX}deg` },
        { rotateY: `${rotY}deg` },
        { rotateZ: `${rotZ}deg` },
        { scale },
      ],
    };
  });

  // Layered depth cards fanning underneath hero card
  const backCard1Style = useAnimatedStyle(() => {
    const p = progress.value;
    const float = interpolate(ambient.value, [0, 1], [0, -4]);
    const spread = interpolate(p, [0, 0.6], [1, 0.15], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: -14 * spread },
        { translateY: -22 * spread + float },
        { rotateZ: `${-6.5 * spread}deg` },
        { scale: 0.9 },
      ],
      opacity: interpolate(p, [0, 0.75], [isDark ? 0.65 : 0.82, 0], Extrapolation.CLAMP),
    };
  });

  const backCard2Style = useAnimatedStyle(() => {
    const p = progress.value;
    const float = interpolate(ambient.value, [0, 1], [0, 5]);
    const spread = interpolate(p, [0, 0.6], [1, 0.15], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: 16 * spread },
        { translateY: 22 * spread + float },
        { rotateZ: `${5.5 * spread}deg` },
        { scale: 0.92 },
      ],
      opacity: interpolate(p, [0, 0.75], [isDark ? 0.52 : 0.7, 0], Extrapolation.CLAMP),
    };
  });

  const floatTopRightStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [-5, 6]);
    const tx = interpolate(progress.value, [0, 0.7], [0, 56], Extrapolation.CLAMP);
    const ty = interpolate(progress.value, [0, 0.7], [0, -34], Extrapolation.CLAMP);
    const scale = interpolate(progress.value, [0, 0.6], [1, 0.65], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: tx }, { translateY: bob + ty + dragY.value * 0.22 }, { scale }],
    };
  });

  const floatBottomLeftStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [6, -5]);
    const tx = interpolate(progress.value, [0, 0.7], [0, -64], Extrapolation.CLAMP);
    const ty = interpolate(progress.value, [0, 0.7], [0, 28], Extrapolation.CLAMP);
    const scale = interpolate(progress.value, [0, 0.6], [1, 0.65], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: tx }, { translateY: bob + ty + dragY.value * 0.18 }, { scale }],
    };
  });

  const floatBottomRightStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [-4, 5]);
    const tx = interpolate(progress.value, [0, 0.7], [0, 48], Extrapolation.CLAMP);
    const ty = interpolate(progress.value, [0, 0.7], [0, 40], Extrapolation.CLAMP);
    const scale = interpolate(progress.value, [0, 0.6], [1, 0.6], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: tx }, { translateY: bob + ty + dragY.value * 0.25 }, { scale }],
    };
  });

  const floatTopLeftStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [5, -6]);
    const tx = interpolate(progress.value, [0, 0.7], [0, -48], Extrapolation.CLAMP);
    const rot = interpolate(ambient.value, [0, 1], [-6, 6]);
    return {
      transform: [
        { translateX: tx },
        { translateY: bob + dragY.value * 0.2 },
        { rotateZ: `${rot}deg` },
      ],
    };
  });

  const pointerEventsStyle = useAnimatedStyle(() => ({
    zIndex: progress.value < 0.5 ? 3 : 1,
  }));

  return (
    <Animated.View style={[styles.sceneAbsolute, pointerEventsStyle]} pointerEvents="none">
      <Animated.View style={[styles.sceneInner, stageStyle]}>
        {/* Back Deck Layer 2 */}
        <Animated.View
          style={[
            styles.deckCard,
            {
              width: cardWidth,
              backgroundColor: isDark ? '#101422' : '#EBF1FD',
              borderColor: isDark ? 'rgba(63,118,255,0.22)' : 'rgba(63,118,255,0.18)',
            },
            backCard2Style,
          ]}>
          <View style={[styles.skeletonRow, { width: '42%', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(63,118,255,0.14)' }]} />
          <View style={[styles.skeletonRow, styles.mt8, { width: '78%', height: 10, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)' }]} />
        </Animated.View>

        {/* Back Deck Layer 1 */}
        <Animated.View
          style={[
            styles.deckCard,
            {
              width: cardWidth,
              backgroundColor: isDark ? '#131A2C' : '#F6F9FF',
              borderColor: isDark ? 'rgba(96,165,250,0.26)' : 'rgba(63,118,255,0.22)',
            },
            backCard1Style,
          ]}>
          <View style={styles.rowBetween}>
            <CustomText fontSize={11} weight="Semibold" overrideColor color={isDark ? '#8CADFF' : '#2F5AC6'}>
              TIM-244
            </CustomText>
            <View style={[styles.miniPill, { backgroundColor: 'rgba(47,90,198,0.12)' }]}>
              <CustomText fontSize={10} weight="Semibold" overrideColor color={isDark ? '#8CADFF' : '#2F5AC6'}>
                Done
              </CustomText>
            </View>
          </View>
          <View style={[styles.skeletonRow, styles.mt10, { width: '68%', backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)' }]} />
        </Animated.View>

        {/* Primary Hero Issue Card */}
        <View
          style={[
            styles.heroCardShadow,
            cardShadow(isDark, '#2F5AC6'),
            { width: cardWidth },
          ]}>
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: isDark ? 'rgba(101,145,255,0.34)' : 'rgba(47,90,198,0.2)',
              },
            ]}>
            {/* Top Accent Hairline */}
            <View style={[styles.cardTopAccent, { backgroundColor: '#2F5AC6' }]} />

            <View style={styles.rowBetween}>
              <View style={[styles.keyBadge, { backgroundColor: 'rgba(47,90,198,0.12)' }]}>
                <SvgAssets.issuesIcon width={12} height={12} color="#2F5AC6" />
                <CustomText
                  fontSize={11}
                  weight="Bold"
                  overrideColor
                  color={isDark ? '#8CADFF' : '#2F5AC6'}
                  style={styles.ml4}>
                  TIM-248
                </CustomText>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: 'rgba(47,90,198,0.12)' }]}>
                <View style={[styles.statusDot, { backgroundColor: '#2F5AC6' }]} />
                <CustomText
                  fontSize={11}
                  weight="Semibold"
                  overrideColor
                  color={isDark ? '#8CADFF' : '#2F5AC6'}>
                  In Progress
                </CustomText>
              </View>
            </View>

            <CustomText
              fontSize={17}
              lineHeight={22}
              weight="Bold"
              overrideColor
              color={palette.textPrimary}
              style={styles.mt12}>
              Redesign mobile welcome journey
            </CustomText>

            <CustomText
              fontSize={12}
              lineHeight={17}
              overrideColor
              color={palette.textSecondary}
              style={styles.mt6}>
              Interactive transitions, depth cards & live progress states.
            </CustomText>

            {/* Subtasks mini bar */}
            <View style={styles.mt12}>
              <View style={styles.rowBetween}>
                <CustomText fontSize={11} weight="Medium" overrideColor color={palette.textMuted}>
                  Sub-issues
                </CustomText>
                <CustomText fontSize={11} weight="Semibold" overrideColor color={palette.textPrimary}>
                  4 / 5 done
                </CustomText>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: palette.trackBg }]}>
                <View style={[styles.progressFill, { width: '80%', backgroundColor: '#2F5AC6' }]} />
              </View>
            </View>

            {/* Bottom meta row */}
            <View style={[styles.rowBetween, styles.mt12]}>
              <View style={styles.avatarStack}>
                <Image
                  source={ImageAssets.avatar2}
                  style={[styles.avatar, { borderColor: palette.surfaceElevated }]}
                />
                <Image
                  source={ImageAssets.avatar1}
                  style={[styles.avatar, styles.avatarOverlap, { borderColor: palette.surfaceElevated }]}
                />
                <View
                  style={[
                    styles.avatar,
                    styles.avatarOverlap,
                    styles.avatarPlus,
                    {
                      backgroundColor: isDark ? '#252B3B' : '#EEF2FF',
                      borderColor: palette.surfaceElevated,
                    },
                  ]}>
                  <CustomText fontSize={10} weight="Bold" overrideColor color={palette.textPrimary}>
                    +3
                  </CustomText>
                </View>
              </View>
              <View style={[styles.miniPill, { backgroundColor: palette.surfaceMuted }]}>
                <CustomText fontSize={11} weight="Semibold" overrideColor color={palette.textSecondary}>
                  3 pts
                </CustomText>
              </View>
            </View>
          </View>
        </View>

        {/* Floating Orbital Badge: Priority (Top-Right) */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.chipTopRight,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#172138' : '#FFFFFF',
              borderColor: isDark ? 'rgba(101,145,255,0.45)' : 'rgba(47,90,198,0.26)',
            },
            floatTopRightStyle,
          ]}>
          <Flame size={13} color={isDark ? '#8CADFF' : '#2F5AC6'} />
          <CustomText fontSize={11.5} weight="Bold" overrideColor color={palette.textPrimary} style={styles.ml5}>
            High Priority
          </CustomText>
        </Animated.View>

        {/* Floating Orbital Orb: Check (Top-Left) */}
        <Animated.View
          style={[
            styles.floatingOrb,
            styles.orbTopLeft,
            chipShadow(isDark),
            {
              backgroundColor: '#2F5AC6',
            },
            floatTopLeftStyle,
          ]}>
          <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
        </Animated.View>

        {/* Floating Orbital Badge: Label (Bottom-Left) */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.chipBottomLeft,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#172138' : '#FFFFFF',
              borderColor: isDark ? 'rgba(121,159,255,0.42)' : 'rgba(47,90,198,0.22)',
            },
            floatBottomLeftStyle,
          ]}>
          <View style={[styles.colorDot, { backgroundColor: '#2F5AC6' }]} />
          <CustomText fontSize={11.5} weight="Semibold" overrideColor color={palette.textPrimary} style={styles.ml6}>
            Design · UI/UX
          </CustomText>
        </Animated.View>

        {/* Floating Orbital Badge: Due Date (Bottom-Right) */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.chipBottomRight,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#172138' : '#FFFFFF',
              borderColor: isDark ? 'rgba(101,145,255,0.42)' : 'rgba(47,90,198,0.22)',
            },
            floatBottomRightStyle,
          ]}>
          <Calendar size={12.5} color="#2F5AC6" />
          <CustomText fontSize={11.5} weight="Semibold" overrideColor color={palette.textPrimary} style={styles.ml5}>
            Today · 4h
          </CustomText>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

const CyclesScene: React.FC<{
  cardWidth: number;
  isDark: boolean;
  progress: SharedValue<number>;
  ambient: SharedValue<number>;
  dragY: SharedValue<number>;
}> = ({ cardWidth, isDark, progress, ambient, dragY }) => {
  const palette = getOnboardingSurfacePalette(isDark);
  const ringDiameter = Math.min(cardWidth + 32, 336);
  const ringRadius = ringDiameter / 2 - 12;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const sparkLength = 290;

  const stageStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = interpolate(p, [0.1, 0.65, 1, 1.45, 1.9], [0, 0.55, 1, 0.45, 0], Extrapolation.CLAMP);
    const scale = interpolate(p, [0, 1, 2], [0.76, 1, 0.8], Extrapolation.CLAMP);
    const tx = interpolate(p, [0, 1, 2], [cardWidth * 0.42, 0, -cardWidth * 0.4]);
    const ty = interpolate(p, [0, 1, 2], [24, 0, -24]) + dragY.value * 0.12;
    const rotY = interpolate(p, [0, 1, 2], [-30, 0, 28], Extrapolation.CLAMP);
    const rotX = interpolate(dragY.value, [-120, 0, 120], [6, 0, -5], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [
        { perspective: 1100 },
        { translateX: tx },
        { translateY: ty },
        { rotateX: `${rotX}deg` },
        { rotateY: `${rotY}deg` },
        { scale },
      ],
    };
  });

  // Animated radial progress ring draws smoothly as user lands on Slide 1
  const animatedRingProps = useAnimatedProps(() => {
    const focus = 1 - Math.min(1, Math.abs(progress.value - 1));
    const draw = 0.72 * focus;
    return {
      strokeDashoffset: ringCircumference * (1 - draw),
    };
  });

  // Animated sparkline path draw
  const animatedSparkProps = useAnimatedProps(() => {
    const focus = 1 - Math.min(1, Math.abs(progress.value - 1));
    return {
      strokeDashoffset: sparkLength * (1 - focus),
    };
  });

  const ringRotateStyle = useAnimatedStyle(() => {
    const rot = interpolate(progress.value, [0, 1, 2], [-75, 0, 75]);
    const pulse = interpolate(ambient.value, [0, 1], [0.985, 1.02]);
    return {
      transform: [{ rotate: `${rot}deg` }, { scale: pulse }],
    };
  });

  const chipVelocityStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [-5, 5]);
    const offset = interpolate(progress.value, [0.4, 1, 1.6], [40, 0, -40], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: offset }, { translateY: bob + dragY.value * 0.22 }],
    };
  });

  const chipCountdownStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [5, -5]);
    const offset = interpolate(progress.value, [0.4, 1, 1.6], [-40, 0, 40], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: offset }, { translateY: bob + dragY.value * 0.18 }],
    };
  });

  const satelliteStyle = useAnimatedStyle(() => {
    const rot = interpolate(ambient.value, [0, 1], [-8, 8]);
    const pRot = interpolate(progress.value, [0, 1, 2], [-45, 0, 45]);
    return {
      transform: [{ rotate: `${pRot + rot}deg` }],
    };
  });

  const pointerEventsStyle = useAnimatedStyle(() => ({
    zIndex: progress.value >= 0.5 && progress.value < 1.5 ? 3 : 1,
  }));

  return (
    <Animated.View style={[styles.sceneAbsolute, pointerEventsStyle]} pointerEvents="none">
      <Animated.View style={[styles.sceneInner, stageStyle]}>
        {/* Animated Orbital Sprint Ring */}
        <Animated.View
          style={[
            styles.cycleRingWrap,
            { width: ringDiameter, height: ringDiameter },
            ringRotateStyle,
          ]}>
          <Svg width={ringDiameter} height={ringDiameter}>
            <Defs>
              <SvgLinearGradient id="cycleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#2C53B3" />
                <Stop offset="55%" stopColor="#2F5AC6" />
                <Stop offset="100%" stopColor="#6591FF" />
              </SvgLinearGradient>
            </Defs>
            {/* Track Circle */}
            <Circle
              cx={ringDiameter / 2}
              cy={ringDiameter / 2}
              r={ringRadius}
              stroke={isDark ? 'rgba(63,118,255,0.2)' : 'rgba(63,118,255,0.16)'}
              strokeWidth={8}
              fill="none"
            />
            {/* Animated Sweep */}
            <AnimatedCircle
              cx={ringDiameter / 2}
              cy={ringDiameter / 2}
              r={ringRadius}
              stroke="url(#cycleGrad)"
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={`${ringCircumference} ${ringCircumference}`}
              animatedProps={animatedRingProps}
              fill="none"
              transform={`rotate(-90 ${ringDiameter / 2} ${ringDiameter / 2})`}
            />
          </Svg>
        </Animated.View>

        {/* Orbiting satellite node */}
        <Animated.View
          style={[
            styles.cycleRingWrap,
            { width: ringDiameter, height: ringDiameter },
            satelliteStyle,
          ]}>
          <View
            style={[
              styles.satelliteDot,
              chipShadow(isDark),
              {
                top: 4,
                left: ringDiameter / 2 - 7,
                backgroundColor: '#2F5AC6',
                borderColor: palette.surfaceElevated,
              },
            ]}
          />
          <View
            style={[
              styles.satelliteDotSm,
              {
                bottom: 24,
                right: 36,
                backgroundColor: '#6591FF',
              },
            ]}
          />
        </Animated.View>

        {/* Central Cycle Card */}
        <View
          style={[
            styles.heroCardShadow,
            cardShadow(isDark, '#2F5AC6'),
            { width: cardWidth - 14 },
          ]}>
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: isDark ? 'rgba(101,145,255,0.34)' : 'rgba(47,90,198,0.2)',
              },
            ]}>
            <View style={[styles.cardTopAccent, { backgroundColor: '#2F5AC6' }]} />

          <View style={styles.rowBetween}>
            <View style={styles.rowCenter}>
              <View style={[styles.iconTile, { backgroundColor: 'rgba(47,90,198,0.12)' }]}>
                <SvgAssets.cyclesIcon width={18} height={18} color="#2F5AC6" />
              </View>
              <View style={styles.ml10}>
                <CustomText fontSize={15} weight="Bold" overrideColor color={palette.textPrimary}>
                  Release 2.4
                </CustomText>
                <CustomText fontSize={11.5} overrideColor color={palette.textMuted}>
                  Active Sprint · 72%
                </CustomText>
              </View>
            </View>
            <View style={[styles.livePill, { backgroundColor: 'rgba(47,90,198,0.12)' }]}>
              <View style={[styles.statusDot, { backgroundColor: '#2F5AC6' }]} />
              <CustomText fontSize={10.5} weight="Bold" overrideColor color={isDark ? '#8CADFF' : '#2F5AC6'}>
                LIVE
              </CustomText>
            </View>
          </View>

          {/* Animated Velocity Sparkline */}
          <View
            style={[
              styles.sparkContainer,
              {
                backgroundColor: isDark ? 'rgba(47,90,198,0.1)' : 'rgba(47,90,198,0.05)',
                borderColor: isDark ? 'rgba(101,145,255,0.22)' : 'rgba(47,90,198,0.12)',
              },
            ]}>
            <Svg width="100%" height={56} viewBox="0 0 240 56" preserveAspectRatio="none">
              <Defs>
                <SvgLinearGradient id="sparkFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor="#2F5AC6" stopOpacity="0.28" />
                  <Stop offset="100%" stopColor="#2F5AC6" stopOpacity="0.0" />
                </SvgLinearGradient>
              </Defs>
              <Line
                x1="0"
                y1="28"
                x2="240"
                y2="28"
                stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'}
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <Path
                d="M 0 46 C 36 42, 46 30, 78 32 C 110 34, 122 18, 154 20 C 184 22, 204 10, 240 8 L 240 56 L 0 56 Z"
                fill="url(#sparkFill)"
              />
              <AnimatedPath
                d="M 0 46 C 36 42, 46 30, 78 32 C 110 34, 122 18, 154 20 C 184 22, 204 10, 240 8"
                stroke="#2F5AC6"
                strokeWidth={2.5}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${sparkLength} ${sparkLength}`}
                animatedProps={animatedSparkProps}
              />
              <Circle cx="236" cy="9" r="3.5" fill="#2F5AC6" />
            </Svg>
          </View>

          <View style={[styles.rowBetween, styles.mt12]}>
            <View>
              <CustomText fontSize={11} overrideColor color={palette.textMuted}>
                Completed
              </CustomText>
              <CustomText fontSize={13} weight="Bold" overrideColor color={palette.textPrimary}>
                18 / 24 issues
              </CustomText>
            </View>
            <View style={styles.avatarStack}>
              <Image
                source={ImageAssets.avatar1}
                style={[styles.avatarSm, { borderColor: palette.surfaceElevated }]}
              />
              <Image
                source={ImageAssets.avatar2}
                style={[styles.avatarSm, styles.avatarOverlapSm, { borderColor: palette.surfaceElevated }]}
              />
            </View>
          </View>
          </View>
        </View>

        {/* Floating Momentum Chip */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.cycleVelocityPos,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#172138' : '#FFFFFF',
              borderColor: isDark ? 'rgba(101,145,255,0.45)' : 'rgba(47,90,198,0.26)',
            },
            chipVelocityStyle,
          ]}>
          <TrendingUp size={13} color="#2F5AC6" />
          <CustomText fontSize={11.5} weight="Bold" overrideColor color={isDark ? '#8CADFF' : '#2F5AC6'} style={styles.ml5}>
            +28% velocity
          </CustomText>
        </Animated.View>

        {/* Floating Countdown Chip */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.cycleCountdownPos,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#172238' : '#FFFFFF',
              borderColor: isDark ? 'rgba(121,159,255,0.4)' : 'rgba(47,90,198,0.22)',
            },
            chipCountdownStyle,
          ]}>
          <Clock size={12.5} color="#2F5AC6" />
          <CustomText fontSize={11.5} weight="Semibold" overrideColor color={palette.textPrimary} style={styles.ml5}>
            5 days left
          </CustomText>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

const MODULES_MOCK = [
  {
    name: 'Core Engine',
    meta: '14 issues · v3.0',
    pct: 0.84,
    pctLabel: '84%',
    color: '#2F5AC6',
  },
  {
    name: 'Design System',
    meta: '9 issues · Tokens',
    pct: 0.64,
    pctLabel: '64%',
    color: '#2F5AC6',
  },
  {
    name: 'Analytics Hub',
    meta: '6 issues · Live',
    pct: 0.42,
    pctLabel: '42%',
    color: '#2F5AC6',
  },
];

const ModulesScene: React.FC<{
  cardWidth: number;
  isDark: boolean;
  progress: SharedValue<number>;
  ambient: SharedValue<number>;
  dragY: SharedValue<number>;
}> = ({ cardWidth, isDark, progress, ambient, dragY }) => {
  const palette = getOnboardingSurfacePalette(isDark);

  const stageStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = interpolate(p, [1.05, 1.55, 2, 2.5], [0, 0.6, 1, 0.65], Extrapolation.CLAMP);
    const scale = interpolate(p, [1, 2, 2.5], [0.8, 1, 0.94], Extrapolation.CLAMP);
    const tx = interpolate(p, [1, 2, 2.5], [cardWidth * 0.4, 0, -40]);
    const rotY = interpolate(p, [1, 2, 2.5], [-28, 0, 16], Extrapolation.CLAMP);
    const rotX = interpolate(dragY.value, [-120, 0, 120], [6, 0, -5], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [
        { perspective: 1100 },
        { translateX: tx },
        { translateY: dragY.value * 0.1 },
        { rotateX: `${rotX}deg` },
        { rotateY: `${rotY}deg` },
        { scale },
      ],
    };
  });

  // Each module plate fans out independently with Z-depth feel
  const plate0Style = useAnimatedStyle(() => {
    const spread = interpolate(progress.value, [1.1, 2], [0, 1], Extrapolation.CLAMP);
    const bob = interpolate(ambient.value, [0, 1], [-3, 4]);
    return {
      transform: [
        { translateX: interpolate(spread, [0, 1], [-36, -12]) },
        { translateY: interpolate(spread, [0, 1], [38, -76]) + bob },
        { rotateZ: `${interpolate(spread, [0, 1], [-8, -2.5])}deg` },
        { scale: interpolate(spread, [0, 1], [0.88, 0.96]) },
      ],
    };
  });

  const plate1Style = useAnimatedStyle(() => {
    const spread = interpolate(progress.value, [1.1, 2], [0, 1], Extrapolation.CLAMP);
    const bob = interpolate(ambient.value, [0, 1], [3, -3]);
    return {
      transform: [
        { translateX: interpolate(spread, [0, 1], [24, 10]) },
        { translateY: bob },
        { rotateZ: `${interpolate(spread, [0, 1], [6, 1.5])}deg` },
        { scale: interpolate(spread, [0, 1], [0.92, 1]) },
      ],
    };
  });

  const plate2Style = useAnimatedStyle(() => {
    const spread = interpolate(progress.value, [1.1, 2], [0, 1], Extrapolation.CLAMP);
    const bob = interpolate(ambient.value, [0, 1], [-2, 4]);
    return {
      transform: [
        { translateX: interpolate(spread, [0, 1], [-24, -6]) },
        { translateY: interpolate(spread, [0, 1], [-38, 76]) + bob },
        { rotateZ: `${interpolate(spread, [0, 1], [7, -1.5])}deg` },
        { scale: interpolate(spread, [0, 1], [0.88, 0.95]) },
      ],
    };
  });

  const badgeTopStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [-4, 5]);
    const ty = interpolate(progress.value, [1.2, 2], [20, 0], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: bob + ty + dragY.value * 0.22 }],
    };
  });

  const badgeBottomStyle = useAnimatedStyle(() => {
    const bob = interpolate(ambient.value, [0, 1], [4, -4]);
    const ty = interpolate(progress.value, [1.2, 2], [-20, 0], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: bob + ty + dragY.value * 0.18 }],
    };
  });

  const pointerEventsStyle = useAnimatedStyle(() => ({
    zIndex: progress.value >= 1.5 ? 3 : 1,
  }));

  const plateStyles = [plate0Style, plate1Style, plate2Style];

  return (
    <Animated.View style={[styles.sceneAbsolute, pointerEventsStyle]} pointerEvents="none">
      <Animated.View style={[styles.sceneInner, stageStyle]}>
        {/* Vertical glowing connector spine */}
        <View
          style={[
            styles.moduleSpine,
            {
              backgroundColor: isDark
                ? 'rgba(63, 118, 255, 0.34)'
                : 'rgba(63, 118, 255, 0.22)',
            },
          ]}
        />

        {/* 3 Layered Module Plates */}
        {MODULES_MOCK.map((mod, i) => (
          <Animated.View
            key={mod.name}
            style={[
              styles.modulePlate,
              cardShadow(isDark, mod.color),
              {
                width: cardWidth - 10,
                backgroundColor: palette.surfaceElevated,
                borderColor: isDark ? `${mod.color}55` : `${mod.color}38`,
              },
              plateStyles[i],
            ]}>
            <View style={styles.rowBetween}>
              <View style={styles.rowCenter}>
                <View style={[styles.moduleIconBox, { backgroundColor: `${mod.color}20` }]}>
                  <Layers size={15} color={mod.color} />
                </View>
                <View style={styles.ml10}>
                  <CustomText fontSize={14} weight="Bold" overrideColor color={palette.textPrimary}>
                    {mod.name}
                  </CustomText>
                  <CustomText fontSize={11} overrideColor color={palette.textMuted}>
                    {mod.meta}
                  </CustomText>
                </View>
              </View>
              <View style={[styles.miniPill, { backgroundColor: `${mod.color}1C` }]}>
                <CustomText fontSize={11} weight="Bold" overrideColor color={mod.color}>
                  {mod.pctLabel}
                </CustomText>
              </View>
            </View>
            <View style={[styles.progressTrackSm, { backgroundColor: palette.trackBg }]}>
              <View
                style={[
                  styles.progressFillSm,
                  {
                    width: `${Math.round(mod.pct * 100)}%`,
                    backgroundColor: mod.color,
                  },
                ]}
              />
            </View>
          </Animated.View>
        ))}

        {/* Floating top badge */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.moduleBadgeTop,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#172138' : '#FFFFFF',
              borderColor: isDark ? 'rgba(101,145,255,0.45)' : 'rgba(47,90,198,0.26)',
            },
            badgeTopStyle,
          ]}>
          <Sparkles size={12.5} color="#2F5AC6" />
          <CustomText
            fontSize={11}
            weight="Bold"
            overrideColor
            color={isDark ? '#8CADFF' : '#2F5AC6'}
            style={styles.ml5}>
            3 Active Modules
          </CustomText>
        </Animated.View>

        {/* Floating bottom badge */}
        <Animated.View
          style={[
            styles.floatingChip,
            styles.moduleBadgeBottom,
            chipShadow(isDark),
            {
              backgroundColor: isDark ? '#1A1F2E' : '#FFFFFF',
              borderColor: isDark ? 'rgba(101,145,255,0.42)' : 'rgba(47,90,198,0.22)',
            },
            badgeBottomStyle,
          ]}>
          <View style={[styles.colorDot, { backgroundColor: '#2F5AC6' }]} />
          <CustomText
            fontSize={11}
            weight="Semibold"
            overrideColor
            color={palette.textPrimary}
            style={styles.ml6}>
            Roadmap on track
          </CustomText>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

export const OnboardingHeroStage: React.FC<OnboardingHeroStageProps> = ({
  width,
  isDark,
  progress,
  ambient,
  dragY,
}) => {
  const cardWidth = Math.min(width - 68, 316);

  return (
    <View style={styles.stageContainer} pointerEvents="none">
      <IssuesScene
        cardWidth={cardWidth}
        isDark={isDark}
        progress={progress}
        ambient={ambient}
        dragY={dragY}
      />
      <CyclesScene
        cardWidth={cardWidth}
        isDark={isDark}
        progress={progress}
        ambient={ambient}
        dragY={dragY}
      />
      <ModulesScene
        cardWidth={cardWidth}
        isDark={isDark}
        progress={progress}
        ambient={ambient}
        dragY={dragY}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  stageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sceneAbsolute: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneInner: {
    width: '100%',
    height: 326,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckCard: {
    position: 'absolute',
    height: 152,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  heroCardShadow: {
    borderRadius: 22,
  },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
  },
  cardTopAccent: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  skeletonRow: {
    height: 8,
    borderRadius: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  keyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  progressTrackSm: {
    height: 5,
    borderRadius: 3,
    marginTop: 11,
    overflow: 'hidden',
  },
  progressFillSm: {
    height: 5,
    borderRadius: 3,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
  },
  avatarSm: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
  },
  avatarOverlap: {
    marginLeft: -8,
  },
  avatarOverlapSm: {
    marginLeft: -7,
  },
  avatarPlus: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingChip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  floatingOrb: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTopRight: {
    top: 12,
    right: 22,
  },
  orbTopLeft: {
    top: 18,
    left: 28,
  },
  chipBottomLeft: {
    bottom: 16,
    left: 22,
  },
  chipBottomRight: {
    bottom: 12,
    right: 24,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cycleRingWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  satelliteDot: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
  },
  satelliteDotSm: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkContainer: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 6,
  },
  cycleVelocityPos: {
    top: 12,
    right: 20,
  },
  cycleCountdownPos: {
    bottom: 12,
    left: 22,
  },
  moduleSpine: {
    position: 'absolute',
    width: 2,
    height: 196,
    borderRadius: 1,
  },
  modulePlate: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  moduleIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleBadgeTop: {
    top: 4,
    right: 22,
  },
  moduleBadgeBottom: {
    bottom: 4,
    left: 20,
  },
  mt6: { marginTop: 6 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },
  mt12: { marginTop: 12 },
  mt14: { marginTop: 14 },
  ml4: { marginLeft: 4 },
  ml5: { marginLeft: 5 },
  ml6: { marginLeft: 6 },
  ml10: { marginLeft: 10 },
});
