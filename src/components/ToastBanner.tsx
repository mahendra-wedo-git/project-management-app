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

  const IconComponent =
    toast.type === ToastType.success
      ? CheckCircle2
      : toast.type === ToastType.failure
      ? XCircle
      : toast.type === ToastType.warning
      ? AlertTriangle
      : Info;

  const iconColor =
    toast.type === ToastType.success
      ? theme.textSuccessColor
      : toast.type === ToastType.failure
      ? theme.textErrorColor
      : toast.type === ToastType.warning
      ? '#F59E0B'
      : theme.primaryColour;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom + 16, 24) }]}>
      <View style={[styles.card, { backgroundColor: bg, borderColor }]}>
        <IconComponent size={20} color={iconColor} />
        <CustomText
          variant="Small"
          weight="Medium"
          color={theme.isDark ? '#FFFFFF' : '#000000'}
          numberOfLines={3}
          style={styles.message}>
          {toast.message}
        </CustomText>
        <TouchableOpacity
          onPress={() => dispatch(hideToast())}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <X size={18} color={theme.primaryTextColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 8,
  },
  message: {
    flex: 1,
    marginHorizontal: 10,
  },
});
