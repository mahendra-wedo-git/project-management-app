import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  deleteProject,
  fetchProjectDetail,
  leaveProject,
  updateProject,
} from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  canViewProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createProjectSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';

const EMOJIS = ['🚀', '💡', '🔥', '⚡', '📦', '🛠️', '🎯', '📱', '🧩', '🌟', '📊', '🤖'];

interface GeneralForm {
  name: string;
  identifier: string;
  description?: string;
  network: number;
}

export const ProjectSettingsGeneralPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const project = useAppSelector(s =>
    s.projects.currentProject?.id === projectId
      ? s.projects.currentProject
      : s.projects.projects.find(p => p.id === projectId) || s.projects.currentProject,
  );
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'general');
  const isAdmin = canEditProjectSettings(effectiveProjectRole, 'general');

  const [selectedEmoji, setSelectedEmoji] = useState<string>(project?.emoji_unicode || '🚀');
  const [isPublic, setIsPublic] = useState<boolean>((project?.network ?? 2) === 2);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<GeneralForm>({
    resolver: yupResolver(createProjectSchema) as any,
    defaultValues: {
      name: project?.name || '',
      identifier: project?.identifier || '',
      description: project?.description || '',
      network: project?.network ?? 2,
    },
  });

  useEffect(() => {
    if (!project) return;
    reset({
      name: project.name || '',
      identifier: project.identifier || '',
      description: project.description || '',
      network: project.network ?? 2,
    });
    setIsPublic((project.network ?? 2) === 2);
    if (project.emoji_unicode) setSelectedEmoji(project.emoji_unicode);
  }, [project, reset]);

  const onSubmit = async (values: GeneralForm) => {
    if (!slug || !isAdmin) return;
    const res = await dispatch(
      updateProject({
        slug,
        projectId,
        data: {
          name: values.name.trim(),
          identifier: values.identifier.trim().toUpperCase(),
          description: values.description || '',
          network: isPublic ? 2 : 0,
          emoji: selectedEmoji,
        },
      }),
    );
    if (updateProject.fulfilled.match(res)) {
      dispatch(fetchProjectDetail({ slug, projectId }));
      dispatch(showToast({ message: 'Project updated', type: ToastType.success }));
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Update failed',
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleLeave = () => {
    Alert.alert('Leave Project', `Leave "${project?.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(leaveProject({ slug, projectId }));
          if (leaveProject.fulfilled.match(res)) {
            dispatch(showToast({ message: 'Left project', type: ToastType.default }));
            navigation.navigate('HomeTabs');
          }
        },
      },
    ]);
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Project',
      `Permanently delete "${project?.name}" and all its issues? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!slug) return;
            const res = await dispatch(deleteProject({ slug, projectId }));
            if (deleteProject.fulfilled.match(res)) {
              dispatch(showToast({ message: 'Project deleted', type: ToastType.success }));
              navigation.navigate('HomeTabs');
            }
          },
        },
      ],
    );
  };

  if (!canView) {
    return (
      <EmptyState
        title="Not authorized"
        description="You do not have permission to view general settings for this project."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {project?.cover_image ? (
        <Image source={{ uri: project.cover_image }} style={styles.cover} resizeMode="cover" />
      ) : null}

      <CustomText variant="Small" color={theme.secondaryTextColor}>
        Project Icon
      </CustomText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.emojiRow}>
        {EMOJIS.map(em => (
          <TouchableOpacity
            key={em}
            disabled={!isAdmin}
            onPress={() => setSelectedEmoji(em)}
            style={[
              styles.emojiBox,
              {
                backgroundColor:
                  selectedEmoji === em
                    ? theme.primaryBackgroundSelectedColour
                    : theme.secondaryBackgroundDefaultColor,
                borderColor:
                  selectedEmoji === em ? theme.primaryColour : theme.borderSubtle01Color,
              },
            ]}>
            <CustomText variant="H5">{em}</CustomText>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FormInput
        control={control}
        name="name"
        label="Project Name"
        required
        editable={isAdmin}
        placeholder="Project name"
      />

      <FormInput
        control={control}
        name="description"
        label="Description"
        editable={isAdmin}
        placeholder="Describe this project..."
        multiline
        numberOfLines={3}
      />

      <FormInput
        control={control}
        name="identifier"
        label="Identifier"
        required
        editable={isAdmin}
        autoCapitalize="characters"
        placeholder="PROJ"
      />

      <View
        style={[
          styles.switchRow,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <View style={styles.switchInfo}>
          <CustomText variant="Medium" weight="Medium">
            Public Project
          </CustomText>
          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            Anyone in this workspace can view and join
          </CustomText>
        </View>
        <Switch
          disabled={!isAdmin}
          value={isPublic}
          onValueChange={setIsPublic}
          trackColor={{ false: theme.borderSubtle01Color, true: theme.primaryColour }}
        />
      </View>

      {isAdmin ? (
        <CustomButton
          text="Update Project"
          loading={isSubmitting}
          onPress={handleSubmit(onSubmit)}
        />
      ) : null}

      <View style={[styles.dangerSection, { borderTopColor: theme.borderSubtle01Color }]}>
        <CustomButton
          text="Leave Project"
          variant="outline-danger"
          onPress={handleLeave}
        />
        {isAdmin ? (
          <CustomButton
            text="Delete Project"
            variant="danger"
            onPress={handleDelete}
          />
        ) : null}
      </View>
    </ScrollView>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsGeneral'>;

export const ProjectSettingsGeneralScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="General Settings" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsGeneralPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  cover: { width: '100%', height: 130, borderRadius: 10 },
  emojiRow: { flexDirection: 'row', marginBottom: 4 },
  emojiBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
  },
  switchInfo: { flex: 1, gap: 2 },
  dangerSection: { marginTop: 12, paddingTop: 16, borderTopWidth: 1, gap: 10 },
});
