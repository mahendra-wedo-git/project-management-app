import React from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { mutateLabel } from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  canViewProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { LabelItem } from '../../../types/models';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';

export const ProjectSettingsLabelsPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const labels = useAppSelector(s => s.projects.labels);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'labels');
  const canEdit = canEditProjectSettings(effectiveProjectRole, 'labels');

  const topLevel = labels.filter(l => !l.parent);

  const handleDelete = (lbl: LabelItem) => {
    Alert.alert('Delete Label', `Delete label "${lbl.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(
            mutateLabel({ slug, projectId, method: CRUD.delete, labelId: lbl.id }),
          );
          if (mutateLabel.fulfilled.match(res)) {
            dispatch(showToast({ message: 'Label deleted', type: ToastType.success }));
          }
        },
      },
    ]);
  };

  if (!canView) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          title="Not authorized"
          description="You do not have permission to manage labels for this project."
        />
      </View>
    );
  }

  if (labels.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          title="No labels yet"
          description="Categorize issues across your project with colored labels."
          actionLabel={canEdit ? 'Create Label' : undefined}
          onActionPress={
            canEdit ? () => navigation.navigate('CreateLabel', { projectId }) : undefined
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content}>
        {topLevel.map((lbl, idx) => {
          const children = labels.filter(c => c.parent === lbl.id);
          return (
            <AnimatedListItem
              key={lbl.id}
              index={idx}
              staggerMs={32}
              maxStaggerIndex={9}
              translateY={10}>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.row}>
                  <View style={[styles.dot, { backgroundColor: lbl.color || theme.primaryColour }]} />
                  <CustomText variant="Medium" weight="Medium" style={styles.name}>
                    {lbl.name}
                  </CustomText>
                  {canEdit ? (
                    <View style={styles.actions}>
                      <AnimatedScalePressable
                        scaleTo={0.86}
                        onPress={() =>
                          navigation.navigate('CreateLabel', { projectId, labelId: lbl.id })
                        }
                        style={styles.iconBtn}>
                        <Pencil size={15} color={theme.placeholderTextColor} />
                      </AnimatedScalePressable>
                      <AnimatedScalePressable
                        scaleTo={0.86}
                        onPress={() => handleDelete(lbl)}
                        style={styles.iconBtn}>
                        <Trash2 size={15} color={theme.textErrorColor} />
                      </AnimatedScalePressable>
                    </View>
                  ) : null}
                </View>

                {children.map(child => (
                  <View
                    key={child.id}
                    style={[styles.childRow, { borderTopColor: theme.borderSubtle01Color }]}>
                    <View
                      style={[styles.dot, { backgroundColor: child.color || theme.primaryColour }]}
                    />
                    <CustomText variant="Small" style={styles.name}>
                      {child.name}
                    </CustomText>
                    {canEdit ? (
                      <AnimatedScalePressable
                        scaleTo={0.86}
                        onPress={() => handleDelete(child)}
                        style={styles.iconBtn}>
                        <Trash2 size={14} color={theme.textErrorColor} />
                      </AnimatedScalePressable>
                    ) : null}
                  </View>
                ))}
              </View>
            </AnimatedListItem>
          );
        })}
      </ScrollView>

      {canEdit ? (
        <AnimatedScalePressable
          scaleTo={0.9}
          onPress={() => navigation.navigate('CreateLabel', { projectId })}
          style={[styles.fab, { backgroundColor: theme.primaryColour }]}>
          <Plus size={22} color="#FFFFFF" />
        </AnimatedScalePressable>
      ) : null}
    </View>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsLabels'>;

export const ProjectSettingsLabelsScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Labels" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsLabelsPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  content: { padding: 16, gap: 10, paddingBottom: 90 },
  card: { borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  name: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
