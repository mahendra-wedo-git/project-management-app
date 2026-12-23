import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Reply } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';

const REPLY_THRESHOLD = 56;
const MAX_SWIPE_DISTANCE = 82;

interface SwipeableReplyRowProps {
  enabled?: boolean;
  onReply: () => void;
  children: React.ReactNode;
}

export const SwipeableReplyRow: React.FC<SwipeableReplyRowProps> = ({
  enabled = true,
  onReply,
  children,
}) => {
  const theme = useTheme();
  const translateX = useSharedValue(0);
  const iconPop = useSharedValue(1);
  const hasTriggered = useSharedValue(false);

  const triggerReplyCallback = useCallback(() => {
    onReply();
  }, [onReply]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .activeOffsetX([-9999, 14])
        .failOffsetY([-10, 10])
        .onUpdate(event => {
          'worklet';
          const dx = event.translationX > 0 ? event.translationX : 0;
          const damped =
            dx <= REPLY_THRESHOLD
              ? dx
              : REPLY_THRESHOLD + (dx - REPLY_THRESHOLD) * 0.35;
          translateX.value = Math.min(MAX_SWIPE_DISTANCE, damped);

          if (dx >= REPLY_THRESHOLD && !hasTriggered.value) {
            hasTriggered.value = true;
            iconPop.value = withSpring(1.18, {
              damping: 10,
              stiffness: 320,
            });
            runOnJS(triggerReplyCallback)();
          } else if (dx < REPLY_THRESHOLD && hasTriggered.value) {
            hasTriggered.value = false;
            iconPop.value = withSpring(1, {
              damping: 14,
              stiffness: 240,
            });
          }
        })
        .onFinalize(() => {
          'worklet';
          translateX.value = withSpring(0, {
            damping: 18,
            stiffness: 240,
            mass: 0.7,
          });
          iconPop.value = withSpring(1, {
            damping: 14,
            stiffness: 240,
          });
          hasTriggered.value = false;
        }),
    [enabled, hasTriggered, iconPop, translateX, triggerReplyCallback],
  );

  const rowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const indicatorContainerStyle = useAnimatedStyle(() => {
    const baseScale = interpolate(
      translateX.value,
      [0, 18, REPLY_THRESHOLD],
      [0.45, 0.85, 1],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      translateX.value,
      [0, 12, 34],
      [0, 0.65, 1],
      Extrapolation.CLAMP,
    );
    return {
      opacity,
      transform: [{ scale: baseScale * iconPop.value }],
    };
  });

  const activeBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateX.value,
      [REPLY_THRESHOLD - 6, REPLY_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <View style={styles.container}>
      <Animated.View
        pointerEvents="none"
        style={[styles.indicatorWrap, indicatorContainerStyle]}>
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <Reply size={16} color={theme.primaryColour} />
        </View>
        <Animated.View
          style={[
            styles.iconCircle,
            styles.activeOverlay,
            {
              backgroundColor: theme.primaryColour,
              borderColor: theme.primaryColour,
            },
            activeBadgeStyle,
          ]}>
          <Reply size={16} color="#FFFFFF" />
        </Animated.View>
      </Animated.View>

      <GestureDetector gesture={panGesture}>
        <Animated.View style={rowAnimatedStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    justifyContent: 'center',
  },
  indicatorWrap: {
    position: 'absolute',
    left: 10,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
