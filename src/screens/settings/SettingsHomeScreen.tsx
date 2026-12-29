import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  ChartColumn,
  ChevronDown,
  ChevronRight,
  Download,
  Inbox,
  LogOut,
  Pencil,
  Settings,
  Shapes,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { ImageAssets } from '../../assets';
import { resolveAssetUrl } from '../../api/endpoints';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchUserRole } from '../../store/slices/workspaceSlice';
import { Role } from '../../types/enums';
import {
  buildCachedImageSource,
  useCoalescedImageUri,
} from '../../utils/imagePrefetch';
import { WORKSPACE_ROLE_LEVELS } from '../../utils/issueNormalizer';
import {
  AnimatedFadeIn,
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { MemberAvatar } from '../../components/Avatar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { BorderRadius, BorderWidth, Spacing } from '../../theme/tokens';
import { WorkspaceSwitcherSheet } from '../../sheets/WorkspaceSwitcherSheet';

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface MenuRowConfig {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onPress: () => void;
}

export const SettingsHomeScreen: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();

  const profile = useAppSelector(s => s.profile.userProfile);
  const workspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const role = useAppSelector(s => s.workspace.role);
  const rawRole = useAppSelector(s => s.workspace.rawRole);
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [logoutSheetVisible, setLogoutSheetVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const hasFocusedOnceRef = useRef(false);
  const leftToStackRef = useRef(false);

  useEffect(() => {
    const parent = navigation.getParent();
    if (!parent) {
      return;
    }
    const unsubscribe = parent.addListener('blur', () => {
      leftToStackRef.current = true;
    });
    return unsubscribe;
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      if (leftToStackRef.current) {
        leftToStackRef.current = false;
        return;
      }
      setReplayKey(prev => prev + 1);
    }, []),
  );

  useEffect(() => {
    if (workspace?.slug && role === Role.none && rawRole === 0) {
      dispatch(fetchUserRole(workspace.slug));
    }
  }, [dispatch, workspace?.slug, role, rawRole]);

  const isAdminOrMember = role === Role.admin || role === Role.member;
  const canViewMembers =
    rawRole >= WORKSPACE_ROLE_LEVELS.EMPLOYEE || isAdminOrMember;
  const canViewExports =
    rawRole === WORKSPACE_ROLE_LEVELS.ADMIN ||
    rawRole === WORKSPACE_ROLE_LEVELS.MANAGER ||
    (rawRole === 0 && role === Role.admin);
  const avatarUri = resolveAssetUrl(profile.avatar_url || profile.avatar);
  const coverUri = resolveAssetUrl(
    profile.cover_image_url || profile.cover_image,
  );
  const readyAvatarUri = useCoalescedImageUri(avatarUri);
  const readyCoverUri = useCoalescedImageUri(coverUri);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUri]);

  useEffect(() => {
    setCoverFailed(false);
  }, [coverUri]);
  const displayName =
    [profile.first_name, profile.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() ||
    profile.display_name?.trim() ||
    profile.email ||
    'User';
  const initials = displayName.charAt(0).toUpperCase();

  const handleConfirmLogout = async () => {
    if (loggingOut) {
      return;
    }
    setLoggingOut(true);
    try {
      setLogoutSheetVisible(false);
      await clearAllAppState(dispatch);
      navigation.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
    } finally {
      setLoggingOut(false);
    }
  };

  const profileItems: MenuRowConfig[] = [
    {
      title: 'Activity',
      subtitle: 'Recent updates & history',
      icon: <ChartColumn size={17} color={theme.secondaryTextColor} />,
      onPress: () => navigation.navigate('Activity'),
    },
    {
      title: 'Preferences',
      subtitle: 'Theme, contrast & appearance',
      icon: <SlidersHorizontal size={17} color={theme.secondaryTextColor} />,
      onPress: () => navigation.navigate('ThemePreferences'),
    },
  ];

  const workspaceItems: MenuRowConfig[] = [
    {
      title: 'General',
      subtitle: 'Workspace details & configuration',
      icon: <Shapes size={17} color={theme.secondaryTextColor} />,
      onPress: () => navigation.navigate('WorkspaceGeneral'),
    },
    ...(canViewMembers
      ? [
        {
          title: 'Members',
          subtitle: 'Manage roles & team access',
          icon: <Users size={17} color={theme.secondaryTextColor} />,
          onPress: () => navigation.navigate('WorkspaceMembers'),
        },
      ]
      : []),
    ...(canViewExports
      ? [
        {
          title: 'Exports',
          subtitle: 'Export tickets & download history',
          icon: <Download size={17} color={theme.secondaryTextColor} />,
          onPress: () => navigation.navigate('Exports'),
        },
      ]
      : []),
    {
      title: 'Workspace Invites',
      subtitle: 'Pending team invitations',
      icon: <Inbox size={17} color={theme.secondaryTextColor} />,
      onPress: () => navigation.navigate('WorkspaceInvites'),
    },
  ];

  const renderGroupCard = (items: MenuRowConfig[]) => (
    <View
      style={[
        styles.groupCard,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <AnimatedScalePressable
            key={item.title}
            scaleTo={0.98}
            onPress={item.onPress}
            style={[
              styles.menuRow,
              !isLast && {
                borderBottomWidth: BorderWidth.hairline,
                borderBottomColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.iconTile,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle00Color,
                },
              ]}>
              {item.icon}
            </View>
            <View style={styles.menuTextCol}>
              <CustomText
                variant="Medium"
                weight="Medium"
                color={theme.primaryTextColor}
                numberOfLines={1}>
                {item.title}
              </CustomText>
              <CustomText
                variant="XSmall"
                color={theme.placeholderTextColor}
                numberOfLines={1}>
                {item.subtitle}
              </CustomText>
            </View>
            <ChevronRight size={16} color={theme.placeholderTextColor} />
          </AnimatedScalePressable>
        );
      })}
    </View>
  );

  const dangerTileBg = theme.isDark
    ? 'rgba(244, 170, 170, 0.14)'
    : theme.errorBackgroundColor;

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      {/* Workspace Switcher Top Header (synced with Home tab) */}
      <View
        style={[
          styles.header,
          { borderBottomColor: theme.borderSubtle01Color },
        ]}>
        <AnimatedScalePressable
          scaleTo={0.96}
          onPress={() => setSwitcherVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Switch workspace"
          style={styles.wsBtn}>
          <MemberAvatar
            avatar={workspace?.logo}
            name={workspace?.name}
            size={34}
            index={0}
            style={styles.wsLogo}
          />
          <CustomText
            variant="H5"
            weight="Semibold"
            numberOfLines={1}
            style={styles.wsName}>
            {workspace?.name || 'Workspace'}
          </CustomText>
          <ChevronDown
            size={16}
            color={theme.tertiaryTextColor}
            style={styles.wsChevron}
          />
        </AnimatedScalePressable>
      </View>

      <ScrollView
        style={[
          styles.scroll,
          { backgroundColor: theme.secondaryBackgroundDefaultColor },
        ]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {/* Profile Hero Card */}
        <AnimatedListItem index={0} staggerMs={55} translateY={14} replayKey={replayKey}>
          <View
            style={[
              styles.profileCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() => navigation.navigate('ProfileDetail')}
              style={[
                styles.profileHero,
                { backgroundColor: theme.tertiaryBackgroundDefaultColor },
              ]}>
              <Image
                source={ImageAssets.cover}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              {readyCoverUri && !coverFailed ? (
                <Image
                  source={buildCachedImageSource(readyCoverUri)}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  fadeDuration={120}
                  onError={() => setCoverFailed(true)}
                />
              ) : null}

              {/* Dark gradient scrim so white avatar ring, name & email stay legible on any cover */}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient
                      id="settingsProfileScrim"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1">
                      <Stop offset="0" stopColor="#000000" stopOpacity="0.2" />
                      <Stop offset="0.5" stopColor="#000000" stopOpacity="0.38" />
                      <Stop offset="1" stopColor="#000000" stopOpacity="0.72" />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                    fill="url(#settingsProfileScrim)"
                  />
                </Svg>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                hitSlop={10}
                onPress={() => navigation.navigate('ProfileDetail')}
                style={styles.profileEditBtn}>
                <Pencil size={14} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={styles.profileHeroContent}>
                <View style={styles.profileAvatarRing}>
                  <View
                    style={[
                      styles.profileAvatarBox,
                      { backgroundColor: theme.primary500Color },
                    ]}>
                    <CustomText
                      variant="H4"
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
                </View>

                <CustomText
                  variant="H6"
                  weight="Semibold"
                  overrideColor
                  color="#FFFFFF"
                  numberOfLines={1}
                  style={styles.heroDisplayName}>
                  {displayName}
                </CustomText>

                {!!profile.email && (
                  <CustomText
                    variant="Small"
                    overrideColor
                    color="rgba(255, 255, 255, 0.9)"
                    numberOfLines={1}
                    style={styles.heroEmail}>
                    {profile.email}
                  </CustomText>
                )}
              </View>
            </TouchableOpacity>

            <AnimatedScalePressable
              scaleTo={0.985}
              onPress={() => navigation.navigate('ManageAccount')}
              style={[
                styles.manageAccountRow,
                { borderTopColor: theme.borderSubtle01Color },
              ]}>
              <Settings size={16} color={theme.secondaryTextColor} />
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.primaryTextColor}>
                Manage Account
              </CustomText>
            </AnimatedScalePressable>
          </View>
        </AnimatedListItem>

        {/* Profile Settings Section */}
        <AnimatedFadeIn delayMs={45} replayKey={replayKey}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.tertiaryTextColor}
            style={styles.sectionLabel}>
            PROFILE SETTINGS
          </CustomText>
        </AnimatedFadeIn>
        <AnimatedListItem index={1} staggerMs={55} translateY={14} replayKey={replayKey}>
          {renderGroupCard(profileItems)}
        </AnimatedListItem>

        {/* Workspace Settings Section */}
        <AnimatedFadeIn delayMs={100} replayKey={replayKey}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.tertiaryTextColor}
            style={styles.sectionLabel}>
            WORKSPACE SETTINGS
          </CustomText>
        </AnimatedFadeIn>
        <AnimatedListItem index={2} staggerMs={55} translateY={14} replayKey={replayKey}>
          {renderGroupCard(workspaceItems)}
        </AnimatedListItem>

        {/* Account / Logout Card */}
        <AnimatedFadeIn delayMs={155} replayKey={replayKey}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.tertiaryTextColor}
            style={styles.sectionLabel}>
            ACCOUNT
          </CustomText>
        </AnimatedFadeIn>
        <AnimatedListItem index={3} staggerMs={55} translateY={14} replayKey={replayKey}>
          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => setLogoutSheetVisible(true)}
              style={styles.menuRow}>
              <View
                style={[
                  styles.iconTile,
                  {
                    backgroundColor: dangerTileBg,
                    borderColor: theme.borderErrorColor,
                  },
                ]}>
                <LogOut size={16} color={theme.textErrorColor} />
              </View>
              <View style={styles.menuTextCol}>
                <CustomText
                  variant="Medium"
                  weight="Medium"
                  color={theme.textErrorColor}>
                  Logout
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}>
                  Sign out from this device
                </CustomText>
              </View>
            </AnimatedScalePressable>
          </View>
        </AnimatedListItem>
      </ScrollView>

      <WorkspaceSwitcherSheet
        visible={switcherVisible}
        onClose={() => setSwitcherVisible(false)}
        onCreateWorkspace={() => {
          setSwitcherVisible(false);
          navigation.navigate('SetupWorkspace');
        }}
      />

      {/* Logout Confirmation Sheet */}
      <Modal
        visible={logoutSheetVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setLogoutSheetVisible(false)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLogoutSheetVisible(false)}>
          <Pressable
            onPress={() => { }}
            style={[
              styles.logoutModalSheet,
              {
                backgroundColor: theme.layer2BackgroundColor,
                borderTopColor: theme.borderSubtle01Color,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}>
            <View style={styles.sheetHandleWrap}>
              <View
                style={[
                  styles.sheetHandle,
                  { backgroundColor: theme.borderStrong01Color },
                ]}
              />
            </View>
            <View style={styles.logoutSheetBody}>
              <View style={styles.logoutSheetHeader}>
                <CustomText variant="H5" weight="Semibold">
                  Logout
                </CustomText>
                <TouchableOpacity
                  hitSlop={10}
                  onPress={() => setLogoutSheetVisible(false)}>
                  <X size={20} color={theme.primaryTextColor} />
                </TouchableOpacity>
              </View>
              <CustomText
                variant="Medium"
                color={theme.secondaryTextColor}
                style={styles.logoutPrompt}>
                Are you sure you want to logout from your account?
              </CustomText>
              <View style={styles.logoutActions}>
                <CustomButton
                  text="Cancel"
                  variant="neutral-primary"
                  size="lg"
                  onPress={() => setLogoutSheetVisible(false)}
                  style={styles.actionBtn}
                />
                <CustomButton
                  text="Logout"
                  variant="danger"
                  size="lg"
                  loading={loggingOut}
                  onPress={handleConfirmLogout}
                  style={styles.actionBtn}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  wsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  wsLogo: {
    width: 34,
    height: 34,
    borderRadius: 6,
    marginRight: 10,
  },
  wsName: {
    flexShrink: 1,
  },
  wsChevron: {
    marginLeft: 4,
  },
  content: {
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[4],
    paddingBottom: 112,
  },
  profileCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: BorderWidth.hairline,
    overflow: 'hidden',
  },
  profileHero: {
    width: '100%',
    height: 152,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileHeroContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[4],
    gap: 2,
  },
  profileAvatarRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    padding: 2,
    backgroundColor: '#FFFFFF',
    marginBottom: Spacing[1.5],
  },
  profileAvatarBox: {
    flex: 1,
    borderRadius: 29,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroDisplayName: {
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroEmail: {
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  profileEditBtn: {
    position: 'absolute',
    top: Spacing[2.5],
    right: Spacing[2.5],
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderWidth: BorderWidth.hairline,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  manageAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2.5],
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[3],
    borderTopWidth: BorderWidth.hairline,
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
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[3],
    gap: Spacing[3],
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    gap: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  logoutModalSheet: {
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderTopWidth: BorderWidth.hairline,
    paddingHorizontal: Spacing[4],
    paddingTop: 10,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  sheetHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
  },
  logoutSheetBody: {
    gap: Spacing[3.5],
  },
  logoutSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoutPrompt: {
    marginBottom: Spacing[1],
  },
  logoutActions: {
    flexDirection: 'row',
    gap: Spacing[3],
  },
  actionBtn: {
    flex: 1,
  },
});
