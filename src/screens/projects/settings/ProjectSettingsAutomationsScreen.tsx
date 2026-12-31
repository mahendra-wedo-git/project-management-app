import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { fetchProjectDetail, updateProject } from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  canViewProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { StateGroupIcon } from '../../../components/StateAndPriorityIcons';

const MONTH_OPTIONS = [
  { label: 'Never', value: 0 },
  { label: '1 Month', value: 1 },
  { label: '3 Months', value: 3 },
  { label: '6 Months', value: 6 },
  { label: '9 Months', value: 9 },
  { label: '12 Months', value: 12 },
];

export const ProjectSettingsAutomationsPanel: React.FC<{ projectId: string }> = ({
  projectId,
}) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const project = useAppSelector(s =>
    s.projects.currentProject?.id === projectId
      ? s.projects.currentProject
      : s.projects.projects.find(p => p.id === projectId) || s.projects.currentProject,
  );
  const cancelledStates = useAppSelector(s => s.projects.statesByGroup.cancelled || []);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'automations');
  const isAdmin = canEditProjectSettings(effectiveProjectRole, 'automations');

  const [modalType, setModalType] = useState<'close' | 'archive' | 'state' | null>(null);

  const closeIn = Number(project?.close_in ?? 0);
  const archiveIn = Number(project?.archive_in ?? 0);
  const defaultState =
    cancelledStates.find(s => s.id === project?.default_state) || cancelledStates[0];

  const handleUpdate = async (data: Record<string, any>) => {
    if (!slug || !isAdmin) return;
    setModalType(null);
    const res = await dispatch(updateProject({ slug, projectId, data }));
    if (updateProject.fulfilled.match(res)) {
      dispatch(fetchProjectDetail({ slug, projectId }));
      dispatch(showToast({ message: 'Automation updated', type: ToastType.success }));
    }
  };

  const openModal = (type: 'close' | 'archive' | 'state') => {
    if (!isAdmin) {
      dispatch(
        showToast({ message: 'Only Admins can update automations', type: ToastType.warning }),
      );
      return;
    }
    setModalType(type);
  };

  if (!canView) {
    return (
      <EmptyState
        title="Not authorized"
        description="You do not have permission to access automations for this project."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <CustomText variant="H6" weight="Semibold">
          Auto-close inactive issues
        </CustomText>
        <CustomText variant="Small" color={theme.placeholderTextColor}>
          Automatically close issues that have not been updated for the configured time period.
        </CustomText>
        <TouchableOpacity
          onPress={() => openModal('close')}
          style={[
            styles.selector,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="Medium">
            {closeIn > 0 ? `${closeIn} Month${closeIn > 1 ? 's' : ''}` : 'Never'}
          </CustomText>
          <ChevronDown size={18} color={theme.placeholderTextColor} />
        </TouchableOpacity>

        {closeIn > 0 ? (
          <View style={styles.subField}>
            <CustomText variant="XSmall" color={theme.secondaryTextColor}>
              Auto-close State
            </CustomText>
            <TouchableOpacity
              onPress={() => openModal('state')}
              style={[
                styles.selector,
                {
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <View style={styles.stateRow}>
                <StateGroupIcon
                  group="cancelled"
                  color={defaultState?.color || '#EF4444'}
                  size={16}
                />
                <CustomText variant="Medium">{defaultState?.name || 'Cancelled'}</CustomText>
              </View>
              <ChevronDown size={18} color={theme.placeholderTextColor} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <CustomText variant="H6" weight="Semibold">
          Auto-archive closed issues
        </CustomText>
        <CustomText variant="Small" color={theme.placeholderTextColor}>
          Automatically archive completed or cancelled issues after the configured duration.
        </CustomText>
        <TouchableOpacity
          onPress={() => openModal('archive')}
          style={[
            styles.selector,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="Medium">
            {archiveIn > 0 ? `${archiveIn} Month${archiveIn > 1 ? 's' : ''}` : 'Never'}
          </CustomText>
          <ChevronDown size={18} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      </View>

      <AppBottomSheet
        visible={modalType !== null}
        onClose={() => setModalType(null)}
        title={
          modalType === 'state' ? 'Select Auto-close State' : 'Select Duration'
        }
        snapPoints={['54%']}>
        {modalType === 'state'
          ? cancelledStates.map(s => (
              <TouchableOpacity
                key={s.id}
                onPress={() => handleUpdate({ default_state: s.id })}
                style={[
                  styles.optionRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <StateGroupIcon group="cancelled" color={s.color} size={16} />
                <CustomText variant="Medium" style={styles.optionLabel}>
                  {s.name}
                </CustomText>
                {s.id === project?.default_state ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            ))
          : MONTH_OPTIONS.map(opt => {
              const selected =
                modalType === 'close'
                  ? closeIn === opt.value
                  : archiveIn === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() =>
                    handleUpdate(
                      modalType === 'close'
                        ? { close_in: opt.value }
                        : { archive_in: opt.value },
                    )
                  }
                  style={[
                    styles.optionRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <CustomText
                    variant="Medium"
                    weight={selected ? 'Semibold' : 'Regular'}
                    style={styles.optionLabel}>
                    {opt.label}
                  </CustomText>
                  {selected ? (
                    <Check size={18} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
      </AppBottomSheet>
    </ScrollView>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsAutomations'>;

export const ProjectSettingsAutomationsScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Automations" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsAutomationsPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  card: { padding: 16, borderRadius: 10, borderWidth: 1, gap: 10 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  subField: { gap: 6, marginTop: 4 },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLabel: { flex: 1 },
});
