import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  SharedValue,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronsLeftRight } from 'lucide-react-native';
import { CustomText } from '../../components/CustomText';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useTheme } from '../../store/hooks';
import type { RootStackParamList } from '../../navigation/types';
import { OnboardingBackdrop } from './onboarding/OnboardingBackdrop';
import {
  OnboardingDock,
  OnboardingDots,
} from './onboarding/OnboardingControls';
import { OnboardingHeroStage } from './onboarding/OnboardingHeroStage';
import {
  MAX_INDEX,
  ONBOARDING_SLIDES,
  OnboardingSlideConfig,
  SPRING_CONFIG,
  getOnboardingSurfacePalette,
} from './onboarding/onboardingData';

const SlideCopyBlock: React.FC<{
  slide: OnboardingSlideConfig;
  index: number;
  isDark: boolean;
  progress: SharedValue<number>;
}> = ({ slide, index, isDark, progress }) => {
  const palette = getOnboardingSurfacePalette(isDark);

  const headlineStyle = useAnimatedStyle(() => {
    const delta = progress.value - index;
    const opacity = interpolate(
      Math.abs(delta),
      [0, 0.42, 0.75],
      [1, 0.3, 0],
      Extrapolation.CLAMP,
    );
    const ty = interpolate(delta, [-1, 0, 1], [32, 0, -32], Extrapolation.CLAMP);
    const tx = interpolate(delta, [-1, 0, 1], [18, 0, -18], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateY: ty }, { translateX: tx }],
    };
  });

  const descStyle = useAnimatedStyle(() => {
    const delta = progress.value - index;
    const opacity = interpolate(
      Math.abs(delta),
      [0, 0.38, 0.7],
      [1, 0.2, 0],
      Extrapolation.CLAMP,
    );
    const ty = interpolate(delta, [-1, 0, 1], [44, 0, -28], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateY: ty }],
    };
  });

  return (
    <View style={styles.copyAbsolute} pointerEvents="none">
      {/* Editorial Headline */}
      <Animated.View style={[styles.headlineWrap, headlineStyle]}>
        <CustomText
          fontSize={36}
          lineHeight={42}
          weight="ExtraBold"
          letterSpacing={-0.8}
          textAlign="center"
          overrideColor
          color={palette.textPrimary}>
          {slide.titleLine1}
        </CustomText>
        <CustomText
          fontSize={36}
          lineHeight={42}
          weight="ExtraBold"
          letterSpacing={-0.8}
          textAlign="center"
          overrideColor
          color={slide.accent.primary}>
          {slide.titleAccent}
        </CustomText>
      </Animated.View>

      {/* Concise Subtitle */}
      <Animated.View style={descStyle}>
        <CustomText
          fontSize={15}
          lineHeight={22}
          weight="Regular"
          textAlign="center"
          overrideColor
          color={palette.textSecondary}
          style={styles.description}>
          {slide.description}
        </CustomText>
      </Animated.View>
    </View>
  );
};

