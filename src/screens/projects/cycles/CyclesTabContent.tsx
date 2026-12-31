import React, { useState } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Calendar, Star } from 'lucide-react-native';
import { SvgAssets } from '../../../assets';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { MemberAvatarStack } from '../../../components/Avatar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { ShimmerCardList } from '../../../components/ShimmerLoader';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { toggleFavoriteCycle } from '../../../store/slices/cyclesSlice';
import { StateEnum } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { CycleItem } from '../../../types/models';
import { formatMonthDay } from '../../../utils/timeManager';
import type { RootStackParamList } from '../../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const SUB_TABS = [
  { key: 'all', label: 'All' },
  { key: 'current', label: 'Active' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'draft', label: 'Draft' },
] as const;

export const CyclesTabContent: React.FC<{ projectId: string }> = ({
  projectId,
}) => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const cycles = useAppSelector(s => s.cycles);
  const [subTab, setSubTab] = useState<string>('all');

  const isAdminOrMember = canCreateProjectEntity(
    resolveRoleLevel(rawRole, role),
    'cycle',
  );

  const data: CycleItem[] =
    subTab === 'all'
      ? [...cycles.favoriteCycles, ...cycles.allCycles]
      : subTab === 'current'
      ? cycles.activeCycles
      : subTab === 'upcoming'
      ? cycles.upcomingCycles
      : subTab === 'completed'
      ? cycles.completedCycles
      : cycles.draftCycles;

  const renderCycleCard = ({ item, index }: { item: CycleItem; index: number }) => {
    const total = item.total_issues ?? 0;
    const done = (item.completed_issues ?? 0) + (item.cancelled_issues ?? 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    return (
      <AnimatedListItem
        index={index}
        staggerMs={35}
        maxStaggerIndex={8}
        translateY={10}>
        <AnimatedScalePressable
          scaleTo={0.98}
          onPress={() =>
            navigation.navigate('CycleDetail', {
              projectId,
              cycleId: item.id,
              cycleName: item.name,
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
                <SvgAssets.cyclesIcon width={20} height={20} color="#16A34A" />
              </View>
              <View>
                <CustomText variant="Medium" weight="Semibold">
                  {item.name}
                </CustomText>
                <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                  {`${done}/${total} issues · ${pct}%`}
                </CustomText>
              </View>
            </View>

            <AnimatedScalePressable
              scaleTo={0.85}
              onPress={() =>
                slug &&
                dispatch(
                  toggleFavoriteCycle({
                    slug,
                    projectId,
                    cycleId: item.id,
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
            <View style={styles.rowStart}>
              <Calendar size={13} color={theme.placeholderTextColor} />
              <CustomText
                variant="XSmall"
                color={theme.placeholderTextColor}
                style={styles.ml6}>
                {item.start_date && item.end_date
                  ? `${formatMonthDay(item.start_date)} → ${formatMonthDay(item.end_date)}`
                  : 'No dates set'}
              </CustomText>
            </View>
            <MemberAvatarStack members={item.assignees ?? []} size={22} />
          </View>
        </AnimatedScalePressable>
      </AnimatedListItem>
    );
  };

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.subTabsRow,
          { borderBottomColor: theme.borderSubtle01Color },
        ]}>
        {SUB_TABS.map(t => {
          const active = subTab === t.key;
          return (
            <AnimatedScalePressable
              key={t.key}
              scaleTo={0.94}
              onPress={() => setSubTab(t.key)}
              style={[
                styles.subTab,
                active && {
                  backgroundColor: theme.secondaryBackgroundActiveColor,
                  borderColor: theme.primaryColour,
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={
                  active ? theme.primaryColour : theme.placeholderTextColor
                }>
                {t.label}
              </CustomText>
            </AnimatedScalePressable>
          );
        })}
      </View>

      {cycles.status === StateEnum.loading && data.length === 0 ? (
        <ShimmerCardList count={4} />
      ) : data.length === 0 ? (
        <EmptyState
          illustration={<SvgAssets.emptyCycles width={130} height={130} />}
          title="Cycles"
          description="Sprint more effectively with Cycles by confining your project to a fixed amount of time."
          actionLabel={isAdminOrMember ? 'Add Cycle' : undefined}
          onActionPress={
            isAdminOrMember
              ? () => navigation.navigate('CreateCycle', { projectId })
              : undefined
          }
          noPermissionLabel={
            !isAdminOrMember ? 'No permission to create cycle' : undefined
          }
        />
      ) : (
        <FlatList
          data={data}
          keyExtractor={item => item.id}
          renderItem={renderCycleCard}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  subTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
  },
  subTab: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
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
