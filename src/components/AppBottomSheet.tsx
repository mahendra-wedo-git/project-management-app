import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth, Shadows } from '../theme/tokens';
import { CustomText } from './CustomText';

export interface AppBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  headerVariant?: 'left' | 'center';
  showCloseButton?: boolean;
  showHeaderDivider?: boolean;
  snapPoints?: Array<string | number>;
  maxHeightRatio?: number;
  scrollable?: boolean;
  floating?: boolean;
  dismissKeyboardOnOpen?: boolean;
  footer?: React.ReactNode;
  overlays?: React.ReactNode;
  nested?: boolean;
  contentStyle?: ViewStyle;
  contentContainerStyle?: ViewStyle;
  children: React.ReactNode;
}

function parseMaxHeight(
  snapPoints: Array<string | number> | undefined,
  maxHeightRatio: number | undefined,
  windowHeight: number,
  floating: boolean,
  bottomOffset: number,
  topInset: number,
): number {
  const safeCeiling = Math.max(
    240,
    windowHeight - topInset - (floating ? bottomOffset + 22 : 16),
  );
  if (typeof maxHeightRatio === 'number' && maxHeightRatio > 0) {
    return Math.min(safeCeiling, Math.round(windowHeight * maxHeightRatio));
  }
  if (!snapPoints || snapPoints.length === 0) {
    return Math.min(safeCeiling, Math.round(windowHeight * 0.85));
  }
  const values = snapPoints
    .map(pt => {
      if (typeof pt === 'number') {
        return pt;
      }
      const trimmed = pt.trim();
      if (trimmed.endsWith('%')) {
        const pct = Number(trimmed.slice(0, -1));
        if (!Number.isNaN(pct) && pct > 0) {
          return Math.round((pct / 100) * windowHeight);
        }
      }
      const num = Number(trimmed);
      return !Number.isNaN(num) && num > 0 ? num : 0;
    })
    .filter(v => v > 0);
  if (values.length === 0) {
    return Math.min(safeCeiling, Math.round(windowHeight * 0.85));
  }
  return Math.min(safeCeiling, Math.max(...values));
}

const DISMISS_DISTANCE = 92;
const DISMISS_VELOCITY = 0.75;
const HANDOFF_DELAY_MS = Platform.OS === 'ios' ? 60 : 0;

// Serializes native <Modal> presentations across sibling AppBottomSheet instances
// so iOS UIKit never tries to present a second modal while another is still mounted/dismissing.
let activeSheet: { id: symbol; isClosing: boolean; forceClose?: () => void } | null = null;
let handoffTimer: ReturnType<typeof setTimeout> | null = null;
const pendingSheets: Array<{ id: symbol; onAcquire: () => void }> = [];

function cancelPendingSheet(id: symbol) {
  const idx = pendingSheets.findIndex(item => item.id === id);
  if (idx !== -1) {
    pendingSheets.splice(idx, 1);
  }
}

function acquireSheetSlot(id: symbol, onAcquire: () => void): boolean {
  if (activeSheet === null || activeSheet.id === id) {
    if (handoffTimer) {
      clearTimeout(handoffTimer);
      handoffTimer = null;
    }
    activeSheet = { id, isClosing: false };
    cancelPendingSheet(id);
    return true;
  }
  cancelPendingSheet(id);
  pendingSheets.push({ id, onAcquire });
  if (activeSheet.isClosing && activeSheet.forceClose) {
    activeSheet.forceClose();
  }
  return false;
}

function markSheetClosing(id: symbol, forceClose: () => void) {
  if (activeSheet && activeSheet.id === id) {
    activeSheet.isClosing = true;
    activeSheet.forceClose = forceClose;
  }
}

function releaseSheetSlot(id: symbol) {
  cancelPendingSheet(id);
  if (!activeSheet || activeSheet.id !== id) {
    return;
  }
  activeSheet = null;
  if (pendingSheets.length === 0) {
    return;
  }
  const flushNext = () => {
    handoffTimer = null;
    if (activeSheet !== null || pendingSheets.length === 0) {
      return;
    }
    const next = pendingSheets.shift();
    if (next) {
      activeSheet = { id: next.id, isClosing: false };
      next.onAcquire();
    }
  };
  if (HANDOFF_DELAY_MS > 0) {
    if (handoffTimer) {
      clearTimeout(handoffTimer);
    }
    handoffTimer = setTimeout(flushNext, HANDOFF_DELAY_MS);
  } else {
    flushNext();
  }
}

