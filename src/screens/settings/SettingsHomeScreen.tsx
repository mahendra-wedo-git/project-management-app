import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  ArrowUpDown,
  ChartColumn,
  ChevronDown,
  ChevronRight,
  GitFork,
  Inbox,
  LogOut,
  Shapes,
  SlidersHorizontal,
  User,
  Users,
  X,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { resolveAssetUrl } from '../../api/endpoints';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { signOutUser } from '../../store/slices/authSlice';
import { Role } from '../../types/enums';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { WorkspaceSwitcherSheet } from '../../sheets/WorkspaceSwitcherSheet';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const SettingsHomeScreen: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();

  const profile = useAppSelector(s => s.profile.userProfile);
  const workspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const role = useAppSelector(s => s.workspace.role);
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [logoutSheetVisible, setLogoutSheetVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isAdminOrMember = role === Role.admin || role === Role.member;
  const avatarUri = resolveAssetUrl(profile.avatar_url || profile.avatar);
  const wsLogoUri = resolveAssetUrl(workspace?.logo);
  const displayName =
    profile.first_name?.trim() ||
    profile.display_name?.trim() ||
    profile.email ||
    'User';

  const handleConfirmLogout = async () => {
    if (loggingOut) {
      return;
    }
    setLoggingOut(true);
    try {
      setLogoutSheetVisible(false);
      await dispatch(signOutUser());
      await clearAllAppState(dispatch);
      navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
    } finally {
      setLoggingOut(false);
    }
  };

  const renderMenuItem = (
    title: string,
    icon: React.ReactNode,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      key={title}
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.menuRow}>
      <View style={styles.menuIcon}>{icon}</View>
      <CustomText variant="Medium" weight="Regular" style={styles.menuTitle}>
        {title}
      </CustomText>
      <ChevronRight size={17} color={theme.placeholderTextColor} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      {/* Workspace Switcher Top Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: theme.borderSubtle01Color },
        ]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setSwitcherVisible(true)}
          style={styles.wsBtn}>
          {wsLogoUri ? (
            <Image source={{ uri: wsLogoUri }} style={styles.wsLogo} />
          ) : (
            <View
              style={[
                styles.wsLogo,
                styles.wsLogoFallback,
                { backgroundColor: theme.primaryColour },
              ]}>
              <CustomText
                variant="H5"
                weight="Semibold"
                overrideColor
                color="#FFFFFF">
                {(workspace?.name || 'W').charAt(0).toUpperCase()}
              </CustomText>
            </View>
          )}
          <CustomText
            variant="H4"
            weight="Semibold"
            numberOfLines={1}
            style={styles.wsName}>
            {workspace?.name || 'Workspace'}
          </CustomText>
          <ChevronDown size={18} color={theme.primaryTextColor} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Profile Card */}
        <View
          style={[
            styles.profileCard,
            { backgroundColor: theme.secondaryBackgroundDefaultColor },
          ]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation.navigate('ProfileDetail')}
            style={[
              styles.profileAvatarBox,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            {avatarUri ? (
              <Image
                source={{ uri: avatarUri }}
                style={styles.profileAvatarImg}
                resizeMode="cover"
              />
            ) : (
              <User size={34} color={theme.placeholderTextColor} />
            )}
          </TouchableOpacity>

          <View style={styles.profileInfo}>
            <CustomText variant="H4" weight="Semibold" numberOfLines={1}>
              {displayName}
            </CustomText>
            {!!profile.email && (
              <CustomText
                variant="Medium"
                color={theme.placeholderTextColor}
                numberOfLines={1}
                style={styles.profileEmail}>
                {profile.email}
              </CustomText>
            )}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('UserProfile', { userId: profile.id })
              }
              style={styles.viewProfileBtn}>
              <CustomText
                variant="Medium"
                weight="Medium"
                color={theme.primaryColour}>
                View Profile
              </CustomText>
            </TouchableOpacity>
          </View>
        </View>

        {/* Profile Settings */}
        <CustomText
          variant="Small"
          color={theme.tertiaryTextColor}
          style={styles.sectionHeader}>
          Profile Settings
        </CustomText>
        <View style={styles.sectionList}>
          {renderMenuItem(
            'General',
            <User size={19} color={theme.primaryTextColor} />,
            () => navigation.navigate('ProfileDetail'),
          )}
          {renderMenuItem(
            'Activity',
            <ChartColumn size={19} color={theme.primaryTextColor} />,
            () => navigation.navigate('Activity'),
          )}
          {renderMenuItem(
            'Preferences',
            <SlidersHorizontal size={19} color={theme.primaryTextColor} />,
            () => navigation.navigate('ThemePreferences'),
          )}
        </View>

        <View
          style={[
            styles.thickDivider,
            { backgroundColor: theme.borderDisabledColor },
          ]}
        />

        {/* Workspace Settings */}
        <CustomText
          variant="Small"
          color={theme.tertiaryTextColor}
          style={styles.sectionHeader}>
          Workspace Settings
        </CustomText>
        <View style={styles.sectionList}>
          {renderMenuItem(
            'General',
            <Shapes size={19} color={theme.primaryTextColor} />,
            () => navigation.navigate('WorkspaceGeneral'),
          )}
          {isAdminOrMember &&
            renderMenuItem(
              'Members',
              <Users size={19} color={theme.primaryTextColor} />,
              () => navigation.navigate('WorkspaceMembers'),
            )}
          {isAdminOrMember &&
            renderMenuItem(
              'Integrations',
              <GitFork size={19} color={theme.primaryTextColor} />,
              () => navigation.navigate('Integrations'),
            )}
          {isAdminOrMember &&
            renderMenuItem(
              'Import/Export',
              <ArrowUpDown size={19} color={theme.primaryTextColor} />,
              () => navigation.navigate('ImportExport'),
            )}
          {renderMenuItem(
            'Workspace Invites',
            <Inbox size={19} color={theme.primaryTextColor} />,
            () => navigation.navigate('WorkspaceInvites'),
          )}
        </View>

        <View
          style={[
            styles.thickDivider,
            { backgroundColor: theme.borderDisabledColor },
          ]}
        />

        {/* Logout */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setLogoutSheetVisible(true)}
          style={styles.logoutRow}>
          <View style={styles.menuIcon}>
            <LogOut size={19} color={theme.textErrorColor} />
          </View>
          <CustomText
            variant="Medium"
            weight="Medium"
            color={theme.textErrorColor}
            style={styles.menuTitle}>
            Logout
          </CustomText>
        </TouchableOpacity>
      </ScrollView>

      <WorkspaceSwitcherSheet
        visible={switcherVisible}
        onClose={() => setSwitcherVisible(false)}
        onCreateWorkspace={() => {
          setSwitcherVisible(false);
          navigation.navigate('SetupWorkspace');
        }}
      />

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
            onPress={() => {}}
            style={[
              styles.logoutModalSheet,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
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
              <CustomButton
                text="Logout"
                filled={false}
                borderColor={theme.textErrorColor}
                textColor={theme.textErrorColor}
                loading={loggingOut}
                onPress={handleConfirmLogout}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  wsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  wsLogo: {
    width: 35,
    height: 35,
    borderRadius: 6,
    marginRight: 10,
  },
  wsLogoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wsName: {
    marginRight: 6,
    maxWidth: 230,
  },
  content: {
    paddingBottom: 112,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 15,
    marginBottom: 18,
    padding: 15,
    borderRadius: 8,
  },
  profileAvatarBox: {
    width: 90,
    height: 90,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarImg: {
    width: '100%',
    height: '100%',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 16,
  },
  profileEmail: {
    marginTop: 2,
  },
  viewProfileBtn: {
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  sectionHeader: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  sectionList: {
    paddingBottom: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuIcon: {
    width: 24,
    alignItems: 'center',
  },
  menuTitle: {
    flex: 1,
    marginLeft: 12,
  },
  thickDivider: {
    height: 8,
    width: '100%',
    marginTop: 6,
    marginBottom: 14,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  logoutModalSheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  sheetHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
  },
  logoutSheetBody: {
    gap: 16,
  },
  logoutSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoutPrompt: {
    marginBottom: 4,
  },
});
