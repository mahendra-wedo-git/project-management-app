import React, { useEffect } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { WifiOff } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { ShimmerBox } from '../ShimmerLoader';
import { CustomText } from '../CustomText';

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

interface AnimatedScalePressableProps extends PressableProps {
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * UI-thread spring press-scale button wrapper for tactile micro-interactions.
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

/**
 * Individual animated typing dot used inside TypingIndicatorDots.
 */
const TypingDot: React.FC<{
  delayMs: number;
  size: number;
  color: string;
}> = ({ delayMs, size, color }) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      progress.value = withRepeat(withTiming(1, { duration: 480 }), -1, true);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [delayMs, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0.35, 1]),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -3.5]) },
      { scale: interpolate(progress.value, [0, 1], [0.85, 1.15]) },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
};

export const TypingIndicatorDots: React.FC<{
  size?: number;
  gap?: number;
  color?: string;
}> = ({ size = 6, gap = 4, color }) => {
  const theme = useTheme();
  const dotColor = color ?? theme.primaryColour;

  return (
    <View style={[styles.dotsRow, { gap }]}>
      <TypingDot delayMs={0} size={size} color={dotColor} />
      <TypingDot delayMs={160} size={size} color={dotColor} />
      <TypingDot delayMs={320} size={size} color={dotColor} />
    </View>
  );
};

/**
 * Pulsing live/reconnecting connection dot.
 * Stays steady when connected (saves battery & preserves accessibility idle state),
 * and pulses smoothly only while reconnecting.
 */
export const ConnectionPulseDot: React.FC<{
  connected: boolean;
  size?: number;
}> = ({ connected, size = 8 }) => {
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!connected) {
      pulse.value = withRepeat(withTiming(1, { duration: 750 }), -1, true);
    } else {
      pulse.value = withTiming(0, { duration: 200 });
    }
  }, [connected, pulse]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: connected ? 0.22 : interpolate(pulse.value, [0, 1], [0.55, 0]),
    transform: [{ scale: connected ? 1.5 : interpolate(pulse.value, [0, 1], [1, 2.1]) }],
  }));

  const dotColor = connected ? '#10B981' : '#F59E0B';

  return (
    <View
      style={[
        styles.pulseWrap,
        { width: size * 2, height: size * 2 },
      ]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pulseRing,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: dotColor,
          },
          ringStyle,
        ]}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: dotColor,
        }}
      />
    </View>
  );
};

/**
 * Subtle slide-up + fade-in wrapper for newly sent/received messages.
 */
export const ChatMessageEntrance: React.FC<{
  animate: boolean;
  isMe: boolean;
  children: React.ReactNode;
}> = ({ animate, isMe, children }) => {
  const progress = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (animate) {
      progress.value = withSpring(1, {
        damping: 20,
        stiffness: 260,
        mass: 0.75,
      });
    }
  }, [animate, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1]),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [14, 0]) },
      { translateX: interpolate(progress.value, [0, 1], [isMe ? 8 : -8, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.96, 1]) },
    ],
  }));

  if (!animate) {
    return <View>{children}</View>;
  }

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
};

/**
 * Subtle offline / reconnecting banner for the chat conversation header area.
 */
export const ChatStatusBanner: React.FC<{
  visible: boolean;
  label?: string;
}> = ({ visible, label = 'Reconnecting to chat...' }) => {
  const theme = useTheme();
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(visible ? 1 : 0, { duration: 220 });
  }, [progress, visible]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: interpolate(progress.value, [0, 1], [-8, 0]) }],
  }));

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.statusBanner,
        {
          backgroundColor: theme.toastWarningColor,
          borderBottomColor: theme.toastWarningBorderColor,
        },
        style,
      ]}>
      <WifiOff size={13} color={theme.toastWarningTextColor} />
      <CustomText
        variant="XSmall"
        weight="Medium"
        color={theme.toastWarningTextColor}>
        {label}
      </CustomText>
      <TypingIndicatorDots
        size={4}
        gap={3}
        color={theme.toastWarningTextColor}
      />
    </Animated.View>
  );
};

