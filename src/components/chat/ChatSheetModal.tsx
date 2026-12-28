import React, { useEffect } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { BorderWidth, Shadows } from '../../theme/tokens';
import { CustomText } from '../CustomText';

interface ChatSheetModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  maxHeightRatio?: number;
  contentStyle?: ViewStyle;
  dismissKeyboardOnOpen?: boolean;
  children: React.ReactNode;
}

/**
 * Cohesive bottom-sheet modal shared across the Chat module.
 * Handles safe-area insets, keyboard avoidance, drag handle, and theme elevation.
 */
export const ChatSheetModal: React.FC<ChatSheetModalProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  headerRight,
  maxHeightRatio = 0.85,
  contentStyle,
  dismissKeyboardOnOpen = false,
  children,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  useEffect(() => {
    if (visible && dismissKeyboardOnOpen) {
      Keyboard.dismiss();
    }
  }, [visible, dismissKeyboardOnOpen]);

  const handleClose = () => {
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <Pressable style={styles.backdrop} onPress={handleClose}>
          <Pressable
            onPress={() => { }}
            style={[
              styles.sheet,
              Shadows.md,
              {
                backgroundColor: theme.layer2BackgroundColor,
                borderTopColor: theme.borderSubtle01Color,
                borderTopWidth: BorderWidth.hairline,
                maxHeight: Math.round(windowHeight * maxHeightRatio),
                paddingBottom: Math.max(insets.bottom, 16),
              },
              contentStyle,
            ]}>
            <View style={styles.handleWrap}>
              <View
                style={[
                  styles.handle,
                  { backgroundColor: theme.borderStrong01Color },
                ]}
              />
            </View>

            {title || headerRight ? (
              <View
                style={[
                  styles.header,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.titleBlock}>
                  {title ? (
                    <CustomText
                      variant="H6"
                      weight="Semibold"
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {title}
                    </CustomText>
                  ) : null}
                  {subtitle ? (
                    <CustomText
                      variant="XSmall"
                      color={theme.placeholderTextColor}
                      numberOfLines={1}>
                      {subtitle}
                    </CustomText>
                  ) : null}
                </View>

                <View style={styles.headerActions}>
                  {headerRight}
                  <TouchableOpacity
                    onPress={handleClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={[
                      styles.closeBtn,
                      { backgroundColor: theme.secondaryBackgroundDefaultColor },
                    ]}>
                    <X size={16} color={theme.secondaryTextColor} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <View style={styles.body}>{children}</View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    opacity: 0.75,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
});
