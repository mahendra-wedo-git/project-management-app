import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { getSheetCardSurface } from '../../components/BottomSheetPrimitives';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Archive,
  Bell,
  CheckCheck,
  Clock,
  Filter,
  MoreVertical,
  RefreshCw,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  archiveNotification,
  fetchAllNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  snoozeNotification,
} from '../../store/slices/notificationsSlice';
import { showToast } from '../../store/slices/uiSlice';
import { StateEnum, ToastType } from '../../types/enums';
import type { NotificationItem } from '../../types/models';
import { timeAgo } from '../../utils/timeManager';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { Avatar } from '../../components/Avatar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import { SwipeableTabs } from '../../components/SwipeableTabs';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const MAIN_TABS: Array<{ key: 'assigned' | 'created' | 'watching'; label: string }> = [
  { key: 'assigned', label: 'My Issues' },
  { key: 'created', label: 'Created' },
  { key: 'watching', label: 'Watching' },
];

export const InboxScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const { assigned, created, watching, counts, statusByTab } = useAppSelector(
    s => s.notifications,
  );

  const [tab, setTab] = useState<'assigned' | 'created' | 'watching'>('assigned');
  const [filterModal, setFilterModal] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);

  const loadAll = useCallback(() => {
    if (slug) dispatch(fetchAllNotifications(slug));
  }, [dispatch, slug]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOpenNotif = (item: NotificationItem) => {
    if (slug && !item.read_at) {
      dispatch(markNotificationRead({ slug, notificationId: item.id, read: true }));
    }
    const projectId = item.project;
    const issueId = item.data?.issue?.id || item.entity_identifier;
    if (projectId && issueId) {
      navigation.navigate('IssueDetail', {
        projectId,
        issueId,
        title: item.data?.issue?.name,
      });
    }
  };

  const handleMarkAllRead = async () => {
    if (!slug) return;
    await dispatch(markAllNotificationsRead({ slug, type: tab }));
    dispatch(showToast({ message: 'All notifications marked as read', type: ToastType.success }));
  };

  const handleSnooze = async (item: NotificationItem, hours: number) => {
    if (!slug) return;
    const dt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    setSelectedNotif(null);
    await dispatch(snoozeNotification({ slug, notificationId: item.id, snoozedTill: dt }));
    dispatch(showToast({ message: `Snoozed for ${hours}h`, type: ToastType.default }));
  };

  const tabItems = MAIN_TABS.map(t => {
    const badgeCount =
      t.key === 'assigned'
        ? counts.my_issues
        : t.key === 'created'
        ? counts.created_issues
        : counts.watching_issues;
    return {
      key: t.key,
      label: badgeCount > 0 ? `${t.label} (${badgeCount})` : t.label,
    };
  });

  const renderTabList = (
    tabKey: 'assigned' | 'created' | 'watching',
    listData: NotificationItem[],
  ) => {
    const loadingTab = statusByTab[tabKey] === StateEnum.loading;
    if (loadingTab && listData.length === 0) {
      return <ShimmerCardList count={5} />;
    }
    return (
      <FlatList
        nestedScrollEnabled
        data={listData}
        keyExtractor={item => item.id}
        refreshControl={<RefreshControl refreshing={loadingTab} onRefresh={loadAll} />}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyState
              title="All caught up"
              description="Notifications for issues assigned, created, or watched by you appear here."
            />
          </View>
        }
        renderItem={({ item, index }) => {
          const actor =
            item.triggered_by_details?.display_name ||
            item.triggered_by_details?.first_name ||
            'Someone';
          const unread = !item.read_at;
          return (
            <AnimatedListItem
              index={index}
              staggerMs={30}
              maxStaggerIndex={10}
              translateY={10}>
              <AnimatedScalePressable
                scaleTo={0.985}
                onPress={() => handleOpenNotif(item)}
                style={[
                  styles.notifCard,
                  {
                    backgroundColor: unread
                      ? theme.primaryBackgroundSelectedColour
                      : theme.primaryBackgroundDefaultColor,
                    borderBottomColor: theme.borderSubtle01Color,
                  },
                ]}>
                <Avatar
                  name={actor}
                  uri={item.triggered_by_details?.avatar_url || item.triggered_by_details?.avatar}
                  size={38}
                />
                <View style={styles.notifBody}>
                  <CustomText variant="Small" numberOfLines={2}>
                    <CustomText variant="Small" weight="Semibold">
                      {actor}{' '}
                    </CustomText>
                    {item.data?.issue_activity?.verb || 'updated'}{' '}
                    {item.data?.issue?.name ? `"${item.data.issue.name}"` : 'an issue'}
                  </CustomText>
                  <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                    {timeAgo(item.created_at)}
                  </CustomText>
                </View>
                <AnimatedScalePressable
                  scaleTo={0.86}
                  onPress={() => setSelectedNotif(item)}
                  style={styles.moreBtn}>
                  <MoreVertical size={18} color={theme.placeholderTextColor} />
                </AnimatedScalePressable>
              </AnimatedScalePressable>
            </AnimatedListItem>
          );
        }}
      />
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <View style={[styles.header, { borderBottomColor: theme.borderSubtle01Color }]}>
        <CustomText variant="H4" weight="Bold">
          Notifications
        </CustomText>
        <View style={styles.headerActions}>
          <AnimatedScalePressable
            scaleTo={0.88}
            onPress={loadAll}
            style={[styles.circleBtn, { backgroundColor: theme.primaryBackgroundSelectedColour }]}>
            <RefreshCw size={18} color={theme.secondaryTextColor} />
          </AnimatedScalePressable>
          <AnimatedScalePressable
            scaleTo={0.88}
            onPress={() => setFilterModal(true)}
            style={[styles.circleBtn, { backgroundColor: theme.primaryBackgroundSelectedColour }]}>
            <Filter size={18} color={theme.secondaryTextColor} />
          </AnimatedScalePressable>
          <AnimatedScalePressable
            scaleTo={0.88}
            onPress={handleMarkAllRead}
            style={[styles.circleBtn, { backgroundColor: theme.primaryBackgroundSelectedColour }]}>
            <CheckCheck size={18} color={theme.primaryColour} />
          </AnimatedScalePressable>
        </View>
      </View>

      <SwipeableTabs
        tabs={tabItems}
        activeIndex={Math.max(
          0,
          MAIN_TABS.findIndex(t => t.key === tab),
        )}
        onChangeIndex={idx => setTab(MAIN_TABS[idx].key)}>
        {renderTabList('assigned', assigned)}
        {renderTabList('created', created)}
        {renderTabList('watching', watching)}
      </SwipeableTabs>

      {/* Filter Extra Views Sheet */}
      <AppBottomSheet
        visible={filterModal}
        onClose={() => setFilterModal(false)}
        title="Notification Views"
        snapPoints={['44%']}
        scrollable={false}>
        <View
          style={[
            styles.sheetCardGroup,
            getSheetCardSurface({ isDark: theme.isDark }),
          ]}>
          {(
            [
              { key: 'unread', label: 'Unread Notifications' },
              { key: 'archived', label: 'Archived Notifications' },
              { key: 'snoozed', label: 'Snoozed Notifications' },
            ] as const
          ).map((opt, idx, arr) => (
            <AnimatedScalePressable
              key={opt.key}
              scaleTo={0.98}
              onPress={() => {
                setFilterModal(false);
                navigation.navigate('NotificationExtra', { tab: opt.key });
              }}
              style={[
                styles.sheetRow,
                idx < arr.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <Bell size={17} color={theme.primaryTextColor} />
              <CustomText variant="Medium" weight="Medium">
                {opt.label}
              </CustomText>
            </AnimatedScalePressable>
          ))}
        </View>
      </AppBottomSheet>

      {/* Notification Item Actions Sheet */}
      <AppBottomSheet
        visible={selectedNotif !== null}
        onClose={() => setSelectedNotif(null)}
        title="Notification actions"
        snapPoints={['44%']}
        scrollable={false}>
        {selectedNotif ? (
          <View
            style={[
              styles.sheetCardGroup,
              getSheetCardSurface({ isDark: theme.isDark }),
            ]}>
            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => {
                const item = selectedNotif;
                setSelectedNotif(null);
                if (slug) {
                  dispatch(
                    markNotificationRead({
                      slug,
                      notificationId: item.id,
                      read: !item.read_at,
                    }),
                  );
                }
              }}
              style={[
                styles.sheetRow,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <CheckCheck size={17} color={theme.primaryTextColor} />
              <CustomText variant="Medium" weight="Medium">
                {selectedNotif.read_at ? 'Mark as Unread' : 'Mark as Read'}
              </CustomText>
            </AnimatedScalePressable>
            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => {
                const item = selectedNotif;
                setSelectedNotif(null);
                if (slug) {
                  dispatch(
                    archiveNotification({
                      slug,
                      notificationId: item.id,
                      archive: !item.archived_at,
                    }),
                  );
                }
              }}
              style={[
                styles.sheetRow,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <Archive size={17} color={theme.primaryTextColor} />
              <CustomText variant="Medium" weight="Medium">
                {selectedNotif.archived_at ? 'Unarchive' : 'Archive'}
              </CustomText>
            </AnimatedScalePressable>
            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => handleSnooze(selectedNotif, 4)}
              style={styles.sheetRow}>
              <Clock size={17} color={theme.primaryTextColor} />
              <CustomText variant="Medium" weight="Medium">
                Snooze for 4 hours
              </CustomText>
            </AnimatedScalePressable>
          </View>
        ) : null}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerActions: { flexDirection: 'row', gap: 8 },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  listContent: { flexGrow: 1, paddingBottom: 112 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  notifBody: { flex: 1, gap: 3 },
  moreBtn: { padding: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 6 },
  sheetCardGroup: {
    borderRadius: 16,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
  },
});
