import React, { useEffect, useMemo } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth, Shadows } from '../theme/tokens';
import { CustomText } from './CustomText';

interface AppBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  snapPoints?: Array<string | number>;
  scrollable?: boolean;
  children: React.ReactNode;
}

function parseMaxHeight(
  snapPoints: Array<string | number> | undefined,
  windowHeight: number,
): number {
  if (!snapPoints || snapPoints.length === 0) {
    return Math.round(windowHeight * 0.85);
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
    return Math.round(windowHeight * 0.85);
  }
  return Math.min(Math.round(windowHeight * 0.94), Math.max(...values));
}

export const AppBottomSheet: React.FC<AppBottomSheetProps> = ({
  visible,
  onClose,
  title,
  snapPoints,
  scrollable = true,
  children,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
    }
  }, [visible]);

  const maxHeight = useMemo(
    () => parseMaxHeight(snapPoints, windowHeight),
    [snapPoints, windowHeight],
  );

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
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}>
        <Pressable style={styles.backdrop} onPress={handleClose}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              Shadows.md,
              {
                backgroundColor: theme.layer2BackgroundColor,
                borderTopColor: theme.borderSubtle01Color,
                borderTopWidth: BorderWidth.hairline,
                maxHeight,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}>
            <View style={styles.handleWrap}>
              <View
                style={[
                  styles.handle,
                  { backgroundColor: theme.borderStrong01Color },
                ]}
              />
            </View>

            {title ? (
              <View
                style={[
                  styles.header,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <CustomText
                  variant="H6"
                  weight="Semibold"
                  color={theme.primaryTextColor}>
                  {title}
                </CustomText>
              </View>
            ) : null}

            {scrollable ? (
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                {children}
              </ScrollView>
            ) : (
              <View style={styles.fixedContent}>{children}</View>
            )}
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
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    paddingTop: 10,
    width: '100%',
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  fixedContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
});
