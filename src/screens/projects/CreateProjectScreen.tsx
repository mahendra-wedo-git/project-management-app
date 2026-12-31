import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Globe, Lock, Pencil } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { uploadUserAsset } from '../../store/slices/profileSlice';
import {
  checkProjectIdentifier,
  createProject,
  fetchProjects,
} from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import { StateEnum, ToastType } from '../../types/enums';
import { canCreateProject, resolveRoleLevel } from '../../utils/permissions';
import { createProjectSchema } from '../../validation/schemas';

const DEFAULT_COVER =
  'https://images.unsplash.com/photo-1575116464504-9e7652fddcb3?auto=format&fit=crop&w=1080&q=80';

const EMOJI_CHOICES = [
  '🚀', '📌', '⚡', '🎯', '🧩', '📦', '🛠️', '📱', '💻', '🎨', '📊', '🔒',
  '🌟', '🔥', '✅', '🗓️', '📁', '💬', '🧠', '🌈',
];

interface FormValues {
  name: string;
  identifier: string;
  description?: string;
  network: number;
}

export const CreateProjectScreen: React.FC = () => {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const workspaceRole = useAppSelector(s => s.workspace.role);
  const workspaceRawRole = useAppSelector(s => s.workspace.rawRole);
  const allowedToCreate = canCreateProject(
    resolveRoleLevel(workspaceRawRole, workspaceRole),
  );
  const actionStatus = useAppSelector(s => s.projects.actionStatus);

  const [coverUrl, setCoverUrl] = useState(DEFAULT_COVER);
  const [selectedEmoji, setSelectedEmoji] = useState('🚀');
  const [emojiSheetOpen, setEmojiSheetOpen] = useState(false);

  const { control, handleSubmit, setValue, watch } = useForm<FormValues>({
    resolver: yupResolver(createProjectSchema as any),
    defaultValues: {
      name: '',
      identifier: '',
      description: '',
      network: 2,
    },
  });

  const network = watch('network');
  const nameVal = watch('name');

  const pickCover = async () => {
    const res = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
    const asset = res.assets?.[0];
    if (!asset?.uri) return;
    const uploadRes = await dispatch(
      uploadUserAsset({
        uri: asset.uri,
        name: asset.fileName ?? 'cover.jpg',
        type: asset.type ?? 'image/jpeg',
      }),
    );
    if (uploadUserAsset.fulfilled.match(uploadRes) && uploadRes.payload) {
      setCoverUrl(uploadRes.payload);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (!slug || !allowedToCreate) return;
    const idCheck = await dispatch(
      checkProjectIdentifier({
        slug,
        identifier: values.identifier.trim().toUpperCase(),
      }),
    );
    if (checkProjectIdentifier.fulfilled.match(idCheck) && idCheck.payload) {
      dispatch(
        showToast({
          message: 'Project identifier already exists.',
          type: ToastType.warning,
        }),
      );
      return;
    }

    const cp = selectedEmoji.codePointAt(0);
    const res = await dispatch(
      createProject({
        slug,
        data: {
          name: values.name.trim(),
          identifier: values.identifier.trim().toUpperCase(),
          description: values.description?.trim() ?? '',
          network: values.network,
          cover_image: coverUrl,
          emoji: cp ? String(cp) : selectedEmoji,
        },
      }),
    );

    if (createProject.fulfilled.match(res)) {
      dispatch(fetchProjects({ slug }));
      dispatch(
        showToast({
          message: 'Project created successfully',
          type: ToastType.success,
        }),
      );
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Failed to create project'),
          type: ToastType.failure,
        }),
      );
    }
  };

  if (!allowedToCreate) {
    return (
      <SafeAreaView
        style={[
          styles.root,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <CustomAppBar
          title="Create Project"
          leftIcon="close"
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="Access restricted"
          description="You do not have permission to create projects in this workspace."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Create Project"
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <View style={styles.coverWrap}>
          <Image source={{ uri: coverUrl }} style={styles.cover} />
          <TouchableOpacity
            onPress={pickCover}
            style={[
              styles.editCoverBtn,
              { backgroundColor: theme.primaryBackgroundDefaultColor },
            ]}>
            <Pencil size={18} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() => setEmojiSheetOpen(true)}
              style={[
                styles.emojiBtn,
                { backgroundColor: theme.secondaryBackgroundDefaultColor },
              ]}>
              <CustomText fontSize={24}>{selectedEmoji}</CustomText>
            </TouchableOpacity>

            <View style={styles.networkRow}>
              <TouchableOpacity
                onPress={() => setValue('network', 2)}
                style={[
                  styles.netBtn,
                  {
                    borderColor:
                      network === 2
                        ? theme.primaryColour
                        : theme.borderSubtle01Color,
                    backgroundColor:
                      network === 2
                        ? theme.secondaryBackgroundActiveColor
                        : 'transparent',
                  },
                ]}>
                <Globe
                  size={15}
                  color={
                    network === 2
                      ? theme.primaryColour
                      : theme.placeholderTextColor
                  }
                />
                <CustomText
                  variant="Small"
                  style={styles.ml6}
                  color={
                    network === 2
                      ? theme.primaryColour
                      : theme.primaryTextColor
                  }>
                  Public
                </CustomText>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setValue('network', 0)}
                style={[
                  styles.netBtn,
                  {
                    borderColor:
                      network === 0
                        ? theme.primaryColour
                        : theme.borderSubtle01Color,
                    backgroundColor:
                      network === 0
                        ? theme.secondaryBackgroundActiveColor
                        : 'transparent',
                  },
                ]}>
                <Lock
                  size={15}
                  color={
                    network === 0
                      ? theme.primaryColour
                      : theme.placeholderTextColor
                  }
                />
                <CustomText
                  variant="Small"
                  style={styles.ml6}
                  color={
                    network === 0
                      ? theme.primaryColour
                      : theme.primaryTextColor
                  }>
                  Private
                </CustomText>
              </TouchableOpacity>
            </View>
          </View>

          <FormInput
            control={control}
            name="name"
            label="Project Name"
            required
            placeholder="Mobile App"
            onEndEditing={() => {
              const idVal = watch('identifier');
              if (!idVal && nameVal) {
                setValue(
                  'identifier',
                  nameVal
                    .trim()
                    .replace(/[^a-zA-Z0-9]/g, '')
                    .slice(0, 5)
                    .toUpperCase(),
                  { shouldValidate: true },
                );
              }
            }}
          />

          <FormInput
            control={control}
            name="identifier"
            label="Identifier"
            required
            autoCapitalize="characters"
            maxLength={12}
            placeholder="MOB"
          />

          <FormInput
            control={control}
            name="description"
            label="Description"
            multiline
            placeholder="Describe this project..."
          />

          <CustomButton
            text="Create Project"
            loading={actionStatus === StateEnum.loading}
            onPress={handleSubmit(onSubmit)}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>

      <AppBottomSheet
        visible={emojiSheetOpen}
        onClose={() => setEmojiSheetOpen(false)}
        title="Select Icon"
        snapPoints={['45%']}>
        <View style={styles.emojiGrid}>
          {EMOJI_CHOICES.map(emoji => (
            <TouchableOpacity
              key={emoji}
              onPress={() => {
                setSelectedEmoji(emoji);
                setEmojiSheetOpen(false);
              }}
              style={[
                styles.emojiCell,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <CustomText fontSize={26}>{emoji}</CustomText>
            </TouchableOpacity>
          ))}
        </View>
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: 32 },
  coverWrap: { position: 'relative' },
  cover: { width: '100%', height: 155, backgroundColor: '#E5E5E5' },
  editCoverBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  emojiBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  networkRow: { flexDirection: 'row', gap: 10 },
  netBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ml6: { marginLeft: 6 },
  submitBtn: { marginTop: 12 },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  emojiCell: {
    width: 54,
    height: 54,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
