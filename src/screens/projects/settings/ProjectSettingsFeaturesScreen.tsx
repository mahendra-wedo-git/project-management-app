import React from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FileText, Layers, LayoutGrid, RefreshCw } from 'lucide-react-native';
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

export const ProjectSettingsFeaturesPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const project = useAppSelector(s =>
    s.projects.currentProject?.id === projectId
      ? s.projects.currentProject
      : s.projects.projects.find(p => p.id === projectId) || s.projects.currentProject,
  );
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'features');
  const isAdmin = canEditProjectSettings(effectiveProjectRole, 'features');

  const features = [
    {
      key: 'cycle_view' as const,
      title: 'Cycles',
      description: 'Time-box issues into recurring sprints and track velocity.',
      icon: <RefreshCw size={22} color={theme.primaryColour} />,
      value: project?.cycle_view !== false,
    },
    {
      key: 'module_view' as const,
      title: 'Modules',
      description: 'Group issues into focused milestones and product initiatives.',
      icon: <LayoutGrid size={22} color={theme.primaryColour} />,
      value: project?.module_view !== false,
    },
    {
      key: 'issue_views_view' as const,
      title: 'Views',
      description: 'Save and share custom filtered views across your project.',
      icon: <Layers size={22} color={theme.primaryColour} />,
      value: project?.issue_views_view !== false,
    },
    {
      key: 'page_view' as const,
      title: 'Pages',
      description: 'Write rich specs, notes, and knowledge documents alongside issues.',
      icon: <FileText size={22} color={theme.primaryColour} />,
      value: project?.page_view !== false,
    },
  ];

  const handleToggle = async (
    key: 'cycle_view' | 'module_view' | 'issue_views_view' | 'page_view',
    next: boolean,
  ) => {
    if (!isAdmin) {
      dispatch(
        showToast({ message: 'You do not have permission to toggle features', type: ToastType.warning }),
      );
      return;
    }
    if (!slug) return;
    const res = await dispatch(updateProject({ slug, projectId, data: { [key]: next } }));
    if (updateProject.fulfilled.match(res)) {
      dispatch(fetchProjectDetail({ slug, projectId }));
      dispatch(showToast({ message: 'Feature updated', type: ToastType.success }));
    }
  };

  if (!canView) {
    return (
      <EmptyState
        title="Not authorized"
        description="You do not have permission to manage features for this project."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {features.map(f => (
        <View
          key={f.key}
          style={[
            styles.card,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View style={styles.iconWrap}>{f.icon}</View>
          <View style={styles.info}>
            <CustomText variant="H6" weight="Semibold">
              {f.title}
            </CustomText>
            <CustomText variant="Small" color={theme.placeholderTextColor}>
              {f.description}
            </CustomText>
          </View>
          <Switch
            disabled={!isAdmin}
            value={f.value}
            onValueChange={val => handleToggle(f.key, val)}
            trackColor={{ false: theme.borderSubtle01Color, true: theme.primaryColour }}
          />
        </View>
      ))}
    </ScrollView>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsFeatures'>;

export const ProjectSettingsFeaturesScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Features" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsFeaturesPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    gap: 12,
  },
  iconWrap: { padding: 6 },
  info: { flex: 1, gap: 4 },
});
