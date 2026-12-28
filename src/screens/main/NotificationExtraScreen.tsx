import React, { useEffect } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Archive, Check, Clock } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  archiveNotification,
  fetchNotifications,
  markNotificationRead,
  snoozeNotification,
} from '../../store/slices/notificationsSlice';
import { StateEnum } from '../../types/enums';
import type { NotificationItem } from '../../types/models';
import { timeAgo } from '../../utils/timeManager';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { Avatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationExtra'>;

export const NotificationExtraScreen: React.FC<Props> = ({ navigation, route }) => {
  const { tab } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const items = useAppSelector(s => s.notifications[tab]);
  const isLoading = useAppSelector(s => s.notifications.statusByTab[tab] === StateEnum.loading);

  useEffect(() => {
    if (slug) dispatch(fetchNotifications({ slug, tab }));
  }, [dispatch, slug, tab]);

  const title =
    tab === 'unread' ? 'Unread' : tab === 'archived' ? 'Archived' : 'Snoozed';

  const handleOpen = (item: NotificationItem) => {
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title={`${title} Notifications`} onLeftPress={() => navigation.goBack()} />

      <FlatList
        data={items}
        keyExtractor={i => i.id}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => {
              if (slug) dispatch(fetchNotifications({ slug, tab }));
            }}
          />
        }
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyState
              title={`No ${title.toLowerCase()} notifications`}
              description="Matching notifications will appear here."
            />
          </View>
        }
        renderItem={({ item, index }) => {
          const actor =
            item.triggered_by_details?.display_name ||
            item.triggered_by_details?.first_name ||
            'Someone';
          return (
            <AnimatedListItem
              index={index}
              staggerMs={30}
              maxStaggerIndex={10}
              translateY={10}>
              <AnimatedScalePressable
                scaleTo={0.985}
                onPress={() => handleOpen(item)}
                style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
                <Avatar
                  name={actor}
                  uri={item.triggered_by_details?.avatar_url || item.triggered_by_details?.avatar}
                  size={36}
                />
                <View style={styles.body}>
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
                {tab === 'unread' ? (
                  <AnimatedScalePressable
                    scaleTo={0.86}
                    onPress={() =>
                      slug && dispatch(markNotificationRead({ slug, notificationId: item.id }))
                    }
                    style={styles.actionBtn}>
                    <Check size={17} color={theme.primaryColour} />
                  </AnimatedScalePressable>
                ) : null}
                {tab === 'archived' ? (
                  <AnimatedScalePressable
                    scaleTo={0.86}
                    onPress={() =>
                      slug &&
                      dispatch(
                        archiveNotification({ slug, notificationId: item.id, archive: false }),
                      )
                    }
                    style={styles.actionBtn}>
                    <Archive size={17} color={theme.primaryColour} />
                  </AnimatedScalePressable>
                ) : null}
                {tab === 'snoozed' ? (
                  <AnimatedScalePressable
                    scaleTo={0.86}
                    onPress={() =>
                      slug &&
                      dispatch(
                        snoozeNotification({ slug, notificationId: item.id, snoozedTill: null }),
                      )
                    }
                    style={styles.actionBtn}>
                    <Clock size={17} color={theme.primaryColour} />
                  </AnimatedScalePressable>
                ) : null}
              </AnimatedScalePressable>
            </AnimatedListItem>
          );
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { flexGrow: 1 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: 3 },
  actionBtn: { padding: 6 },
});