export function __resetAppBottomSheetCoordinator() {
  if (handoffTimer) {
    clearTimeout(handoffTimer);
    handoffTimer = null;
  }
  activeSheet = null;
  pendingSheets.length = 0;
}

export const AppBottomSheet: React.FC<AppBottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  headerRight,
  headerVariant = 'left',
  showCloseButton = true,
  showHeaderDivider = false,
  snapPoints,
  maxHeightRatio,
  scrollable = true,
  floating = true,
  dismissKeyboardOnOpen = true,
  footer,
  overlays,
  nested = false,
  contentStyle,
  contentContainerStyle,
  children,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const [rendered, setRendered] = useState(visible);
  const renderedRef = useRef(visible);
  const visibleRef = useRef(visible);
  const sheetIdRef = useRef<symbol>(Symbol('AppBottomSheet'));
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  const dismissingRef = useRef(false);

  onCloseRef.current = onClose;
  renderedRef.current = rendered;
  visibleRef.current = visible;

  const bottomMargin = floating ? Math.max(insets.bottom, 10) : 0;
  const maxHeight = useMemo(
    () =>
      parseMaxHeight(
        snapPoints,
        maxHeightRatio,
        windowHeight,
        floating,
        bottomMargin,
        insets.top,
      ),
    [snapPoints, maxHeightRatio, windowHeight, floating, bottomMargin, insets.top],
  );

  const offscreenOffset = Math.min(windowHeight, maxHeight + 80);

  const animateSheetIn = useCallback(() => {
    dismissingRef.current = false;
    if (dismissKeyboardOnOpen) {
      Keyboard.dismiss();
    }
    setRendered(true);
    dragY.setValue(0);
    progress.stopAnimation();
    progress.setValue(0);
    Animated.spring(progress, {
      toValue: 1,
      damping: 26,
      stiffness: 240,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [dismissKeyboardOnOpen, dragY, progress]);

  useEffect(() => {
    const id = sheetIdRef.current;
    if (visible) {
      if (nested) {
        animateSheetIn();
        return;
      }
      if (acquireSheetSlot(id, () => {
        if (visibleRef.current) {
          animateSheetIn();
        } else {
          releaseSheetSlot(id);
        }
      })) {
        animateSheetIn();
      }
    } else if (renderedRef.current) {
      progress.stopAnimation();
      const finalizeClose = () => {
        progress.stopAnimation();
        renderedRef.current = false;
        setRendered(false);
        dragY.setValue(0);
        dismissingRef.current = false;
        if (!nested) {
          releaseSheetSlot(id);
        }
      };
      if (!nested) {
        markSheetClosing(id, finalizeClose);
        if (pendingSheets.length > 0 && activeSheet?.id === id) {
          // Another sibling sheet is waiting to open (e.g. Form -> Log Date picker):
          // detach this native <Modal> right away so UIKit presents the next one cleanly.
          finalizeClose();
          return;
        }
      }
      Animated.timing(progress, {
        toValue: 0,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          finalizeClose();
        }
      });
    } else if (!nested) {
      cancelPendingSheet(id);
    }
  }, [visible, nested, animateSheetIn, progress, dragY]);

  useEffect(() => {
    if (nested) {
      return;
    }
    const id = sheetIdRef.current;
    return () => {
      releaseSheetSlot(id);
    };
  }, [nested]);

  const requestClose = useCallback(() => {
    if (dismissingRef.current) {
      return;
    }
    Keyboard.dismiss();
    onCloseRef.current();
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.25,
        onPanResponderGrant: () => {
          dragY.stopAnimation();
        },
        onPanResponderMove: (_, gesture) => {
          if (gesture.dy > 0) {
            dragY.setValue(gesture.dy);
          } else {
            // Subtle rubber-band resistance when pulling upward
            dragY.setValue(gesture.dy * 0.14);
          }
        },
        onPanResponderRelease: (_, gesture) => {
          if (
            gesture.dy > DISMISS_DISTANCE ||
            gesture.vy > DISMISS_VELOCITY
          ) {
            dismissingRef.current = true;
            Keyboard.dismiss();
            Animated.parallel([
              Animated.timing(dragY, {
                toValue: offscreenOffset,
                duration: 200,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(progress, {
                toValue: 0,
                duration: 190,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
              }),
            ]).start(() => {
              dismissingRef.current = false;
              renderedRef.current = false;
              setRendered(false);
              dragY.setValue(0);
              if (!nested) {
                releaseSheetSlot(sheetIdRef.current);
              }
              onCloseRef.current();
            });
          } else {
            Animated.spring(dragY, {
              toValue: 0,
              damping: 22,
              stiffness: 260,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(dragY, {
            toValue: 0,
            damping: 22,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        },
      }),
    [dragY, progress, offscreenOffset, nested],
  );

  if (!rendered) {
    return null;
  }

  const baseTranslateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [offscreenOffset, 0],
  });

  const combinedTranslateY = Animated.add(baseTranslateY, dragY);

  const backdropDragFade = dragY.interpolate({
    inputRange: [0, Math.max(220, offscreenOffset * 0.65)],
    outputRange: [1, 0.15],
    extrapolate: 'clamp',
  });

  const backdropOpacity = Animated.multiply(progress, backdropDragFade);

  const hasHeader = Boolean(title || subtitle || headerRight);
  const isCenteredHeader = headerVariant === 'center';

  const sheetBorderColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.09)'
    : 'rgba(15, 23, 42, 0.06)';

  const backdropColor = theme.isDark
    ? 'rgba(0, 0, 0, 0.62)'
    : 'rgba(15, 23, 42, 0.36)';

  const handleColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(15, 23, 42, 0.16)';

  const closeBgColor = theme.isDark
    ? 'rgba(255, 255, 255, 0.09)'
    : 'rgba(15, 23, 42, 0.06)';

  const innerContent = (
    <View style={nested ? styles.nestedOverlay : styles.root}>
      <Animated.View
        style={[
          styles.backdrop,
          {
            backgroundColor: backdropColor,
            opacity: backdropOpacity,
          },
        ]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={requestClose}
          accessibilityLabel="Dismiss bottom sheet"
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheetHost,
          floating
            ? [styles.floatingHost, { marginBottom: bottomMargin }]
            : styles.dockedHost,
          { transform: [{ translateY: combinedTranslateY }] },
        ]}>
        <View
          style={[
            Shadows.sheet,
            floating ? styles.floatingShadow : styles.dockedShadow,
            { maxHeight },
          ]}>
          <View
            style={[
              styles.sheet,
              floating ? styles.floatingSheet : styles.dockedSheet,
              {
                backgroundColor: theme.layer2BackgroundColor,
                borderColor: sheetBorderColor,
                borderWidth: floating
                  ? BorderWidth.default
                  : BorderWidth.hairline,
                maxHeight,
                paddingBottom: floating ? 0 : Math.max(insets.bottom, 12),
              },
              contentStyle,
            ]}>
              <View {...panResponder.panHandlers}>
                <View style={styles.handleWrap}>
                  <View
                    style={[styles.handle, { backgroundColor: handleColor }]}
                  />
                </View>

                {hasHeader ? (
                  <View
                    style={[
                      styles.header,
                      showHeaderDivider && [
                        styles.headerDivider,
                        { borderBottomColor: theme.borderSubtle01Color },
                      ],
                    ]}>
                    {isCenteredHeader ? (
                      <>
                        <View style={styles.headerSideSlot} />
                        <View style={styles.centerTitleBlock}>
                          {title ? (
                            <CustomText
                              variant="H5"
                              weight="Semibold"
                              color={theme.primaryTextColor}
                              numberOfLines={1}
                              style={styles.titleText}>
                              {title}
                            </CustomText>
                          ) : null}
                          {subtitle ? (
                            <CustomText
                              variant="XSmall"
                              color={theme.secondaryTextColor}
                              numberOfLines={2}
                              style={styles.centerSubtitle}>
                              {subtitle}
                            </CustomText>
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.headerSideSlot,
                            styles.headerSideSlotRight,
                          ]}>
                          {headerRight}
                          {showCloseButton ? (
                            <TouchableOpacity
                              onPress={requestClose}
                              activeOpacity={0.75}
                              accessibilityRole="button"
                              accessibilityLabel="Close"
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              style={[
                                styles.closeBtn,
                                { backgroundColor: closeBgColor },
                              ]}>
                              <X
                                size={16}
                                strokeWidth={2.2}
                                color={theme.secondaryTextColor}
                              />
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </>
                    ) : (
                      <>
                        <View style={styles.leftTitleBlock}>
                          {title ? (
                            <CustomText
                              variant="H5"
                              weight="Semibold"
                              color={theme.primaryTextColor}
                              numberOfLines={1}
                              style={styles.titleText}>
                              {title}
                            </CustomText>
                          ) : null}
                          {subtitle ? (
                            <CustomText
                              variant="XSmall"
                              color={theme.secondaryTextColor}
                              numberOfLines={2}
                              style={styles.subtitleText}>
                              {subtitle}
                            </CustomText>
                          ) : null}
                        </View>

                        <View style={styles.headerActions}>
                          {headerRight}
                          {showCloseButton ? (
                            <TouchableOpacity
                              onPress={requestClose}
                              activeOpacity={0.75}
                              accessibilityRole="button"
                              accessibilityLabel="Close"
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              style={[
                                styles.closeBtn,
                                { backgroundColor: closeBgColor },
                              ]}>
                              <X
                                size={16}
                                strokeWidth={2.2}
                                color={theme.secondaryTextColor}
                              />
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </>
                    )}
                  </View>
                ) : null}
              </View>

              {scrollable ? (
                <ScrollView
                  style={styles.scroll}
                  contentContainerStyle={[
                    styles.scrollContent,
                    footer ? styles.scrollContentWithFooter : null,
                    contentContainerStyle,
                  ]}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  bounces>
                  {children}
                </ScrollView>
              ) : (
                <View
                  style={[
                    styles.fixedContent,
                    footer ? styles.fixedContentWithFooter : null,
                    contentContainerStyle,
                  ]}>
                  {children}
                </View>
              )}

              {footer ? (
                <View
                  style={[
                    styles.footer,
                    {
                      borderTopColor: theme.isDark
                        ? 'rgba(255, 255, 255, 0.06)'
                        : 'rgba(15, 23, 42, 0.05)',
                      backgroundColor: theme.layer2BackgroundColor,
                    },
                  ]}>
                  {footer}
                </View>
              ) : null}
              </View>
            </View>
          </Animated.View>
          {overlays}
        </View>
  );

  if (nested) {
    return innerContent;
  }

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}>
        {innerContent}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  nestedOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    zIndex: 100,
    elevation: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetHost: {
    width: '100%',
    position: 'relative',
  },
  floatingHost: {
    paddingHorizontal: 10,
  },
  dockedHost: {
    paddingHorizontal: 0,
  },
  floatingShadow: {
    width: '100%',
    borderRadius: BorderRadius.sheet,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  dockedShadow: {
    width: '100%',
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  sheet: {
    width: '100%',
    overflow: 'hidden',
  },
  floatingSheet: {
    borderRadius: BorderRadius.sheet,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  dockedSheet: {
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderBottomWidth: 0,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 12,
  },
  headerDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 4,
  },
  headerSideSlot: {
    minWidth: 34,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerSideSlotRight: {
    justifyContent: 'flex-end',
    gap: 8,
  },
  centerTitleBlock: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  centerSubtitle: {
    textAlign: 'center',
  },
  leftTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleText: {
    letterSpacing: -0.3,
    fontSize: 19,
    lineHeight: 24,
  },
  subtitleText: {
    lineHeight: 17,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 24,
  },
  scrollContentWithFooter: {
    paddingBottom: 12,
  },
  fixedContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 20,
    flexShrink: 1,
  },
  fixedContentWithFooter: {
    paddingBottom: 12,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
