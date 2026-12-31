import React from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { mutateState } from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  canViewProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { StateItem } from '../../../types/models';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { StateGroupIcon } from '../../../components/StateAndPriorityIcons';

const STATE_GROUPS: Array<{ key: string; label: string }> = [
  { key: 'backlog', label: 'Backlog' },
  { key: 'unstarted', label: 'Unstarted' },
  { key: 'started', label: 'Started' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export const ProjectSettingsStatesPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const statesByGroup = useAppSelector(s => s.projects.statesByGroup);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'states');
  const canEdit = canEditProjectSettings(effectiveProjectRole, 'states');

  const handleSetDefault = async (item: StateItem) => {
    if (!slug || !canEdit) return;
    await dispatch(
      mutateState({
        slug,
        projectId,
        method: CRUD.update,
        stateId: item.id,
        data: { default: true },
      }),
    );
    dispatch(showToast({ message: `${item.name} set as default`, type: ToastType.success }));
  };

  const handleDelete = (item: StateItem) => {
    Alert.alert('Delete State', `Delete state "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(
            mutateState({
              slug,
              projectId,
              method: CRUD.delete,
              stateId: item.id,
            }),
          );
          if (mutateState.fulfilled.match(res)) {
            dispatch(showToast({ message: 'State deleted', type: ToastType.success }));
          }
        },
      },
    ]);
  };

  if (!canView) {
    return (
      <EmptyState
        title="Not authorized"
        description="You do not have permission to manage states for this project."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {STATE_GROUPS.map(group => {
        const items = statesByGroup[group.key] || [];
        return (
          <View key={group.key} style={styles.group}>
            <View style={styles.groupHeader}>
              <CustomText variant="H6" weight="Semibold">
                {group.label}
              </CustomText>
              {canEdit ? (
                <TouchableOpacity
                  onPress={() => navigation.navigate('CreateState', { projectId })}
                  style={styles.addBtn}>
                  <Plus size={18} color={theme.primaryColour} />
                </TouchableOpacity>
              ) : null}
            </View>

            {items.map((state, idx) => (
              <AnimatedListItem
                key={state.id}
                index={idx}
                staggerMs={30}
                maxStaggerIndex={8}
                translateY={8}>
                <View
                  style={[
                    styles.stateCard,
                    {
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <StateGroupIcon group={state.group} color={state.color} size={18} />
                  <View style={styles.stateInfo}>
                    <CustomText variant="Medium" weight="Medium">
                      {state.name}
                    </CustomText>
                    {state.description ? (
                      <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                        {state.description}
                      </CustomText>
                    ) : null}
                  </View>

                  {canEdit ? (
                    <View style={styles.stateActions}>
                      <AnimatedScalePressable
                        scaleTo={0.94}
                        onPress={() => handleSetDefault(state)}
                        style={[
                          styles.defaultPill,
                          {
                            backgroundColor: state.default
                              ? theme.primaryBackgroundSelectedColour
                              : 'transparent',
                            borderColor: theme.borderSubtle01Color,
                          },
                        ]}>
                        <CustomText
                          variant="XSmall"
                          color={state.default ? theme.primaryColour : theme.placeholderTextColor}>
                          {state.default ? 'Default' : 'Set default'}
                        </CustomText>
                      </AnimatedScalePressable>
                      <AnimatedScalePressable
                        scaleTo={0.86}
                        onPress={() =>
                          navigation.navigate('CreateState', { projectId, stateId: state.id })
                        }
                        style={styles.iconBtn}>
                        <Pencil size={15} color={theme.placeholderTextColor} />
                      </AnimatedScalePressable>
                      {!state.default && items.length > 1 ? (
                        <AnimatedScalePressable
                          scaleTo={0.86}
                          onPress={() => handleDelete(state)}
                          style={styles.iconBtn}>
                          <Trash2 size={15} color={theme.textErrorColor} />
                        </AnimatedScalePressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </AnimatedListItem>
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsStates'>;

export const ProjectSettingsStatesScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canEdit = canEditProjectSettings(resolveRoleLevel(rawRole, role), 'states');
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title="States"
        onLeftPress={() => navigation.goBack()}
        actions={
          canEdit ? (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('CreateState', { projectId: route.params.projectId })
              }
              style={styles.iconBtn}>
              <Plus size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          ) : undefined
        }
      />
      <ProjectSettingsStatesPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 18, paddingBottom: 40 },
  group: { gap: 8 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addBtn: { padding: 4 },
  stateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
  },
  stateInfo: { flex: 1, gap: 2 },
  stateActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  defaultPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  iconBtn: { padding: 4 },
});