export const OnboardingScreen: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList, 'Onboarding'>>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isDark = theme.isDark;
  const palette = getOnboardingSurfacePalette(isDark);

  const [activeIndex, setActiveIndex] = useState(0);

  // Unified UI-thread animation clocks
  const progress = useSharedValue(0);
  const startProgress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const ambient = useSharedValue(0);
  const entrance = useSharedValue(0);
  const hintDismissed = useSharedValue(0);

  useEffect(() => {
    clearAllAppState(dispatch, { skipRemoteSignOut: true });
  }, [dispatch]);

  useEffect(() => {
    navigation.setOptions({ statusBarStyle: isDark ? 'light' : 'dark' });
    StatusBar.setBarStyle(isDark ? 'light-content' : 'dark-content', true);
  }, [isDark, navigation]);

  useEffect(() => {
    entrance.value = withDelay(
      80,
      withSpring(1, { damping: 20, stiffness: 160, mass: 0.9 }),
    );
    ambient.value = withRepeat(
      withTiming(1, {
        duration: 3200,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
  }, [ambient, entrance]);

  const animateToSlide = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(MAX_INDEX, nextIndex));
      setActiveIndex(clamped);
      if (clamped > 0) {
        hintDismissed.value = withTiming(1, { duration: 240 });
      }
      progress.value = withSpring(clamped, SPRING_CONFIG);
    },
    [hintDismissed, progress],
  );

  const handleSignIn = useCallback(() => {
    navigation.navigate('SignInSelfHosted');
  }, [navigation]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-10, 10])
        .failOffsetY([-35, 35])
        .onBegin(() => {
          'worklet';
          startProgress.value = progress.value;
        })
        .onUpdate(e => {
          'worklet';
          const raw = startProgress.value - e.translationX / (width * 0.82);
          // Rubber-band resistance at both ends
          let next = raw;
          if (raw < 0) {
            next = raw * 0.28;
          } else if (raw > MAX_INDEX) {
            next = MAX_INDEX + (raw - MAX_INDEX) * 0.28;
          }
          progress.value = next;
          dragY.value = Math.max(-70, Math.min(70, e.translationY * 0.45));
          if (Math.abs(e.translationX) > 22) {
            hintDismissed.value = 1;
          }
        })
        .onEnd(e => {
          'worklet';
          const current = progress.value;
          const vx = e.velocityX;
          let target = Math.round(current);

          if (vx < -380 && current > Math.floor(current)) {
            target = Math.min(MAX_INDEX, Math.floor(current) + 1);
          } else if (vx > 380 && current < Math.ceil(current)) {
            target = Math.max(0, Math.ceil(current) - 1);
          } else {
            target = Math.max(0, Math.min(MAX_INDEX, Math.round(current)));
          }

          progress.value = withSpring(target, SPRING_CONFIG);
          dragY.value = withSpring(0, { damping: 18, stiffness: 200 });
          runOnJS(setActiveIndex)(target);
        })
        .onFinalize(() => {
          'worklet';
          dragY.value = withSpring(0, { damping: 18, stiffness: 200 });
        }),
    [dragY, hintDismissed, progress, startProgress, width],
  );

  const stageEntranceStyle = useAnimatedStyle(() => ({
    opacity: interpolate(entrance.value, [0, 0.7, 1], [0, 0.9, 1]),
    transform: [
      { scale: interpolate(entrance.value, [0, 1], [0.9, 1]) },
      { translateY: interpolate(entrance.value, [0, 1], [24, 0]) },
    ],
  }));

  const copyEntranceStyle = useAnimatedStyle(() => ({
    opacity: interpolate(entrance.value, [0, 0.4, 1], [0, 0.5, 1]),
    transform: [{ translateY: interpolate(entrance.value, [0, 1], [28, 0]) }],
  }));

  const swipeHintStyle = useAnimatedStyle(() => {
    const nudge = interpolate(ambient.value, [0, 1], [-4, 4]);
    const slideFade = interpolate(
      progress.value,
      [0, 0.28],
      [1, 0],
      Extrapolation.CLAMP,
    );
    const opacity =
      interpolate(hintDismissed.value, [0, 1], [0.78, 0], Extrapolation.CLAMP) *
      slideFade;
    return {
      opacity,
      transform: [{ translateX: nudge }],
    };
  });

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Continuous Morphing Ambient Backdrop */}
      <OnboardingBackdrop
        width={width}
        height={height}
        isDark={isDark}
        progress={progress}
        ambient={ambient}
        dragY={dragY}
      />

      <SafeAreaView style={styles.safeArea}>
        {/* Entire Interactive Stage driven by single pan gesture */}
        <GestureDetector gesture={panGesture}>
          <Animated.View style={styles.interactiveArea}>
            {/* 3D Layered Morphing Visual Stage */}
            <Animated.View style={[styles.heroWrap, stageEntranceStyle]}>
              <OnboardingHeroStage
                width={width}
                isDark={isDark}
                progress={progress}
                ambient={ambient}
                dragY={dragY}
              />
            </Animated.View>

            {/* Staggered Kinetic Typography Stage */}
            <Animated.View style={[styles.copyStage, copyEntranceStyle]}>
              {ONBOARDING_SLIDES.map((slide, idx) => (
                <SlideCopyBlock
                  key={slide.id}
                  slide={slide}
                  index={idx}
                  isDark={isDark}
                  progress={progress}
                />
              ))}
            </Animated.View>

            {/* Subtle Swipe Gesture Cue (overlay so zero dead gap when dismissed) */}
            <Animated.View style={[styles.swipeHint, swipeHintStyle]} pointerEvents="none">
              <ChevronsLeftRight size={13} color={palette.textMuted} />
              <CustomText
                fontSize={11.5}
                weight="Medium"
                overrideColor
                color={palette.textMuted}
                style={styles.swipeHintText}>
                Swipe to explore
              </CustomText>
            </Animated.View>
          </Animated.View>
        </GestureDetector>

        {/* Bottom Morphing Progress Indicator & CTA Dock */}
        <View style={styles.bottomArea}>
          <OnboardingDots
            isDark={isDark}
            progress={progress}
            onSelect={animateToSlide}
          />
          <OnboardingDock
            isDark={isDark}
            progress={progress}
            activeIndex={activeIndex}
            onPrev={() => animateToSlide(activeIndex - 1)}
            onNext={() => animateToSlide(activeIndex + 1)}
            onSignIn={handleSignIn}
          />
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  interactiveArea: {
    flex: 1,
    justifyContent: 'center',
    paddingTop: 12,
  },
  heroWrap: {
    flex: 1,
    minHeight: 300,
    maxHeight: 390,
    justifyContent: 'center',
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 20,
    marginTop: 8,
    marginBottom: 4,
  },
  swipeHintText: {
    marginLeft: 5,
  },
  copyStage: {
    height: 124,
    position: 'relative',
    marginHorizontal: 24,
    marginTop: 16,
  },
  copyAbsolute: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  headlineWrap: {
    alignItems: 'center',
  },
  description: {
    marginTop: 10,
    maxWidth: 320,
  },
  bottomArea: {
    paddingTop: 12,
    paddingBottom: 8,
  },
});
