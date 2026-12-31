import React, { type ComponentRef, useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../store/hooks';

export const WHEEL_ITEM_HEIGHT = 44;
export const WHEEL_VISIBLE_ROWS = 5;
const WHEEL_PADDING_ROWS = Math.floor(WHEEL_VISIBLE_ROWS / 2);
export const WHEEL_HEIGHT = WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ROWS;

export interface WheelOption<T extends string | number = string | number> {
  value: T;
  label: string;
}

interface WheelPickerColumnProps<T extends string | number> {
  options: WheelOption<T>[];
  selectedValue: T;
  onValueChange: (value: T) => void;
  flex?: number;
  width?: number;
  align?: 'left' | 'center' | 'right';
  accessibilityLabel?: string;
}

function WheelRowItem({
  label,
  index,
  scrollY,
  isSelected,
  align,
  activeColor,
  inactiveColor,
  onPress,
}: {
  label: string;
  index: number;
  scrollY: Animated.Value;
  isSelected: boolean;
  align: 'left' | 'center' | 'right';
  activeColor: string;
  inactiveColor: string;
  onPress: () => void;
}) {
  const centerOffset = index * WHEEL_ITEM_HEIGHT;
  const inputRange = [
    centerOffset - WHEEL_ITEM_HEIGHT * 3,
    centerOffset - WHEEL_ITEM_HEIGHT * 2,
    centerOffset - WHEEL_ITEM_HEIGHT,
    centerOffset,
    centerOffset + WHEEL_ITEM_HEIGHT,
    centerOffset + WHEEL_ITEM_HEIGHT * 2,
    centerOffset + WHEEL_ITEM_HEIGHT * 3,
  ];

  const opacity = scrollY.interpolate({
    inputRange,
    outputRange: [0.06, 0.24, 0.56, 1, 0.56, 0.24, 0.06],
    extrapolate: 'clamp',
  });

  const scale = scrollY.interpolate({
    inputRange,
    outputRange: [0.76, 0.84, 0.92, 1.05, 0.92, 0.84, 0.76],
    extrapolate: 'clamp',
  });

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.item,
        align === 'left'
          ? styles.alignLeft
          : align === 'right'
          ? styles.alignRight
          : styles.alignCenter,
      ]}>
      <Animated.Text
        numberOfLines={1}
        style={[
          styles.itemText,
          {
            color: isSelected ? activeColor : inactiveColor,
            fontWeight: isSelected ? '600' : '400',
            opacity,
            transform: [{ scale }],
          },
        ]}>
        {label}
      </Animated.Text>
    </TouchableOpacity>
  );
}

export function WheelPickerColumn<T extends string | number>({
  options,
  selectedValue,
  onValueChange,
  flex = 1,
  width,
  align = 'center',
  accessibilityLabel,
}: WheelPickerColumnProps<T>) {
  const theme = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const isUserScrollingRef = useRef(false);
  const lastReportedIndexRef = useRef<number>(-1);

  const selectedIndex = Math.max(
    0,
    options.findIndex(opt => opt.value === selectedValue),
  );

  // Sync scroll position when selectedValue or options length changes externally
  useEffect(() => {
    if (isUserScrollingRef.current) {
      return;
    }
    const targetY = selectedIndex * WHEEL_ITEM_HEIGHT;
    lastReportedIndexRef.current = selectedIndex;
    scrollY.setValue(targetY);
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: targetY, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedIndex, options.length, scrollY]);

  const commitIndex = useCallback(
    (rawIndex: number) => {
      if (options.length === 0) {
        return;
      }
      const clamped = Math.max(0, Math.min(options.length - 1, rawIndex));
      if (clamped !== lastReportedIndexRef.current) {
        lastReportedIndexRef.current = clamped;
        const opt = options[clamped];
        if (opt && opt.value !== selectedValue) {
          onValueChange(opt.value);
        }
      }
    },
    [options, selectedValue, onValueChange],
  );

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      isUserScrollingRef.current = false;
      const offsetY = e.nativeEvent.contentOffset.y;
      commitIndex(Math.round(offsetY / WHEEL_ITEM_HEIGHT));
    },
    [commitIndex],
  );

  const handleScrollEndDrag = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const velocityY = e.nativeEvent.velocity?.y ?? 0;
      if (Math.abs(velocityY) < 0.05) {
        isUserScrollingRef.current = false;
        const offsetY = e.nativeEvent.contentOffset.y;
        commitIndex(Math.round(offsetY / WHEEL_ITEM_HEIGHT));
      }
    },
    [commitIndex],
  );

  const handleTapRow = useCallback(
    (idx: number) => {
      isUserScrollingRef.current = false;
      scrollRef.current?.scrollTo({
        y: idx * WHEEL_ITEM_HEIGHT,
        animated: true,
      });
      commitIndex(idx);
    },
    [commitIndex],
  );

  const activeColor = theme.primaryTextColor;
  const inactiveColor = theme.secondaryTextColor;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.column,
        width !== undefined ? { width } : { flex },
      ]}>
      <Animated.ScrollView
        ref={scrollRef as any}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        bounces={Platform.OS === 'ios'}
        snapToInterval={WHEEL_ITEM_HEIGHT}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={styles.contentContainer}
        onScrollBeginDrag={() => {
          isUserScrollingRef.current = true;
        }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}>
        {options.map((opt, idx) => (
          <WheelRowItem
            key={`${opt.value}-${idx}`}
            label={opt.label}
            index={idx}
            scrollY={scrollY}
            isSelected={idx === selectedIndex}
            align={align}
            activeColor={activeColor}
            inactiveColor={inactiveColor}
            onPress={() => handleTapRow(idx)}
          />
        ))}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    height: WHEEL_HEIGHT,
    overflow: 'hidden',
  },
  contentContainer: {
    paddingVertical: WHEEL_ITEM_HEIGHT * WHEEL_PADDING_ROWS,
  },
  item: {
    height: WHEEL_ITEM_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  alignLeft: {
    alignItems: 'flex-start',
  },
  alignCenter: {
    alignItems: 'center',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  itemText: {
    fontSize: 20,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
