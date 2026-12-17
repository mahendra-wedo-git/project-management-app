import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { CustomButton } from './CustomButton';
import { CustomText } from './CustomText';

interface EmptyStateProps {
  illustration?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onActionPress?: () => void;
  secondaryActionLabel?: string;
  onSecondaryActionPress?: () => void;
  noPermissionLabel?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  illustration,
  title,
  description,
  actionLabel,
  onActionPress,
  secondaryActionLabel,
  onSecondaryActionPress,
  noPermissionLabel,
}) => {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {illustration ? <View style={styles.illus}>{illustration}</View> : null}
      <CustomText
        variant="H5"
        weight="Semibold"
        color={theme.primaryTextColor}
        textAlign="center">
        {title}
      </CustomText>
      <CustomText
        variant="Small"
        color={theme.placeholderTextColor}
        textAlign="center"
        style={styles.desc}>
        {description}
      </CustomText>
      {noPermissionLabel ? (
        <View
          style={[
            styles.permBadge,
            { backgroundColor: theme.secondaryBackgroundSelectedColor },
          ]}>
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            {noPermissionLabel}
          </CustomText>
        </View>
      ) : null}
      {actionLabel && onActionPress ? (
        <CustomButton
          text={actionLabel}
          onPress={onActionPress}
          leftIcon={<Plus size={18} color="#FFFFFF" />}
          style={styles.btn}
        />
      ) : null}
      {secondaryActionLabel && onSecondaryActionPress ? (
        <CustomButton
          text={secondaryActionLabel}
          onPress={onSecondaryActionPress}
          filled={false}
          textColor={theme.primaryColour}
          borderColor={theme.primaryColour}
          style={styles.btnSecondary}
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
    paddingHorizontal: 32,
    paddingVertical: 40,
  },
  illus: {
    marginBottom: 24,
  },
  desc: {
    marginTop: 10,
    maxWidth: 300,
  },
  permBadge: {
    marginTop: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
  },
  btn: {
    marginTop: 24,
    width: 190,
    height: 42,
  },
  btnSecondary: {
    marginTop: 12,
    width: 215,
    height: 42,
  },
});
