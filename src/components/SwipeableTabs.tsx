import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '../store/hooks';
import { CustomText } from './CustomText';

export interface SwipeableTabItem {
  key: string;
  label: string;
}

interface SwipeableTabsProps {
  tabs: SwipeableTabItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  scrollableTabBar?: boolean;
  swipeEnabled?: boolean;
  lazy?: boolean;
  tabBarBackgroundColor?: string;
  indicatorColor?: string;
  activeTextColor?: string;
  inactiveTextColor?: string;
  textVariant?: 'Medium' | 'Small';
  showTabBar?: boolean;
  headerAccessory?: React.ReactNode;
  children: React.ReactNode[];
}

export const SwipeableTabs: React.FC<SwipeableTabsProps> = ({
  tabs,
  activeIndex,
  onChangeIndex,
  scrollableTabBar = false,
  swipeEnabled = true,
  lazy = false,
  tabBarBackgroundColor,
  indicatorColor,
  activeTextColor,
  inactiveTextColor,
  textVariant = 'Medium',
  showTabBar = true,
  headerAccessory,
  children,
}) => {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(windowWidth);

  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(activeIndex * windowWidth)).current;
  const tabLayoutsRef = useRef<Array<{ x: number; width: number }>>([]);
  const [measuredCount, setMeasuredCount] = useState(0);
  const lastProgrammaticIdxRef = useRef<number>(activeIndex);
  const [visitedIndices, setVisitedIndices] = useState<Set<number>>(
    () => new Set([activeIndex]),
  );

  const pageWidth = Math.max(1, containerWidth);
  const safeIndex = Math.max(0, Math.min(tabs.length - 1, activeIndex));

  useEffect(() => {
    setVisitedIndices(prev => {
      if (
        prev.has(safeIndex) &&
        (safeIndex === 0 || prev.has(safeIndex - 1)) &&
        (safeIndex === tabs.length - 1 || prev.has(safeIndex + 1))
      ) {
        return prev;
      }
      const next = new Set(prev);
      next.add(safeIndex);
      if (safeIndex > 0) {
        next.add(safeIndex - 1);
      }
      if (safeIndex < tabs.length - 1) {
        next.add(safeIndex + 1);
      }
      return next;
    });
  }, [safeIndex, tabs.length]);

  useEffect(() => {
    tabLayoutsRef.current = [];
    setMeasuredCount(0);
  }, [tabs.length, scrollableTabBar]);

  const scrollTabHeaderTo = useCallback(
    (index: number) => {
      if (!scrollableTabBar || !tabScrollRef.current) {
        return;
      }
      const layout = tabLayoutsRef.current[index];
      if (!layout) {
        return;
      }
      const targetX = Math.max(0, layout.x - pageWidth / 2 + layout.width / 2);
      tabScrollRef.current.scrollTo({ x: targetX, animated: true });
    },
    [scrollableTabBar, pageWidth],
  );

  useEffect(() => {
    if (lastProgrammaticIdxRef.current !== safeIndex) {
      lastProgrammaticIdxRef.current = safeIndex;
      pagerRef.current?.scrollTo({ x: safeIndex * pageWidth, animated: true });
      scrollTabHeaderTo(safeIndex);
    }
  }, [safeIndex, pageWidth, scrollTabHeaderTo]);

  const handleContainerLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const nextW = e.nativeEvent.layout.width;
      if (nextW > 0 && Math.abs(nextW - containerWidth) > 1) {
        setContainerWidth(nextW);
        scrollX.setValue(safeIndex * nextW);
        requestAnimationFrame(() => {
          pagerRef.current?.scrollTo({ x: safeIndex * nextW, animated: false });
        });
      }
    },
    [containerWidth, safeIndex, scrollX],
  );

  const handleTabPress = useCallback(
    (index: number) => {
      lastProgrammaticIdxRef.current = index;
      pagerRef.current?.scrollTo({ x: index * pageWidth, animated: true });
      scrollTabHeaderTo(index);
      if (index !== safeIndex) {
        onChangeIndex(index);
      }
    },
    [pageWidth, scrollTabHeaderTo, safeIndex, onChangeIndex],
  );

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const nextIdx = Math.max(
        0,
        Math.min(tabs.length - 1, Math.round(offsetX / pageWidth)),
      );
      lastProgrammaticIdxRef.current = nextIdx;
      scrollTabHeaderTo(nextIdx);
      if (nextIdx !== safeIndex) {
        onChangeIndex(nextIdx);
      }
    },
    [tabs.length, pageWidth, scrollTabHeaderTo, safeIndex, onChangeIndex],
  );

  const resolvedIndicatorColor = indicatorColor ?? theme.primaryColour;
  const resolvedActiveColor = activeTextColor ?? theme.primaryColour;
  const resolvedInactiveColor =
    inactiveTextColor ?? theme.placeholderTextColor;

  const fixedIndicatorStyle = useMemo(() => {
    if (scrollableTabBar || tabs.length <= 1) {
      return null;
    }
    const tabW = pageWidth / tabs.length;
    const inputRange = tabs.map((_, i) => i * pageWidth);
    const outputRange = tabs.map((_, i) => i * tabW);
    return {
      width: tabW,
      transform: [
        {
          translateX: scrollX.interpolate({
            inputRange,
            outputRange,
            extrapolate: 'clamp',
          }),
        },
      ],
    };
  }, [scrollableTabBar, tabs, pageWidth, scrollX]);

  const scrollableIndicatorStyle = useMemo(() => {
    if (
      !scrollableTabBar ||
      tabs.length <= 1 ||
      measuredCount < tabs.length ||
      tabLayoutsRef.current.length !== tabs.length
    ) {
      return null;
    }
    const inputRange = tabs.map((_, i) => i * pageWidth);
    const xRange = tabs.map((_, i) => tabLayoutsRef.current[i]?.x ?? 0);
    const wRange = tabs.map((_, i) => tabLayoutsRef.current[i]?.width ?? 60);
    return {
      transform: [
        {
          translateX: scrollX.interpolate({
            inputRange,
            outputRange: xRange,
            extrapolate: 'clamp',
          }),
        },
      ],
      width: scrollX.interpolate({
        inputRange,
        outputRange: wRange,
        extrapolate: 'clamp',
      }),
    };
  }, [scrollableTabBar, tabs, measuredCount, pageWidth, scrollX]);

  const pageNodes = React.Children.toArray(children);

  return (
    <View style={styles.root} onLayout={handleContainerLayout}>
      {showTabBar && tabs.length > 0 ? (
        <View
          style={[
            styles.tabBar,
            {
              borderBottomColor: theme.borderSubtle01Color,
              backgroundColor:
                tabBarBackgroundColor ?? theme.primaryBackgroundDefaultColor,
            },
          ]}>
          {scrollableTabBar ? (
            <ScrollView
              ref={tabScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollableTabContent}>
              <View style={styles.scrollableTabRow}>
                {tabs.map((tab, idx) => {
                  const active = safeIndex === idx;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      activeOpacity={0.75}
                      onPress={() => handleTabPress(idx)}
                      onLayout={e => {
                        const { x, width } = e.nativeEvent.layout;
                        tabLayoutsRef.current[idx] = { x, width };
                        const count =
                          tabLayoutsRef.current.filter(Boolean).length;
                        if (count !== measuredCount) {
                          setMeasuredCount(count);
                        }
                      }}
                      style={[
                        styles.scrollableTabItem,
                        !scrollableIndicatorStyle &&
                          active && [
                            styles.fallbackActiveTab,
                            { borderBottomColor: resolvedIndicatorColor },
                          ],
                      ]}>
                      <CustomText
                        variant={textVariant}
                        weight={active ? 'Semibold' : 'Regular'}
                        color={
                          active ? resolvedActiveColor : resolvedInactiveColor
                        }>
                        {tab.label}
                      </CustomText>
                    </TouchableOpacity>
                  );
                })}
                {scrollableIndicatorStyle ? (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.slidingIndicator,
                      { backgroundColor: resolvedIndicatorColor },
                      scrollableIndicatorStyle,
                    ]}
                  />
                ) : null}
              </View>
            </ScrollView>
          ) : (
            <View style={styles.equalTabRow}>
              {tabs.map((tab, idx) => {
                const active = safeIndex === idx;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    activeOpacity={0.75}
                    onPress={() => handleTabPress(idx)}
                    style={styles.equalTabItem}>
                    <CustomText
                      variant={textVariant}
                      weight={active ? 'Semibold' : 'Regular'}
                      numberOfLines={1}
                      color={
                        active ? resolvedActiveColor : resolvedInactiveColor
                      }>
                      {tab.label}
                    </CustomText>
                  </TouchableOpacity>
                );
              })}
              {fixedIndicatorStyle ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.slidingIndicator,
                    { backgroundColor: resolvedIndicatorColor },
                    fixedIndicatorStyle,
                  ]}
                />
              ) : null}
            </View>
          )}
        </View>
      ) : null}

      {headerAccessory}

      <Animated.ScrollView
        ref={pagerRef as any}
        horizontal
        pagingEnabled
        scrollEnabled={swipeEnabled && tabs.length > 1}
        bounces={false}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        nestedScrollEnabled
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false },
        )}
        onMomentumScrollEnd={handleMomentumEnd}
        style={styles.pager}>
        {tabs.map((tab, idx) => {
          const shouldRender = !lazy || visitedIndices.has(idx);
          return (
            <View key={tab.key} style={[styles.page, { width: pageWidth }]}>
              {shouldRender ? pageNodes[idx] ?? null : null}
            </View>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  tabBar: {
    borderBottomWidth: 1,
  },
  scrollableTabContent: {
    paddingHorizontal: 12,
  },
  scrollableTabRow: {
    flexDirection: 'row',
    position: 'relative',
    gap: 18,
  },
  scrollableTabItem: {
    paddingVertical: 11,
    paddingHorizontal: 6,
  },
  equalTabRow: {
    flexDirection: 'row',
    position: 'relative',
  },
  equalTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  fallbackActiveTab: {
    borderBottomWidth: 3,
  },
  slidingIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
});
