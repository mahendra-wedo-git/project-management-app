import React, { useEffect, useRef } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

export interface AnimatedScalePressableProps extends PressableProps {
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * UI-thread spring press-scale wrapper for tactile list rows, cards, chips,
 * and icon buttons (matching the Chat list interaction feel).
 */
export const AnimatedScalePressable: React.FC<AnimatedScalePressableProps> = ({
  scaleTo = 0.94,
  style,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressableBase
      disabled={disabled}
      onPressIn={e => {
        if (!disabled) {
          scale.value = withSpring(scaleTo, {
            damping: 16,
            stiffness: 380,
            mass: 0.6,
          });
        }
        onPressIn?.(e);
      }}
      onPressOut={e => {
        scale.value = withSpring(1, {
          damping: 14,
          stiffness: 300,
          mass: 0.7,
        });
        onPressOut?.(e);
      }}
      style={[animatedStyle, style]}
      {...rest}>
      {children}
    </AnimatedPressableBase>
  );
};

export interface AnimatedListItemProps {
  /** Zero-based position used to stagger entrance animations. */
  index?: number;
  /** Delay between consecutive items in milliseconds. */
  staggerMs?: number;
  /** Caps stagger index so long lists settle quickly without long waits. */
  maxStaggerIndex?: number;
  /** Vertical offset in pixels to slide up from. */
  translateY?: number;
  /** Optional key that replays the entrance animation when incremented. */
  replayKey?: number;
  /** Optional container style. */
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Subtle UI-thread staggered slide-up + fade-in + micro-scale entrance for
 * list items, cards, and settings sections.
 */
export const AnimatedListItem: React.FC<AnimatedListItemProps> = ({
  index = 0,
  staggerMs = 40,
  maxStaggerIndex = 10,
  translateY = 12,
  replayKey = 0,
  style,
  children,
}) => {
  const shouldAnimate = index <= maxStaggerIndex;
  const progress = useSharedValue(shouldAnimate ? 0 : 1);
  const lastReplayKeyRef = useRef(replayKey);

  useEffect(() => {
    const isReplay = replayKey !== lastReplayKeyRef.current;
    lastReplayKeyRef.current = replayKey;

    if (!shouldAnimate) {
      progress.value = 1;
      return;
    }

    const delay = Math.min(index, maxStaggerIndex) * staggerMs;
    if (isReplay) {
      progress.value = 0;
    }
    progress.value = withDelay(
      delay,
      withSpring(1, {
        damping: 20,
        stiffness: 240,
        mass: 0.75,
      }),
    );
  }, [index, maxStaggerIndex, progress, replayKey, shouldAnimate, staggerMs]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.7, 1], [0, 0.92, 1]),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [translateY, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.982, 1]) },
    ],
  }));

  if (!shouldAnimate) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>
  );
};

export interface AnimatedFadeInProps {
  delayMs?: number;
  durationMs?: number;
  replayKey?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Lightweight fade-in helper for section headers and secondary chrome.
 */
export const AnimatedFadeIn: React.FC<AnimatedFadeInProps> = ({
  delayMs = 0,
  durationMs = 220,
  replayKey = 0,
  style,
  children,
}) => {
  const opacity = useSharedValue(0);
  const lastReplayKeyRef = useRef(replayKey);

  useEffect(() => {
    if (replayKey !== lastReplayKeyRef.current) {
      lastReplayKeyRef.current = replayKey;
      opacity.value = 0;
    }
    opacity.value = withDelay(delayMs, withTiming(1, { duration: durationMs }));
  }, [delayMs, durationMs, opacity, replayKey]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>
  );
};
