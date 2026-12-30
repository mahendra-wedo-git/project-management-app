import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Mail, Trash2, X } from 'lucide-react-native';
import { useAppDispatch, useTheme } from '../../store/hooks';
import {
  deactivateAccount,
  generateEmailCode,
  verifyEmailCode,
} from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import { CustomButton } from '../CustomButton';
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
  const insets = useSafeAreaInsets();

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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                paddingBottom: Math.max(insets.bottom, 20),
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

            <View style={styles.headerRow}>
              <View style={styles.headerTitleWrap}>
                <Mail size={18} color={theme.primaryColour} />
                <CustomText variant="H6" weight="Semibold">
                  Change email
                </CustomText>
              </View>
              <TouchableOpacity
                hitSlop={10}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close">
                <X size={20} color={theme.primaryTextColor} />
              </TouchableOpacity>
            </View>

            <CustomText
              variant="Small"
              color={theme.secondaryTextColor}
              style={styles.description}>
              {isCodeStep
                ? 'We have sent a verification code to your new email address. Enter it below to confirm the change.'
                : 'Enter your new email address. We will send a verification code to confirm it. You will be signed out after the change.'}
            </CustomText>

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

            <View
              style={[
                styles.actionsRow,
                { borderTopColor: theme.borderSubtle01Color },
              ]}>
              <CustomButton
                text="Cancel"
                filled={false}
                onPress={onClose}
                disabled={submitting}
                style={styles.actionBtn}
              />
              <CustomButton
                text={isCodeStep ? 'Confirm' : 'Continue'}
                loading={submitting}
                onPress={handleSubmit}
                style={styles.actionBtn}
              />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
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
  const insets = useSafeAreaInsets();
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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              paddingBottom: Math.max(insets.bottom, 20),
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

          <View style={styles.headerRow}>
            <CustomText variant="H6" weight="Semibold">
              Deactivate your account
            </CustomText>
            <TouchableOpacity
              hitSlop={10}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close">
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>

          <CustomText
            variant="Small"
            color={theme.secondaryTextColor}
            style={styles.description}>
            When deactivating an account, all of the data and resources within
            that account will be permanently removed and cannot be recovered.
          </CustomText>

          <View
            style={[
              styles.actionsRow,
              { borderTopColor: theme.borderSubtle01Color },
            ]}>
            <CustomButton
              text="Cancel"
              filled={false}
              onPress={onClose}
              disabled={isDeactivating}
              style={styles.actionBtn}
            />
            <CustomButton
              text={isDeactivating ? 'Deactivating...' : 'Confirm'}
              color={theme.textErrorColor}
              textColor="#FFFFFF"
              loading={isDeactivating}
              onPress={handleConfirm}
              style={styles.actionBtn}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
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
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              paddingBottom: Math.max(insets.bottom, 20),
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

          <View style={styles.headerRow}>
            <CustomText variant="H6" weight="Semibold">
              {title}
            </CustomText>
            <TouchableOpacity hitSlop={10} onPress={onClose}>
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            disabled={busy}
            onPress={() => {
              onClose();
              onUpload();
            }}
            style={[
              styles.optionRow,
              {
                borderColor: theme.borderSubtle01Color,
                backgroundColor: theme.secondaryBackgroundDefaultColor,
              },
            ]}>
            {busy ? (
              <ActivityIndicator size="small" color={theme.primaryColour} />
            ) : (
              <Camera size={18} color={theme.primaryTextColor} />
            )}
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
              style={[
                styles.optionRow,
                {
                  borderColor: theme.textErrorColor,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <Trash2 size={18} color={theme.textErrorColor} />
              <CustomText
                variant="Medium"
                weight="Medium"
                color={theme.textErrorColor}>
                Remove photo
              </CustomText>
            </TouchableOpacity>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  description: {
    lineHeight: 20,
  },
  fieldGroup: {
    gap: 6,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 15,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    flex: 1,
    height: 44,
    borderRadius: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
});
