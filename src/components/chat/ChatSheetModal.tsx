import React from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { AppBottomSheet } from '../AppBottomSheet';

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
 * Cohesive floating bottom-sheet modal shared across the Chat module.
 * Built on AppBottomSheet for consistent rounded geometry, depth layer,
 * spring animation, swipe-to-dismiss, safe areas, and theme elevation.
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
  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      headerRight={headerRight}
      maxHeightRatio={maxHeightRatio}
      scrollable={false}
      dismissKeyboardOnOpen={dismissKeyboardOnOpen}
      contentStyle={contentStyle}
      contentContainerStyle={styles.body}>
      {children}
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 16,
  },
});