/**
 * Shimmer skeleton matching the redesigned conversation screen.
 */
export const ChatMessagesSkeleton: React.FC = () => {
  const rows: Array<{ isMe: boolean; width: `${number}%`; height: number; avatar?: boolean }> = [
    { isMe: false, width: '62%', height: 52, avatar: true },
    { isMe: false, width: '44%', height: 38, avatar: false },
    { isMe: true, width: '58%', height: 48 },
    { isMe: false, width: '70%', height: 64, avatar: true },
    { isMe: true, width: '40%', height: 38 },
    { isMe: true, width: '66%', height: 54 },
  ];

  return (
    <View style={styles.msgSkeletonWrap}>
      <View style={styles.skeletonDivider}>
        <ShimmerBox height={22} width={74} borderRadius={11} />
      </View>
      {rows.map((row, idx) => (
        <View
          key={idx}
          style={[
            styles.skeletonRow,
            row.isMe ? styles.skeletonRight : styles.skeletonLeft,
          ]}>
          {!row.isMe ? (
            row.avatar ? (
              <ShimmerBox height={28} width={28} borderRadius={14} />
            ) : (
              <View style={styles.skeletonAvatarGap} />
            )
          ) : null}
          <ShimmerBox
            height={row.height}
            width={row.width}
            borderRadius={18}
          />
        </View>
      ))}
    </View>
  );
};

/**
 * Shimmer skeleton matching the redesigned chat list with filter chips and 48px avatars.
 */
export const ChatListRedesignSkeleton: React.FC = () => {
  const theme = useTheme();
  const titleWidths: Array<`${number}%`> = ['46%', '62%', '38%', '56%', '48%', '64%'];
  const previewWidths: Array<`${number}%`> = ['76%', '58%', '84%', '66%', '72%', '50%'];

  return (
    <View style={styles.listSkeletonWrap}>
      <View style={styles.chipSkeletonRow}>
        {[56, 78, 68, 72].map((w, idx) => (
          <ShimmerBox key={idx} height={32} width={w} borderRadius={16} />
        ))}
      </View>

      <ShimmerBox
        height={12}
        width={68}
        borderRadius={4}
        style={styles.sectionSkeletonLabel}
      />

      {titleWidths.map((tw, idx) => (
        <View
          key={idx}
          style={[
            styles.listSkeletonRow,
            { borderBottomColor: theme.borderSubtle00Color },
          ]}>
          <ShimmerBox height={48} width={48} borderRadius={24} />
          <View style={styles.listSkeletonBody}>
            <View style={styles.listSkeletonLine}>
              <ShimmerBox height={14} width={tw} borderRadius={4} />
              <ShimmerBox height={11} width={38} borderRadius={4} />
            </View>
            <View style={styles.listSkeletonLine}>
              <ShimmerBox
                height={12}
                width={previewWidths[idx]}
                borderRadius={4}
              />
              {idx % 3 === 0 ? (
                <ShimmerBox height={20} width={22} borderRadius={10} />
              ) : null}
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 16,
  },
  pulseWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  msgSkeletonWrap: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 18,
    justifyContent: 'flex-end',
    gap: 10,
  },
  skeletonDivider: {
    alignItems: 'center',
    marginBottom: 8,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  skeletonLeft: {
    justifyContent: 'flex-start',
  },
  skeletonRight: {
    justifyContent: 'flex-end',
  },
  skeletonAvatarGap: {
    width: 28,
  },
  listSkeletonWrap: {
    flex: 1,
    paddingTop: 12,
  },
  chipSkeletonRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 18,
  },
  sectionSkeletonLabel: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  listSkeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listSkeletonBody: {
    flex: 1,
    gap: 8,
  },
  listSkeletonLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
