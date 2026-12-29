import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, ChevronRight, Mail, UserRound } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { resolveAssetUrl } from '../../api/endpoints';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  buildCachedImageSource,
  useCoalescedImageUri,
} from '../../utils/imagePrefetch';
import {
  AnimatedFadeIn,
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import {
  ChangeEmailModal,
  DeactivateAccountModal,
} from '../../components/profile/ProfileModals';
import { BorderRadius, BorderWidth, Spacing } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'ManageAccount'>;

export const ManageAccountScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const profile = useAppSelector(s => s.profile.userProfile);

  const [changeEmailOpen, setChangeEmailOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  const avatarUri = resolveAssetUrl(profile.avatar_url || profile.avatar);
  const readyAvatarUri = useCoalescedImageUri(avatarUri);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUri]);
  const displayName =
    [profile.first_name, profile.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() ||
    profile.display_name?.trim() ||
    profile.email ||
    'User';
  const initials = displayName.charAt(0).toUpperCase();
  const dangerTileBg = theme.isDark
    ? 'rgba(239, 68, 68, 0.14)'
    : 'rgba(220, 38, 38, 0.08)';

  const handleSignOutRedirect = async () => {
    await clearAllAppState(dispatch);
    navigation.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
  };

  return (
    <SafeAreaView
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Manage Account"
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView
        style={[
          styles.scroll,
          { backgroundColor: theme.secondaryBackgroundDefaultColor },
        ]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {/* Account Overview */}
        <AnimatedListItem index={0} staggerMs={50} translateY={12}>
          <View
            style={[
              styles.accountCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.avatarBox,
                { backgroundColor: theme.primary500Color },
              ]}>
              <CustomText
                variant="H5"
                weight="Semibold"
                overrideColor
                color="#FFFFFF">
                {initials}
              </CustomText>
              {readyAvatarUri && !avatarFailed ? (
                <Image
                  source={buildCachedImageSource(readyAvatarUri)}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  fadeDuration={120}
                  onError={() => setAvatarFailed(true)}
                />
              ) : null}
            </View>
            <View style={styles.accountInfo}>
              <CustomText
                variant="Medium"
                weight="Semibold"
                color={theme.primaryTextColor}
                numberOfLines={1}>
                {displayName}
              </CustomText>
              {!!profile.email && (
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}
                  numberOfLines={1}>
                  {profile.email}
                </CustomText>
              )}
            </View>
          </View>
        </AnimatedListItem>

        {/* Account Actions */}
        <AnimatedFadeIn delayMs={40}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.tertiaryTextColor}
            style={styles.sectionLabel}>
            ACCOUNT
          </CustomText>
        </AnimatedFadeIn>

        <AnimatedListItem index={1} staggerMs={50} translateY={12}>
          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <AnimatedScalePressable
              scaleTo={0.985}
              onPress={() => navigation.navigate('ProfileDetail')}
              style={[
                styles.actionRow,
                styles.rowBorder,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View
                style={[
                  styles.iconTile,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle00Color,
                  },
                ]}>
                <UserRound size={16} color={theme.secondaryTextColor} />
              </View>
              <View style={styles.actionTextCol}>
                <CustomText
                  variant="Medium"
                  weight="Medium"
                  color={theme.primaryTextColor}>
                  Edit profile
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}>
                  Name, photo, cover & timezone
                </CustomText>
              </View>
              <ChevronRight size={16} color={theme.placeholderTextColor} />
            </AnimatedScalePressable>

            <AnimatedScalePressable
              scaleTo={0.985}
              onPress={() => setChangeEmailOpen(true)}
              style={styles.actionRow}>
              <View
                style={[
                  styles.iconTile,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle00Color,
                  },
                ]}>
                <Mail size={16} color={theme.secondaryTextColor} />
              </View>
              <View style={styles.actionTextCol}>
                <CustomText
                  variant="Medium"
                  weight="Medium"
                  color={theme.primaryTextColor}>
                  Change email
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}
                  numberOfLines={1}>
                  {profile.email || 'Update your sign-in email'}
                </CustomText>
              </View>
              <ChevronRight size={16} color={theme.placeholderTextColor} />
            </AnimatedScalePressable>
          </View>
        </AnimatedListItem>

        {/* Danger Zone */}
        <AnimatedFadeIn delayMs={90}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.textErrorColor}
            style={styles.sectionLabel}>
            DANGER ZONE
          </CustomText>
        </AnimatedFadeIn>

        <AnimatedListItem index={2} staggerMs={50} translateY={12}>
          <View
            style={[
              styles.dangerCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderErrorColor,
              },
            ]}>
            <View style={styles.dangerHeader}>
              <View
                style={[
                  styles.iconTile,
                  {
                    backgroundColor: dangerTileBg,
                    borderColor: theme.borderErrorColor,
                  },
                ]}>
                <AlertTriangle size={16} color={theme.textErrorColor} />
              </View>
              <View style={styles.dangerHeaderText}>
                <CustomText
                  variant="Medium"
                  weight="Semibold"
                  color={theme.primaryTextColor}>
                  Deactivate account
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.textErrorColor}>
                  Permanent & cannot be undone
                </CustomText>
              </View>
            </View>

            <CustomText
              variant="Small"
              color={theme.secondaryTextColor}
              style={styles.dangerDescription}>
              When deactivating an account, all of the data and resources within
              that account will be permanently removed and cannot be recovered.
            </CustomText>

            <CustomButton
              text="Deactivate account"
              variant="outline-danger"
              size="lg"
              onPress={() => setDeactivateOpen(true)}
              style={styles.deactivateBtn}
            />
          </View>
        </AnimatedListItem>
      </ScrollView>

      <ChangeEmailModal
        visible={changeEmailOpen}
        onClose={() => setChangeEmailOpen(false)}
        onSuccessSignOut={handleSignOutRedirect}
      />

      <DeactivateAccountModal
        visible={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onDeactivated={handleSignOutRedirect}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing[4],
    paddingBottom: Spacing[10],
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
    padding: Spacing[3.5],
    borderRadius: BorderRadius.xl,
    borderWidth: BorderWidth.hairline,
  },
  avatarBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountInfo: {
    flex: 1,
    gap: 2,
  },
  sectionLabel: {
    marginTop: Spacing[5],
    marginBottom: Spacing[2],
    marginLeft: Spacing[1],
    letterSpacing: 0.6,
  },
  groupCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.hairline,
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[3],
    gap: Spacing[3],
  },
  rowBorder: {
    borderBottomWidth: BorderWidth.hairline,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
    gap: 1,
  },
  dangerCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: BorderWidth.hairline,
    padding: Spacing[4],
    gap: Spacing[3],
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
  },
  dangerHeaderText: {
    flex: 1,
    gap: 1,
  },
  dangerDescription: {
    lineHeight: 20,
  },
  deactivateBtn: {
    marginTop: Spacing[1],
  },
});
