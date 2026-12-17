import React, { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRightLeft, Plus, Trash2 } from 'lucide-react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { IssueCard } from '../../../components/IssueCard';
import { ShimmerCardList } from '../../../components/ShimmerLoader';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  fetchCycleDetail,
  mutateCycle,
  transferCycleIssues,
} from '../../../store/slices/cyclesSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ProjectView, StateEnum, ToastType } from '../../../types/enums';
import { defaultDisplayProperties } from '../../../store/slices/issuesSlice';
import type { RootStackParamList } from '../../../navigation/types';

type Route = RouteProp<RootStackParamList, 'CycleDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

export const CycleDetailScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { projectId, cycleId, cycleName } = route.params;

  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const { cycleDetail, cycleIssues, detailStatus, allCycles, favoriteCycles } =
    useAppSelector(s => s.cycles);
  const [transferSheetOpen, setTransferSheetOpen] = useState(false);

  useEffect(() => {
    if (slug && projectId && cycleId) {
      dispatch(fetchCycleDetail({ slug, projectId, cycleId }));
    }
  }, [slug, projectId, cycleId, dispatch]);

  const otherCycles = [...favoriteCycles, ...allCycles].filter(
    c => c.id !== cycleId,
  );

  const handleDelete = () => {
    Alert.alert('Delete Cycle', 'Are you sure you want to delete this cycle?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(
            mutateCycle({ slug, projectId, method: CRUD.delete, cycleId }),
          );
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title={cycleDetail?.name ?? cycleName ?? 'Cycle'}
        onLeftPress={() => navigation.goBack()}
        actions={
          <View style={styles.actions}>
            <TouchableOpacity
              onPress={() => setTransferSheetOpen(true)}
              style={styles.iconBtn}>
              <ArrowRightLeft size={18} color={theme.primaryTextColor} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('CreateIssue', { projectId, cycleId })
              }
              style={styles.iconBtn}>
              <Plus size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDelete} style={styles.iconBtn}>
              <Trash2 size={18} color={theme.textErrorColor} />
            </TouchableOpacity>
          </View>
        }
      />

      {detailStatus === StateEnum.loading ? (
        <ShimmerCardList count={5} />
      ) : cycleIssues.length === 0 ? (
        <EmptyState
          title="No issues in cycle"
          description="Create or add issues to track progress in this cycle."
          actionLabel="Add Issue"
          onActionPress={() =>
            navigation.navigate('CreateIssue', { projectId, cycleId })
          }
        />
      ) : (
        <FlatList
          data={cycleIssues}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <IssueCard
              issue={item}
              displayProperties={defaultDisplayProperties}
              mode={ProjectView.list}
              onPress={() =>
                navigation.navigate('IssueDetail', {
                  projectId,
                  issueId: item.id,
                  title: `${item.project_detail?.identifier ?? ''}-${item.sequence_id}`,
                })
              }
            />
          )}
        />
      )}

      <AppBottomSheet
        visible={transferSheetOpen}
        onClose={() => setTransferSheetOpen(false)}
        title="Transfer Issues to Cycle"
        snapPoints={['50%']}>
        {otherCycles.length === 0 ? (
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            No other cycles available.
          </CustomText>
        ) : (
          otherCycles.map(c => (
            <TouchableOpacity
              key={c.id}
              onPress={async () => {
                if (!slug) return;
                setTransferSheetOpen(false);
                const res = await dispatch(
                  transferCycleIssues({
                    slug,
                    projectId,
                    cycleId,
                    newCycleId: c.id,
                  }),
                );
                if (transferCycleIssues.fulfilled.match(res)) {
                  dispatch(
                    showToast({
                      message: `Issues transferred to ${c.name}`,
                      type: ToastType.success,
                    }),
                  );
                }
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderDisabledColor },
              ]}>
              <CustomText variant="Medium">{c.name}</CustomText>
            </TouchableOpacity>
          ))
        )}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { padding: 6 },
  sheetRow: {
    height: 48,
    justifyContent: 'center',
    borderBottomWidth: 1,
  },
});
