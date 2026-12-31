import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link2, Plus, Trash2 } from 'lucide-react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';
import { IssueCard } from '../../../components/IssueCard';
import { ShimmerCardList } from '../../../components/ShimmerLoader';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { defaultDisplayProperties } from '../../../store/slices/issuesSlice';
import {
  addModuleLink,
  fetchModuleDetail,
  mutateModule,
} from '../../../store/slices/modulesSlice';
import { CRUD, ProjectView, StateEnum } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { addLinkSchema } from '../../../validation/schemas';
import type { RootStackParamList } from '../../../navigation/types';

type Route = RouteProp<RootStackParamList, 'ModuleDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

export const ModuleDetailScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { projectId, moduleId, moduleName } = route.params;

  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canManageModule = canCreateProjectEntity(
    effectiveProjectRole,
    'module',
  );
  const canCreateIssue = canCreateProjectEntity(effectiveProjectRole, 'issue');
  const { moduleDetail, moduleIssues, detailStatus } = useAppSelector(
    s => s.modules,
  );
  const [linkSheetOpen, setLinkSheetOpen] = useState(false);

  const linkForm = useForm<{ url: string; title: string }>({
    resolver: yupResolver(addLinkSchema as any),
    defaultValues: { url: '', title: '' },
  });

  useEffect(() => {
    if (slug && projectId && moduleId) {
      dispatch(fetchModuleDetail({ slug, projectId, moduleId }));
    }
  }, [slug, projectId, moduleId, dispatch]);

  const handleDelete = () => {
    if (!canManageModule) return;
    Alert.alert('Delete Module', 'Are you sure you want to delete this module?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(
            mutateModule({ slug, projectId, method: CRUD.delete, moduleId }),
          );
          navigation.goBack();
        },
      },
    ]);
  };

  const links: any[] = moduleDetail?.link_module ?? [];

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title={moduleDetail?.name ?? moduleName ?? 'Module'}
        onLeftPress={() => navigation.goBack()}
        actions={
          <View style={styles.actions}>
            {canManageModule ? (
              <TouchableOpacity
                onPress={() => setLinkSheetOpen(true)}
                style={styles.iconBtn}>
                <Link2 size={18} color={theme.primaryTextColor} />
              </TouchableOpacity>
            ) : null}
            {canCreateIssue && canManageModule ? (
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate('CreateIssue', { projectId, moduleId })
                }
                style={styles.iconBtn}>
                <Plus size={20} color={theme.primaryTextColor} />
              </TouchableOpacity>
            ) : null}
            {canManageModule ? (
              <TouchableOpacity onPress={handleDelete} style={styles.iconBtn}>
                <Trash2 size={18} color={theme.textErrorColor} />
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      {links.length > 0 ? (
        <View
          style={[
            styles.linksBar,
            { borderBottomColor: theme.borderSubtle01Color },
          ]}>
          {links.map((lnk: any) => (
            <TouchableOpacity
              key={lnk.id}
              onPress={() => lnk.url && Linking.openURL(lnk.url)}
              style={[
                styles.linkChip,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <CustomText variant="XSmall" color={theme.primaryColour}>
                {lnk.title || lnk.url}
              </CustomText>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {detailStatus === StateEnum.loading ? (
        <ShimmerCardList count={5} />
      ) : moduleIssues.length === 0 ? (
        <EmptyState
          title="No issues in module"
          description={
            canManageModule
              ? 'Add issues to track work inside this module.'
              : 'No issues have been added to this module yet.'
          }
          actionLabel={canCreateIssue && canManageModule ? 'Add Issue' : undefined}
          onActionPress={
            canCreateIssue && canManageModule
              ? () => navigation.navigate('CreateIssue', { projectId, moduleId })
              : undefined
          }
        />
      ) : (
        <FlatList
          data={moduleIssues}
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
        visible={linkSheetOpen}
        onClose={() => setLinkSheetOpen(false)}
        title="Add Module Link">
        <FormInput
          control={linkForm.control}
          name="url"
          label="URL"
          required
          autoCapitalize="none"
          placeholder="https://..."
        />
        <FormInput
          control={linkForm.control}
          name="title"
          label="Title"
          required
          placeholder="Spec document"
        />
        <CustomButton
          text="Add Link"
          onPress={linkForm.handleSubmit(async vals => {
            if (!slug) return;
            await dispatch(
              addModuleLink({
                slug,
                projectId,
                moduleId,
                url: vals.url.trim(),
                title: vals.title.trim(),
              }),
            );
            linkForm.reset();
            setLinkSheetOpen(false);
          })}
        />
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { padding: 6 },
  linksBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  linkChip: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
