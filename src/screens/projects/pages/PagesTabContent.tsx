import React, { useCallback } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { FileText, Lock, Plus, Star, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  deletePage,
  fetchPages,
  setPageFilter,
  toggleFavoritePage,
} from '../../../store/slices/pagesSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { PageFilters, StateEnum, ToastType } from '../../../types/enums';
import {
  canCreateProjectEntity,
  canManageProjectPage,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { PageItem } from '../../../types/models';
import { timeAgo } from '../../../utils/timeManager';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { ShimmerCardList } from '../../../components/ShimmerLoader';

interface PagesTabContentProps {
  projectId: string;
}

const FILTER_TABS: { key: PageFilters; label: string }[] = [
  { key: PageFilters.all, label: 'All' },
  { key: PageFilters.recent, label: 'Recent' },
  { key: PageFilters.favourites, label: 'Favourites' },
  { key: PageFilters.createdByMe, label: 'Created by me' },
  { key: PageFilters.createdByOthers, label: 'Others' },
];

export const PagesTabContent: React.FC<PagesTabContentProps> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const { selectedFilter, pagesByFilter, pagesStatus } = useAppSelector(s => s.pages);
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canEdit = canCreateProjectEntity(effectiveProjectRole, 'page');

  const pages = pagesByFilter[selectedFilter] || [];

  const handleRefresh = useCallback(() => {
    if (!slug) return;
    dispatch(fetchPages({ slug, projectId, filter: selectedFilter }));
  }, [dispatch, slug, projectId, selectedFilter]);

  const handleSelectFilter = (filter: PageFilters) => {
    dispatch(setPageFilter(filter));
    if (slug) {
      dispatch(fetchPages({ slug, projectId, filter }));
    }
  };

  const handleDelete = (page: PageItem) => {
    if (
      !canManageProjectPage(page.owned_by, currentUserId, effectiveProjectRole)
    ) {
      return;
    }
    Alert.alert('Delete Page', `Delete "${page.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(deletePage({ slug, projectId, pageId: page.id }));
          if (deletePage.fulfilled.match(res)) {
            dispatch(showToast({ message: 'Page deleted', type: ToastType.success }));
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterContent}>
        {FILTER_TABS.map(tab => {
          const active = selectedFilter === tab.key;
          return (
            <AnimatedScalePressable
              key={tab.key}
              scaleTo={0.94}
              onPress={() => handleSelectFilter(tab.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.secondaryBackgroundDefaultColor,
                  borderColor: active ? theme.primaryColour : theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="Small"
                weight={active ? 'Semibold' : 'Regular'}
                color={active ? '#FFFFFF' : theme.secondaryTextColor}>
                {tab.label}
              </CustomText>
            </AnimatedScalePressable>
          );
        })}
      </ScrollView>

      {pagesStatus === StateEnum.loading && pages.length === 0 ? (
        <ShimmerCardList count={4} />
      ) : (
        <FlatList
          data={pages}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={pagesStatus === StateEnum.loading} onRefresh={handleRefresh} />
          }
          ListEmptyComponent={
            <EmptyState
              title="No pages yet"
              description="Document ideas, specs, and project notes in structured pages."
              actionLabel={canEdit ? 'Create Page' : undefined}
              onActionPress={canEdit ? () => navigation.navigate('CreatePage', { projectId }) : undefined}
            />
          }
          renderItem={({ item, index }) => (
            <AnimatedListItem
              index={index}
              staggerMs={35}
              maxStaggerIndex={8}
              translateY={10}>
              <AnimatedScalePressable
                scaleTo={0.98}
                onPress={() =>
                  navigation.navigate('PageDetail', {
                    projectId,
                    pageId: item.id,
                    title: item.name,
                  })
                }
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.cardHeader}>
                  <View style={styles.titleRow}>
                    <FileText size={20} color={item.color || theme.primaryColour} />
                    <CustomText
                      variant="H6"
                      weight="Medium"
                      numberOfLines={1}
                      style={styles.cardTitle}>
                      {item.name || 'Untitled Page'}
                    </CustomText>
                    {item.is_locked ? <Lock size={14} color={theme.placeholderTextColor} /> : null}
                  </View>

                  <View style={styles.actionsRow}>
                    {canEdit ? (
                      <AnimatedScalePressable
                        scaleTo={0.85}
                        onPress={() =>
                          slug &&
                          dispatch(
                            toggleFavoritePage({
                              slug,
                              projectId,
                              pageId: item.id,
                              isFavorite: !item.is_favorite,
                            }),
                          )
                        }
                        style={styles.iconBtn}>
                        <Star
                          size={18}
                          color={item.is_favorite ? '#F59E0B' : theme.placeholderTextColor}
                          fill={item.is_favorite ? '#F59E0B' : 'none'}
                        />
                      </AnimatedScalePressable>
                    ) : null}
                    {canManageProjectPage(
                      item.owned_by,
                      currentUserId,
                      effectiveProjectRole,
                    ) ? (
                      <AnimatedScalePressable
                        scaleTo={0.85}
                        onPress={() => handleDelete(item)}
                        style={styles.iconBtn}>
                        <Trash2 size={17} color={theme.placeholderTextColor} />
                      </AnimatedScalePressable>
                    ) : null}
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                    {item.access === 1 ? 'Private' : 'Public'} • Updated{' '}
                    {timeAgo(item.updated_at || item.created_at)}
                  </CustomText>
                </View>
              </AnimatedScalePressable>
            </AnimatedListItem>
          )}
        />
      )}

      {canEdit ? (
        <AnimatedScalePressable
          scaleTo={0.9}
          onPress={() => navigation.navigate('CreatePage', { projectId })}
          style={[styles.fab, { backgroundColor: theme.primaryColour }]}>
          <Plus size={22} color="#FFFFFF" />
        </AnimatedScalePressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  filterBar: { maxHeight: 52 },
  filterContent: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, alignItems: 'center' },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  padded: { padding: 16 },
  listContent: { padding: 16, paddingBottom: 90, gap: 12 },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  cardTitle: { flex: 1 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { padding: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
});
