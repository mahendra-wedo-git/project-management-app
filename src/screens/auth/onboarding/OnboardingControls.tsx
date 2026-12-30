import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { CustomText } from '../../../components/CustomText';
import {
  ONBOARDING_ACCENT_COLORS,
  ONBOARDING_SLIDES,
  getOnboardingSurfacePalette,
} from './onboardingData';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface OnboardingDotsProps {
  isDark: boolean;
  progress: SharedValue<number>;
  onSelect: (index: number) => void;
}

const MorphingDot: React.FC<{
  index: number;
  isDark: boolean;
  progress: SharedValue<number>;
  onPress: () => void;
}> = ({ index, isDark, progress, onPress }) => {
  const palette = getOnboardingSurfacePalette(isDark);

  const dotStyle = useAnimatedStyle(() => {
    const dist = Math.abs(progress.value - index);
    const width = interpolate(dist, [0, 1], [34, 8], Extrapolation.CLAMP);
    const opacity = interpolate(dist, [0, 1], [1, 0.55], Extrapolation.CLAMP);
    const bg = interpolateColor(
      dist,
      [0, 0.85],
      [ONBOARDING_ACCENT_COLORS[index], palette.trackBg],
    );
    return {
      width,
      opacity,
      backgroundColor: bg,
    };
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Go to slide ${index + 1}`}
      hitSlop={10}
      onPress={onPress}>
      <Animated.View style={[styles.dotPill, dotStyle]} />
    </Pressable>
  );
};

export const OnboardingDots: React.FC<OnboardingDotsProps> = ({
  isDark,
  progress,
  onSelect,
}) => {
  return (
    <View style={styles.dotsRow}>
      {ONBOARDING_SLIDES.map((slide, idx) => (
        <MorphingDot
          key={slide.id}
          index={idx}
          isDark={isDark}
          progress={progress}
          onPress={() => onSelect(idx)}
        />
      ))}
    </View>
  );
};

interface OnboardingDockProps {
  isDark: boolean;
  progress: SharedValue<number>;
  activeIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onSignIn: () => void;
}

export const OnboardingDock: React.FC<OnboardingDockProps> = ({
  isDark,
  progress,
  activeIndex,
  onPrev,
  onNext,
  onSignIn,
}) => {
  const palette = getOnboardingSurfacePalette(isDark);
  const pressScale = useSharedValue(1);

  const backWrapStyle = useAnimatedStyle(() => {
    const show = interpolate(
      progress.value,
      [0.08, 0.55],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return {
      width: interpolate(show, [0, 1], [0, 54]),
      marginRight: interpolate(show, [0, 1], [0, 12]),
      opacity: show,
      transform: [{ scale: interpolate(show, [0, 1], [0.7, 1]) }],
    };
  });

  const primaryButtonStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      progress.value,
      [0, 1, 2],
      ONBOARDING_ACCENT_COLORS,
    );
    return {
      backgroundColor: bg,
      transform: [{ scale: pressScale.value }],
    };
  });

  const continueLabelStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      progress.value,
      [1.35, 1.72],
      [1, 0],
      Extrapolation.CLAMP,
    );
    const ty = interpolate(
      progress.value,
      [1.35, 1.85],
      [0, -14],
      Extrapolation.CLAMP,
    );
    return {
      opacity,
      transform: [{ translateY: ty }],
    };
  });

  const signInLabelStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      progress.value,
      [1.55, 1.92],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const ty = interpolate(
      progress.value,
      [1.45, 2],
      [14, 0],
      Extrapolation.CLAMP,
    );
    return {
      opacity,
      transform: [{ translateY: ty }],
    };
  });

  const arrowNudgeStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          progress.value,
          [0, 0.5, 1, 1.5, 2],
          [0, 4, 0, 4, 2],
        ),
      },
    ],
  }));

  const isLast = activeIndex === ONBOARDING_SLIDES.length - 1;

  return (
    <View style={styles.dockWrap}>
      <View style={styles.ctaRow}>
        <Animated.View style={[styles.backBtnWrap, backWrapStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous slide"
            disabled={activeIndex === 0}
            onPress={onPrev}
            style={[
              styles.backBtn,
              {
                backgroundColor: palette.glassBg,
                borderColor: palette.borderStrong,
              },
            ]}>
            <ArrowLeft size={20} color={palette.textPrimary} />
          </Pressable>
        </Animated.View>

        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel={isLast ? 'Sign In to Timely' : 'Continue'}
          onPressIn={() => {
            pressScale.value = withSpring(0.965, {
              damping: 16,
              stiffness: 380,
            });
          }}
          onPressOut={() => {
            pressScale.value = withSpring(1, {
              damping: 14,
              stiffness: 280,
            });
          }}
          onPress={isLast ? onSignIn : onNext}
          style={[
            styles.primaryBtn,
            Platform.select({
              ios: {
                shadowColor: ONBOARDING_ACCENT_COLORS[activeIndex],
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: isDark ? 0.42 : 0.28,
                shadowRadius: 18,
              },
              android: { elevation: 6 },
              default: {},
            }),
            primaryButtonStyle,
          ]}>
          <View style={styles.btnLabelStage}>
            <Animated.View style={[styles.btnLabelLayer, continueLabelStyle]}>
              <CustomText
                fontSize={16}
                weight="Bold"
                overrideColor
                color="#FFFFFF">
                Continue
              </CustomText>
              <Animated.View style={[styles.btnArrow, arrowNudgeStyle]}>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[styles.btnLabelLayer, signInLabelStyle]}>
              <CustomText
                fontSize={16}
                weight="Bold"
                overrideColor
                color="#FFFFFF">
                Sign In to Timely
              </CustomText>
              <Animated.View style={[styles.btnArrow, arrowNudgeStyle]}>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
              </Animated.View>
            </Animated.View>
          </View>
        </AnimatedPressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign in directly"
        hitSlop={8}
        onPress={onSignIn}
        style={styles.secondaryLink}>
        <CustomText
          fontSize={13}
          weight="Medium"
          overrideColor
          color={palette.textMuted}>
          {isLast ? 'Ready to jump into your workspace?' : 'Already have an account? '}
        </CustomText>
        {!isLast ? (
          <CustomText
            fontSize={13}
            weight="Bold"
            overrideColor
            color={palette.textPrimary}>
            Sign In
          </CustomText>
        ) : null}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 22,
  },
  dotPill: {
    height: 8,
    borderRadius: 4,
  },
  dockWrap: {
    paddingHorizontal: 24,
    paddingBottom: 6,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtnWrap: {
    overflow: 'hidden',
    height: 54,
  },
  backBtn: {
    width: 54,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnLabelStage: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnLabelLayer: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnArrow: {
    marginLeft: 8,
  },
  secondaryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 4,
  },
});
