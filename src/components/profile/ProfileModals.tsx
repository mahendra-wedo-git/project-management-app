import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Camera, Mail, Trash2 } from 'lucide-react-native';
import { AppBottomSheet } from '../AppBottomSheet';
import {
  SheetFooterActions,
  getSheetCardSurface,
} from '../BottomSheetPrimitives';
import { useAppDispatch, useTheme } from '../../store/hooks';
import {
  deactivateAccount,
  generateEmailCode,
  verifyEmailCode,
} from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import { CustomText } from '../CustomText';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ChangeEmailModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccessSignOut: () => Promise<void>;
}

/**
 * Two-step email change flow mirroring timely-fronted's ChangeEmailModal:
 * Step 1: POST /api/users/me/email/generate-code/
 * Step 2: PATCH /api/users/me/email/ -> sign out
 */
export const ChangeEmailModal: React.FC<ChangeEmailModalProps> = ({
  visible,
  onClose,
  onSuccessSignOut,
}) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();

  const [step, setStep] = useState<'EMAIL' | 'UNIQUE_CODE'>('EMAIL');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [emailError, setEmailError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) {
      setStep('EMAIL');
      setEmail('');
      setCode('');
      setEmailError('');
      setCodeError('');
      setSubmitting(false);
    }
  }, [visible]);

  const isCodeStep = step === 'UNIQUE_CODE';

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    if (!isCodeStep) {
      if (!trimmedEmail) {
        setEmailError('Email is required.');
        return;
      }
      if (!EMAIL_REGEX.test(trimmedEmail)) {
        setEmailError('Please enter a valid email address.');
        return;
      }
      setEmailError('');
      setSubmitting(true);
      const res = await dispatch(generateEmailCode({ email: trimmedEmail }));
      setSubmitting(false);
      if (generateEmailCode.fulfilled.match(res)) {
        setStep('UNIQUE_CODE');
      } else {
        setEmailError(
          (res.payload as string) ||
            'Failed to send the verification code. Please try again.',
        );
      }
      return;
    }

    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setCodeError('Verification code is required.');
      return;
    }
    setCodeError('');
    setSubmitting(true);
    const res = await dispatch(
      verifyEmailCode({ email: trimmedEmail, code: trimmedCode }),
    );
    setSubmitting(false);
    if (verifyEmailCode.fulfilled.match(res)) {
      dispatch(
        showToast({
          message:
            'Email updated successfully. Please sign in again with your new email.',
          type: ToastType.success,
        }),
      );
      onClose();
      await onSuccessSignOut();
    } else {
      setCodeError((res.payload as string) || 'Invalid verification code.');
    }
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Change email"
      subtitle={
        isCodeStep
          ? 'Enter the verification code sent to your new email.'
          : 'We will send a verification code to confirm it.'
      }
      headerRight={<Mail size={18} color={theme.primaryColour} />}
      snapPoints={['65%']}
      footer={
        <SheetFooterActions
          secondaryLabel="Cancel"
          secondaryDisabled={submitting}
          onSecondaryPress={onClose}
          primaryLabel={isCodeStep ? 'Confirm' : 'Continue'}
          primaryLoading={submitting}
          onPrimaryPress={handleSubmit}
        />
      }>
      <View style={styles.fieldGroup}>
        <CustomText
          variant="Small"
          weight="Medium"
          color={theme.tertiaryTextColor}>
          New email
        </CustomText>
        <TextInput
          value={email}
          onChangeText={val => {
            setEmail(val);
            if (emailError) {
              setEmailError('');
            }
          }}
          editable={!isCodeStep && !submitting}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="name@company.com"
          placeholderTextColor={theme.placeholderTextColor}
          style={[
            styles.input,
            {
              color: isCodeStep
                ? theme.secondaryTextColor
                : theme.primaryTextColor,
              borderColor: emailError
                ? theme.textErrorColor
                : theme.borderSubtle01Color,
              backgroundColor: isCodeStep
                ? theme.tertiaryBackgroundDefaultColor
                : theme.primaryBackgroundDefaultColor,
            },
          ]}
        />
        {emailError ? (
          <CustomText variant="XSmall" color={theme.textErrorColor}>
            {emailError}
          </CustomText>
        ) : null}
      </View>

      {isCodeStep ? (
        <View style={styles.fieldGroup}>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.tertiaryTextColor}>
            Verification code
          </CustomText>
          <TextInput
            value={code}
            onChangeText={val => {
              setCode(val);
              if (codeError) {
                setCodeError('');
              }
            }}
            editable={!submitting}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="Enter the 6-digit code"
            placeholderTextColor={theme.placeholderTextColor}
            style={[
              styles.input,
              {
                color: theme.primaryTextColor,
                borderColor: codeError
                  ? theme.textErrorColor
                  : theme.borderSubtle01Color,
                backgroundColor: theme.primaryBackgroundDefaultColor,
              },
            ]}
          />
          {codeError ? (
            <CustomText variant="XSmall" color={theme.textErrorColor}>
              {codeError}
            </CustomText>
          ) : (
            <CustomText variant="XSmall" color="#16A34A">
              The code is valid for 10 minutes. Check your inbox (and spam
              folder).
            </CustomText>
          )}
        </View>
      ) : null}
    </AppBottomSheet>
  );
};

