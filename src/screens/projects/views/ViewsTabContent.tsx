import React, { useCallback } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Layers, Plus, Star, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { showToast } from '../../../store/slices/uiSlice';
import {
  deleteView,
  fetchViews,
  toggleFavoriteView,
} from '../../../store/slices/viewsSlice';
import { StateEnum, ToastType } from '../../../types/enums';
import {
  canCreateProjectEntity,
  canDeleteView,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { ViewItem } from '../../../types/models';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { ShimmerCardList } from '../../../components/ShimmerLoader';

interface ViewsTabContentProps {
  projectId: string;
}

function countViewFilters(view: ViewItem): number {
  const q = view.query_data || {};
  let count = 0;
  Object.values(q).forEach(val => {
    if (Array.isArray(val) && val.length > 0) count += 1;
  });
  return count;
}

export const ViewsTabContent: React.FC<ViewsTabContentProps> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const { views, status } = useAppSelector(s => s.views);
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canEdit = canCreateProjectEntity(effectiveProjectRole, 'view');

  const favorites = views.filter(v => v.is_favorite);
  const others = views.filter(v => !v.is_favorite);

  const handleRefresh = useCallback(() => {
    if (slug) dispatch(fetchViews({ slug, projectId }));
  }, [dispatch, slug, projectId]);

  const handleDelete = (view: ViewItem) => {
    if (!canDeleteView(view.owned_by, currentUserId, effectiveProjectRole)) {
      return;
    }
    Alert.alert('Delete View', `Delete "${view.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(deleteView({ slug, projectId, viewId: view.id }));
          if (deleteView.fulfilled.match(res)) {
            dispatch(showToast({ message: 'View deleted', type: ToastType.success }));
          }
        },
      },
    ]);
  };

  const renderCard = (view: ViewItem, index: number) => {
    const filterCount = countViewFilters(view);
    return (
      <AnimatedListItem
        key={view.id}
        index={index}
        staggerMs={35}
        maxStaggerIndex={8}
        translateY={10}>
        <AnimatedScalePressable
          scaleTo={0.98}
          onPress={() =>
            navigation.navigate('ViewDetail', {
              projectId,
              viewId: view.id,
              title: view.name,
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
              <Layers size={19} color={theme.primaryColour} />
              <CustomText variant="H6" weight="Medium" numberOfLines={1} style={styles.title}>
                {view.name}
              </CustomText>
            </View>
            <View style={styles.actionsRow}>
              {canEdit ? (
                <AnimatedScalePressable
                  scaleTo={0.85}
                  onPress={() =>
                    slug &&
                    dispatch(
                      toggleFavoriteView({
                        slug,
                        projectId,
                        viewId: view.id,
                        isFavorite: !view.is_favorite,
                      }),
                    )
                  }
                  style={styles.iconBtn}>
                  <Star
                    size={18}
                    color={view.is_favorite ? '#F59E0B' : theme.placeholderTextColor}
                    fill={view.is_favorite ? '#F59E0B' : 'none'}
                  />
                </AnimatedScalePressable>
              ) : null}
              {canDeleteView(
                view.owned_by,
                currentUserId,
                effectiveProjectRole,
              ) ? (
                <AnimatedScalePressable
                  scaleTo={0.85}
                  onPress={() => handleDelete(view)}
                  style={styles.iconBtn}>
                  <Trash2 size={17} color={theme.placeholderTextColor} />
                </AnimatedScalePressable>
              ) : null}
            </View>
          </View>

          {view.description ? (
            <CustomText variant="Small" color={theme.secondaryTextColor} numberOfLines={2}>
              {view.description}
            </CustomText>
          ) : null}

          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            {filterCount} {filterCount === 1 ? 'filter' : 'filters'} applied
          </CustomText>
        </AnimatedScalePressable>
      </AnimatedListItem>
    );
  };

  if (status === StateEnum.loading && views.length === 0) {
    return <ShimmerCardList count={4} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={status === StateEnum.loading} onRefresh={handleRefresh} />
        }>
        {views.length === 0 ? (
          <EmptyState
            title="No views yet"
            description="Save custom issue filter combinations as reusable project views."
            actionLabel={canEdit ? 'Create View' : undefined}
            onActionPress={canEdit ? () => navigation.navigate('CreateView', { projectId }) : undefined}
          />
        ) : (
          <>
            {favorites.length > 0 ? (
              <View style={styles.section}>
                <CustomText variant="Small" weight="Semibold" color={theme.placeholderTextColor}>
                  Favourite
                </CustomText>
                {favorites.map((view, idx) => renderCard(view, idx))}
              </View>
            ) : null}
            {others.length > 0 ? (
              <View style={styles.section}>
                {favorites.length > 0 ? (
                  <CustomText variant="Small" weight="Semibold" color={theme.placeholderTextColor}>
                    All Views
                  </CustomText>
                ) : null}
                {others.map((view, idx) => renderCard(view, favorites.length + idx))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {canEdit ? (
        <AnimatedScalePressable
          scaleTo={0.9}
          onPress={() => navigation.navigate('CreateView', { projectId })}
          style={[styles.fab, { backgroundColor: theme.primaryColour }]}>
          <Plus size={22} color="#FFFFFF" />
        </AnimatedScalePressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  padded: { padding: 16 },
  listContent: { padding: 16, paddingBottom: 90, gap: 16 },
  section: { gap: 10 },
  card: { padding: 16, borderRadius: 10, borderWidth: 1, gap: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  title: { flex: 1 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { padding: 4 },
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
  },
});
