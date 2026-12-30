import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth } from '../theme/tokens';
import { CustomText } from './CustomText';

interface SheetSectionLabelProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Uppercase micro section header inspired by modern floating bottom sheets.
 */
export const SheetSectionLabel: React.FC<SheetSectionLabelProps> = ({
  children,
  style,
}) => {
  const theme = useTheme();
  return (
    <View style={[styles.sectionLabelWrap, style]}>
      <CustomText
        variant="overline"
        weight="Semibold"
        color={theme.placeholderTextColor}
        style={styles.sectionLabelText}>
        {children}
      </CustomText>
    </View>
  );
};

interface SheetSearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  style?: ViewStyle;
}

/**
 * Soft borderless pill search field matching the reference floating sheet design.
 */
export const SheetSearchInput: React.FC<SheetSearchInputProps> = ({
  value,
  onChangeText,
  placeholder = 'Search...',
  autoFocus = false,
  style,
}) => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.searchBox,
        {
          backgroundColor: theme.isDark
            ? 'rgba(255, 255, 255, 0.06)'
            : '#F3F4F6',
        },
        style,
      ]}>
      <Search
        size={16}
        strokeWidth={2}
        color={theme.placeholderTextColor}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.placeholderTextColor}
        autoFocus={autoFocus}
        autoCorrect={false}
        style={[styles.searchInput, { color: theme.primaryTextColor }]}
      />
      {value ? (
        <TouchableOpacity
          onPress={() => onChangeText('')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Clear search">
          <X size={15} strokeWidth={2.2} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

interface SheetFooterActionsProps {
  primaryLabel: string;
  onPrimaryPress: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  primaryColor?: string;
  primaryLeftIcon?: React.ReactNode;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
  secondaryDisabled?: boolean;
  secondaryLeftIcon?: React.ReactNode;
  secondaryHighlight?: boolean;
}

/**
 * Cohesive rounded dual/single footer button bar for bottom sheets.
 */
export const SheetFooterActions: React.FC<SheetFooterActionsProps> = ({
  primaryLabel,
  onPrimaryPress,
  primaryDisabled = false,
  primaryLoading = false,
  primaryColor,
  primaryLeftIcon,
  secondaryLabel,
  onSecondaryPress,
  secondaryDisabled = false,
  secondaryLeftIcon,
  secondaryHighlight = false,
}) => {
  const theme = useTheme();
  const primaryBg = primaryDisabled
    ? theme.primaryDisabledColor
    : primaryColor || theme.primaryColour;

  const secondaryBg = secondaryHighlight
    ? theme.isDark
      ? 'rgba(63, 118, 255, 0.16)'
      : '#ECF1FF'
    : theme.isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : '#F1F5F9';

  const secondaryBorder = secondaryHighlight
    ? theme.isDark
      ? 'rgba(63, 118, 255, 0.35)'
      : 'rgba(63, 118, 255, 0.22)'
    : 'transparent';

  const secondaryTextColor = secondaryDisabled
    ? theme.placeholderTextColor
    : secondaryHighlight
    ? theme.primaryColour
    : theme.primaryTextColor;

  return (
    <View style={styles.footerRow}>
      {secondaryLabel && onSecondaryPress ? (
        <TouchableOpacity
          activeOpacity={0.78}
          disabled={secondaryDisabled}
          onPress={onSecondaryPress}
          style={[
            styles.footerBtn,
            {
              backgroundColor: secondaryBg,
              borderColor: secondaryBorder,
              borderWidth: secondaryHighlight ? BorderWidth.default : 0,
            },
          ]}>
          {secondaryLeftIcon ? (
            <View style={styles.btnIcon}>{secondaryLeftIcon}</View>
          ) : null}
          <CustomText
            variant="Medium"
            weight="Semibold"
            overrideColor
            color={secondaryTextColor}>
            {secondaryLabel}
          </CustomText>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.82}
        disabled={primaryDisabled || primaryLoading}
        onPress={onPrimaryPress}
        style={[
          styles.footerBtn,
          { backgroundColor: primaryBg },
        ]}>
        {primaryLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            {primaryLeftIcon ? (
              <View style={styles.btnIcon}>{primaryLeftIcon}</View>
            ) : null}
            <CustomText
              variant="Medium"
              weight="Semibold"
              overrideColor
              color="#FFFFFF">
              {primaryLabel}
            </CustomText>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
};

interface SheetToggleSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

const SWITCH_WIDTH = 46;
const SWITCH_HEIGHT = 26;
const SWITCH_PADDING = 2;
const THUMB_SIZE = SWITCH_HEIGHT - SWITCH_PADDING * 2;
const THUMB_TRANSLATE = SWITCH_WIDTH - THUMB_SIZE - SWITCH_PADDING * 2;

/**
 * Cross-platform animated toggle switch immune to iOS 26 UISwitch frame offset bugs.
 */
export const SheetToggleSwitch: React.FC<SheetToggleSwitchProps> = ({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}) => {
  const theme = useTheme();
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      damping: 20,
      stiffness: 280,
      mass: 0.7,
      useNativeDriver: false,
    }).start();
  }, [value, anim]);

  const inactiveTrack = theme.isDark
    ? 'rgba(255, 255, 255, 0.16)'
    : '#E2E8F0';

  const trackColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [inactiveTrack, theme.primaryColour],
  });

  const thumbX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, THUMB_TRANSLATE],
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      onPress={() => onValueChange(!value)}
      style={disabled ? styles.switchDisabled : undefined}>
      <Animated.View
        style={[
          styles.switchTrack,
          { backgroundColor: trackColor },
        ]}>
        <Animated.View
          style={[
            styles.switchThumb,
            { transform: [{ translateX: thumbX }] },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
};

interface SheetCardStyleOptions {
  isDark: boolean;
  active?: boolean;
  activeBg?: string;
  activeBorder?: string;
}

export function getSheetCardSurface({
  isDark,
  active = false,
  activeBg,
  activeBorder,
}: SheetCardStyleOptions): ViewStyle {
  if (active) {
    return {
      backgroundColor:
        activeBg ||
        (isDark
          ? 'rgba(63, 118, 255, 0.14)'
          : 'rgba(63, 118, 255, 0.07)'),
      borderColor:
        activeBorder ||
        (isDark
          ? 'rgba(63, 118, 255, 0.4)'
          : 'rgba(63, 118, 255, 0.28)'),
      borderWidth: BorderWidth.default,
    };
  }
  return {
    backgroundColor: isDark
      ? 'rgba(255, 255, 255, 0.04)'
      : '#FFFFFF',
    borderColor: isDark
      ? 'rgba(255, 255, 255, 0.09)'
      : 'rgba(15, 23, 42, 0.08)',
    borderWidth: BorderWidth.default,
  };
}

const styles = StyleSheet.create({
  sectionLabelWrap: {
    marginBottom: 8,
    marginTop: 4,
  },
  sectionLabelText: {
    textTransform: 'uppercase',
    letterSpacing: 0.75,
    fontSize: 11,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: BorderRadius.sheetControl,
    paddingHorizontal: 14,
    height: 44,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  footerBtn: {
    flex: 1,
    height: 48,
    borderRadius: BorderRadius.sheetControl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  btnIcon: {
    marginRight: 7,
  },
  switchDisabled: {
    opacity: 0.5,
  },
  switchTrack: {
    width: SWITCH_WIDTH,
    height: SWITCH_HEIGHT,
    borderRadius: SWITCH_HEIGHT / 2,
    padding: SWITCH_PADDING,
    justifyContent: 'center',
  },
  switchThumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.2,
        shadowRadius: 2.5,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
});
