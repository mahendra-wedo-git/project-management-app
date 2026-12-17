import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Check, Plus } from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { CustomText } from '../components/CustomText';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import { getPaletteColor } from '../theme/colors';
import { updateProfile } from '../store/slices/profileSlice';
import { clearProjectsState, fetchProjects } from '../store/slices/projectsSlice';
import { clearCyclesState } from '../store/slices/cyclesSlice';
import { clearModulesState } from '../store/slices/modulesSlice';
import { clearIssuesState, fetchMyIssues } from '../store/slices/issuesSlice';
import { fetchAllNotifications } from '../store/slices/notificationsSlice';
import {
  fetchDashboard,
  fetchUserRole,
  fetchWorkspaceIntegrations,
  fetchWorkspaceMembers,
  selectWorkspaceLocal,
} from '../store/slices/workspaceSlice';
import type { WorkspaceModel } from '../types/models';

interface WorkspaceSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateWorkspace: () => void;
}

export const WorkspaceSwitcherSheet: React.FC<WorkspaceSwitcherSheetProps> = ({
  visible,
  onClose,
  onCreateWorkspace,
}) => {
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const workspaces = useAppSelector(s => s.workspace.workspaces);
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const userId = useAppSelector(s => s.profile.userProfile.id);

  const handleSelect = async (ws: WorkspaceModel) => {
    onClose();
    if (ws.id === selectedWorkspace.id) return;

    dispatch(selectWorkspaceLocal(ws));
    dispatch(clearProjectsState());
    dispatch(clearCyclesState());
    dispatch(clearModulesState());
    dispatch(clearIssuesState());

    await dispatch(updateProfile({ last_workspace_id: ws.id }));
    await dispatch(fetchUserRole(ws.slug));
    dispatch(fetchWorkspaceMembers(ws.slug));
    dispatch(fetchWorkspaceIntegrations(ws.slug));
    dispatch(fetchDashboard({ slug: ws.slug }));
    dispatch(fetchProjects({ slug: ws.slug }));
    if (userId) {
      dispatch(fetchMyIssues({ slug: ws.slug, userId }));
    }
    dispatch(fetchAllNotifications(ws.slug));
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Workspace"
      snapPoints={['55%', '80%']}>
      {workspaces.map((ws, index) => {
        const isSelected = ws.id === selectedWorkspace.id;
        return (
          <TouchableOpacity
            key={ws.id}
            onPress={() => handleSelect(ws)}
            style={styles.row}>
            <View style={styles.leftRow}>
              {ws.logo ? (
                <Image source={{ uri: ws.logo }} style={styles.logo} />
              ) : (
                <View
                  style={[
                    styles.logo,
                    styles.logoFallback,
                    { backgroundColor: getPaletteColor(index) },
                  ]}>
                  <CustomText
                    variant="Medium"
                    weight="Semibold"
                    overrideColor
                    color="#FFFFFF">
                    {(ws.name || 'W')[0].toUpperCase()}
                  </CustomText>
                </View>
              )}
              <CustomText
                variant="Medium"
                weight={isSelected ? 'Semibold' : 'Regular'}
                color={theme.primaryTextColor}>
                {ws.name}
              </CustomText>
            </View>
            {isSelected ? (
              <Check size={20} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity
        onPress={() => {
          onClose();
          onCreateWorkspace();
        }}
        style={[
          styles.createRow,
          { borderTopColor: theme.borderSubtle01Color },
        ]}>
        <Plus size={20} color={theme.primaryColour} />
        <CustomText
          variant="Medium"
          weight="Medium"
          color={theme.primaryColour}
          style={styles.ml10}>
          Create Workspace
        </CustomText>
      </TouchableOpacity>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 6,
    marginRight: 12,
  },
  logoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    marginTop: 8,
    borderTopWidth: 1,
  },
  ml10: {
    marginLeft: 10,
  },
});