interface DeactivateAccountModalProps {
  visible: boolean;
  onClose: () => void;
  onDeactivated: () => Promise<void>;
}

/**
 * Confirmation modal for deactivating the user's account (DELETE /api/users/me/).
 */
export const DeactivateAccountModal: React.FC<DeactivateAccountModalProps> = ({
  visible,
  onClose,
  onDeactivated,
}) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const [isDeactivating, setIsDeactivating] = useState(false);

  const handleConfirm = async () => {
    if (isDeactivating) {
      return;
    }
    setIsDeactivating(true);
    const res = await dispatch(deactivateAccount());
    setIsDeactivating(false);
    if (deactivateAccount.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: 'Account deactivated successfully.',
          type: ToastType.success,
        }),
      );
      onClose();
      await onDeactivated();
    } else {
      dispatch(
        showToast({
          message:
            (res.payload as string) || 'Failed to deactivate account.',
          type: ToastType.failure,
        }),
      );
    }
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Deactivate your account"
      snapPoints={['45%']}
      scrollable={false}
      footer={
        <SheetFooterActions
          secondaryLabel="Cancel"
          secondaryDisabled={isDeactivating}
          onSecondaryPress={onClose}
          primaryLabel={isDeactivating ? 'Deactivating...' : 'Confirm'}
          primaryColor={theme.textErrorColor}
          primaryLoading={isDeactivating}
          onPrimaryPress={handleConfirm}
        />
      }>
      <CustomText
        variant="Small"
        color={theme.secondaryTextColor}
        style={styles.description}>
        When deactivating an account, all of the data and resources within that
        account will be permanently removed and cannot be recovered.
      </CustomText>
    </AppBottomSheet>
  );
};

interface PhotoActionSheetProps {
  visible: boolean;
  title: string;
  uploadLabel: string;
  hasExistingPhoto: boolean;
  busy?: boolean;
  onClose: () => void;
  onUpload: () => void;
  onRemove: () => void;
}

/**
 * Compact action sheet for uploading or removing an avatar or cover image.
 */
export const PhotoActionSheet: React.FC<PhotoActionSheetProps> = ({
  visible,
  title,
  uploadLabel,
  hasExistingPhoto,
  busy = false,
  onClose,
  onUpload,
  onRemove,
}) => {
  const theme = useTheme();

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      snapPoints={['48%']}
      scrollable>
      <View
        style={[
          styles.photoCardGroup,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        <TouchableOpacity
          activeOpacity={0.75}
          disabled={busy}
          onPress={() => {
            onClose();
            onUpload();
          }}
          style={[
            styles.optionRow,
            hasExistingPhoto && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.borderSubtle01Color,
            },
          ]}>
          <View
            style={[
              styles.optionIconWrap,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : '#F1F5F9',
              },
            ]}>
            {busy ? (
              <ActivityIndicator size="small" color={theme.primaryColour} />
            ) : (
              <Camera size={17} color={theme.primaryTextColor} />
            )}
          </View>
          <CustomText variant="Medium" weight="Medium">
            {uploadLabel}
          </CustomText>
        </TouchableOpacity>

        {hasExistingPhoto ? (
          <TouchableOpacity
            activeOpacity={0.75}
            disabled={busy}
            onPress={() => {
              onClose();
              onRemove();
            }}
            style={styles.optionRow}>
            <View
              style={[
                styles.optionIconWrap,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(220, 62, 62, 0.16)'
                    : 'rgba(220, 62, 62, 0.08)',
                },
              ]}>
              <Trash2 size={17} color={theme.textErrorColor} />
            </View>
            <CustomText
              variant="Medium"
              weight="Medium"
              color={theme.textErrorColor}>
              Remove photo
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  description: {
    lineHeight: 20,
  },
  fieldGroup: {
    gap: 6,
    marginBottom: 14,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 15,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  photoCardGroup: {
    borderRadius: 16,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
  },
  optionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
