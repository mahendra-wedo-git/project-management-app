import React, { useEffect } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react-native';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import { hideToast } from '../store/slices/uiSlice';
import { BorderRadius, BorderWidth, Shadows, Spacing } from '../theme/tokens';
import { ToastType } from '../types/enums';
import { CustomText } from './CustomText';

export const ToastBanner: React.FC = () => {
  const toast = useAppSelector(s => s.ui.toast);
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      dispatch(hideToast());
    }, toast.duration ?? 2500);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) return null;

  const bg =
    toast.type === ToastType.success
      ? theme.toastSuccessColor
      : toast.type === ToastType.warning
      ? theme.toastWarningColor
      : toast.type === ToastType.failure
      ? theme.toastErrorColor
      : theme.toastDefaultColor;

  const borderColor =
    toast.type === ToastType.success
      ? theme.toastSuccessBorderColor
      : toast.type === ToastType.warning
      ? theme.toastWarningBorderColor
      : toast.type === ToastType.failure
      ? theme.toastErrorBorderColor
      : theme.toastDefaultBorderColor;

  const textColor =
    toast.type === ToastType.success
      ? theme.toastSuccessTextColor
      : toast.type === ToastType.warning
      ? theme.toastWarningTextColor
      : toast.type === ToastType.failure
      ? theme.toastErrorTextColor
      : theme.toastDefaultTextColor;

  const IconComponent =
    toast.type === ToastType.success
      ? CheckCircle2
      : toast.type === ToastType.failure
      ? XCircle
      : toast.type === ToastType.warning
      ? AlertTriangle
      : Info;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom + 16, 24) }]}>
      <View
        style={[
          styles.card,
          Shadows.sm,
          { backgroundColor: bg, borderColor },
        ]}>
        <IconComponent size={18} color={textColor} />
        <CustomText
          variant="Small"
          weight="Semibold"
          overrideColor
          color={textColor}
          numberOfLines={3}
          style={styles.message}>
          {toast.message}
        </CustomText>
        <TouchableOpacity
          onPress={() => dispatch(hideToast())}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <X size={16} color={theme.tertiaryTextColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing[4],
    right: Spacing[4],
    zIndex: 9999,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: BorderWidth.default,
    borderRadius: BorderRadius.lg, // matches timely-fronted Toast rounded-lg
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3.5],
  },
  message: {
    flex: 1,
    marginHorizontal: Spacing[2.5],
  },
});
