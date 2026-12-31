import React, { useState } from 'react';
import {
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
import { Avatar } from '../../../components/Avatar';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';

export const ProjectSettingsControlPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const members = useAppSelector(s => s.projects.projectMembers);
  const project = useAppSelector(s =>
    s.projects.currentProject?.id === projectId
      ? s.projects.currentProject
      : s.projects.projects.find(p => p.id === projectId) || s.projects.currentProject,
  );
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'control');
  const isAdmin = canEditProjectSettings(effectiveProjectRole, 'control');

  const [pickerType, setPickerType] = useState<'lead' | 'assignee' | null>(null);

  const currentLeadId =
    typeof project?.project_lead === 'object' ? project?.project_lead?.id : project?.project_lead;
  const currentAssigneeId =
    typeof project?.default_assignee === 'object'
      ? project?.default_assignee?.id
      : project?.default_assignee;

  const leadMember = members.find(m => m.member?.id === currentLeadId);
  const assigneeMember = members.find(m => m.member?.id === currentAssigneeId);

  const memberName = (m?: typeof leadMember) =>
    m?.member?.display_name ||
    `${m?.member?.first_name || ''} ${m?.member?.last_name || ''}`.trim() ||
    m?.member?.email ||
    'Not selected';

  const handlePick = async (userId: string | null) => {
    if (!slug || !isAdmin || !pickerType) return;
    const payload =
      pickerType === 'lead' ? { project_lead: userId } : { default_assignee: userId };
    const res = await dispatch(updateProject({ slug, projectId, data: payload }));
    setPickerType(null);
    if (updateProject.fulfilled.match(res)) {
      dispatch(fetchProjectDetail({ slug, projectId }));
      dispatch(showToast({ message: 'Control settings updated', type: ToastType.success }));
    }
  };

  const openPicker = (type: 'lead' | 'assignee') => {
    if (!isAdmin) {
      dispatch(
        showToast({ message: 'Only Admins can perform this action', type: ToastType.warning }),
      );
      return;
    }
    setPickerType(type);
  };

  if (!canView) {
    return (
      <EmptyState
        title="Not authorized"
        description="You do not have permission to access control settings for this project."
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Project Lead *
        </CustomText>
        <TouchableOpacity
          onPress={() => openPicker('lead')}
          style={[
            styles.selector,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="Medium">{memberName(leadMember)}</CustomText>
          <ChevronDown size={18} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      </View>

      <View style={styles.field}>
        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Default Assignee
        </CustomText>
        <TouchableOpacity
          onPress={() => openPicker('assignee')}
          style={[
            styles.selector,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="Medium">{memberName(assigneeMember)}</CustomText>
          <ChevronDown size={18} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      </View>

      <AppBottomSheet
        visible={pickerType !== null}
        onClose={() => setPickerType(null)}
        title={
          pickerType === 'lead'
            ? 'Select Project Lead'
            : 'Select Default Assignee'
        }
        snapPoints={['65%']}>
        <TouchableOpacity
          onPress={() => handlePick(null)}
          style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
          <CustomText variant="Medium" color={theme.placeholderTextColor}>
            None
          </CustomText>
        </TouchableOpacity>
        {members.map(m => {
          const uid = m.member?.id || '';
          const selected =
            pickerType === 'lead'
              ? uid === currentLeadId
              : uid === currentAssigneeId;
          return (
            <TouchableOpacity
              key={uid}
              onPress={() => handlePick(uid)}
              style={[
                styles.row,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <Avatar
                name={memberName(m)}
                uri={m.member?.avatar_url || m.member?.avatar}
                size={30}
              />
              <CustomText
                variant="Medium"
                weight={selected ? 'Semibold' : 'Regular'}
                style={styles.memberLabel}>
                {memberName(m)}
              </CustomText>
              {selected ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>
    </View>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsControl'>;

export const ProjectSettingsControlScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Control Settings" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsControlPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: 16, gap: 18 },
  field: { gap: 6 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '75%',
  },
  list: { maxHeight: 340 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberLabel: { flex: 1 },
});
