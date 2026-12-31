import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Calendar, Star } from 'lucide-react-native';
import { SvgAssets } from '../../../assets';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { ShimmerCardList } from '../../../components/ShimmerLoader';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  MODULE_STATUSES,
  toggleFavoriteModule,
} from '../../../store/slices/modulesSlice';
import { StateEnum } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { ModuleItem } from '../../../types/models';
import { formatMonthDay } from '../../../utils/timeManager';
import type { RootStackParamList } from '../../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const ModulesTabContent: React.FC<{ projectId: string }> = ({
  projectId,
}) => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const { modules, favoriteModules, status } = useAppSelector(s => s.modules);
  const isAdminOrMember = canCreateProjectEntity(
    resolveRoleLevel(rawRole, role),
    'module',
  );

  const list = [...favoriteModules, ...modules];

  const renderModule = ({ item, index }: { item: ModuleItem; index: number }) => {
    const total = item.total_issues ?? 0;
    const done = (item.completed_issues ?? 0) + (item.cancelled_issues ?? 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const statusMeta = MODULE_STATUSES.find(s => s.value === item.status);

    return (
      <AnimatedListItem
        index={index}
        staggerMs={35}
        maxStaggerIndex={8}
        translateY={10}>
        <AnimatedScalePressable
          scaleTo={0.98}
          onPress={() =>
            navigation.navigate('ModuleDetail', {
              projectId,
              moduleId: item.id,
              moduleName: item.name,
            })
          }
          style={[
            styles.card,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View style={styles.rowBetween}>
            <View style={styles.rowStart}>
              <View style={styles.iconBox}>
                <SvgAssets.module
                  width={20}
                  height={20}
                  color={statusMeta?.color ?? theme.primaryColour}
                />
              </View>
              <View>
                <CustomText variant="Medium" weight="Semibold">
                  {item.name}
                </CustomText>
                <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                  {statusMeta?.name ?? item.status ?? 'Backlog'}
                </CustomText>
              </View>
            </View>

            <AnimatedScalePressable
              scaleTo={0.85}
              onPress={() =>
                slug &&
                dispatch(
                  toggleFavoriteModule({
                    slug,
                    projectId,
                    moduleId: item.id,
                    isFavorite: Boolean(item.is_favorite),
                  }),
                )
              }>
              <Star
                size={19}
                color={item.is_favorite ? '#F59E0B' : theme.placeholderTextColor}
                fill={item.is_favorite ? '#F59E0B' : 'transparent'}
              />
            </AnimatedScalePressable>
          </View>

          <View
            style={[
              styles.progressTrack,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>

          <View style={styles.rowBetween}>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              {`${pct}% complete · ${done}/${total} issues`}
            </CustomText>
            {item.start_date || item.target_date ? (
              <View style={styles.rowStart}>
                <Calendar size={13} color={theme.placeholderTextColor} />
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}
                  style={styles.ml6}>
                  {`${formatMonthDay(item.start_date)} → ${formatMonthDay(item.target_date)}`}
                </CustomText>
              </View>
            ) : null}
          </View>
        </AnimatedScalePressable>
      </AnimatedListItem>
    );
  };

  if (status === StateEnum.loading && list.length === 0) {
    return <ShimmerCardList count={4} />;
  }

  if (list.length === 0) {
    return (
      <EmptyState
        illustration={<SvgAssets.emptyModules width={130} height={130} />}
        title="Modules"
        description="Modules are smaller, focused projects that help you group and organize issues within a specific time frame."
        actionLabel={isAdminOrMember ? 'Add Module' : undefined}
        onActionPress={
          isAdminOrMember
            ? () => navigation.navigate('CreateModule', { projectId })
            : undefined
        }
        noPermissionLabel={
          !isAdminOrMember ? 'No permission to create module' : undefined
        }
      />
    );
  }

  return (
    <FlatList
      data={list}
      keyExtractor={item => item.id}
      renderItem={renderModule}
      contentContainerStyle={styles.listContent}
    />
  );
};

const styles = StyleSheet.create({
  listContent: { padding: 16, gap: 12 },
  card: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: 'rgba(240, 253, 244, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    marginVertical: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    backgroundColor: '#16A34A',
  },
  ml6: { marginLeft: 6 },
});
