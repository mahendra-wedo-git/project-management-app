import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AlertCircle, CloudOff } from 'lucide-react-native';
import { useAppSelector, useTheme } from '../store/hooks';
import { Colors } from '../theme/colors';
import { CustomButton } from './CustomButton';
import { CustomText } from './CustomText';

export const ErrorState: React.FC<{
  message?: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => {
  const isOnline = useAppSelector(s => s.ui.isOnline);
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {!isOnline ? (
        <CloudOff size={36} color={Colors.greyColor} />
      ) : (
        <AlertCircle size={36} color={Colors.greyColor} />
      )}
      <CustomText
        variant="Medium"
        weight="Medium"
        color={theme.primaryTextColor}
        style={styles.title}>
        {!isOnline ? 'No Internet' : message ?? 'Something went wrong'}
      </CustomText>
      {!isOnline ? (
        <CustomText
          variant="XSmall"
          color={theme.placeholderTextColor}
          style={styles.sub}>
          Please check your internet and try again
        </CustomText>
      ) : null}
      {onRetry ? (
        <CustomButton
          text="Reload"
          filled={false}
          removeStroke
          textColor={theme.primaryColour}
          onPress={onRetry}
          style={styles.retryBtn}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    marginTop: 18,
  },
  sub: {
    marginTop: 8,
  },
  retryBtn: {
    marginTop: 16,
    width: 140,
  },
});
