import React, { useEffect } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchWorkspaceActivities } from '../../store/slices/profileSlice';
import { StateEnum } from '../../types/enums';
import { timeAgo } from '../../utils/timeManager';
import { AnimatedListItem } from '../../components/AnimatedListPrimitives';
import { Avatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ShimmerCardList } from '../../components/ShimmerLoader';

type Props = NativeStackScreenProps<RootStackParamList, 'Activity'>;

export const ActivityScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const { workspaceActivities, workspaceActivityState } = useAppSelector(s => s.profile);

  useEffect(() => {
    if (slug) dispatch(fetchWorkspaceActivities(slug));
  }, [dispatch, slug]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Activity" onLeftPress={() => navigation.goBack()} />

      {workspaceActivityState === StateEnum.loading && workspaceActivities.length === 0 ? (
        <ShimmerCardList count={6} />
      ) : (
        <FlatList
          data={workspaceActivities}
          keyExtractor={(item, idx) => item.id || String(idx)}
          refreshControl={
            <RefreshControl
              refreshing={workspaceActivityState === StateEnum.loading}
              onRefresh={() => {
                if (slug) dispatch(fetchWorkspaceActivities(slug));
              }}
            />
          }
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <EmptyState
                title="No activity yet"
                description="Workspace issue updates and team actions appear here."
              />
            </View>
          }
          renderItem={({ item, index }) => {
            const actor =
              item.actor_detail?.display_name ||
              item.actor_detail?.first_name ||
              'Team Member';
            return (
              <AnimatedListItem
                index={index}
                staggerMs={30}
                maxStaggerIndex={11}
                translateY={10}>
                <View style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Avatar
                    name={actor}
                    uri={item.actor_detail?.avatar_url || item.actor_detail?.avatar}
                    size={34}
                  />
                  <View style={styles.body}>
                    <CustomText variant="Small">
                      <CustomText variant="Small" weight="Semibold">
                        {actor}{' '}
                      </CustomText>
                      {item.field ? `updated ${item.field}` : item.verb || 'updated'}{' '}
                      {item.issue_detail?.name ? `on "${item.issue_detail.name}"` : ''}
                    </CustomText>
                    <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                      {timeAgo(item.created_at)}
                    </CustomText>
                  </View>
                </View>
              </AnimatedListItem>
            );
          }}
        />
      )}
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: 3 },
});
