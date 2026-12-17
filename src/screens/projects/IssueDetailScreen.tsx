import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  ExternalLink,
  GitBranch,
  Link2,
  Paperclip,
  Plus,
  Send,
  Trash2,
} from 'lucide-react-native';
import { pick } from '@react-native-documents/picker';
import { APIs } from '../../api/endpoints';
import { uploadMultipart } from '../../api/httpClient';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import {
  PriorityBadge,
  StateGroupIcon,
} from '../../components/StateAndPriorityIcons';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  addIssueComment,
  addIssueLink,
  deleteIssue,
  deleteIssueLink,
  fetchIssueActivityAndComments,
  fetchIssueDetail,
  fetchIssues,
  fetchSubIssues,
  updateIssue,
} from '../../store/slices/issuesSlice';
import { fetchProjectMembers } from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import { HttpMethod, StateEnum, ToastType } from '../../types/enums';
import { stripHtml, wrapHtml } from '../../utils/htmlUtils';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import { formatTimeAgo } from '../../utils/timeManager';
import { addLinkSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Route = RouteProp<RootStackParamList, 'IssueDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none'];

export const IssueDetailScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { projectId, issueId, title: initialTitle } = route.params;

  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const userId = useAppSelector(s => s.profile.userProfile.id);
  const issue = useAppSelector(s => s.issues.issueDetail);
  const status = useAppSelector(s => s.issues.issueDetailStatus);
  const activity = useAppSelector(s => s.issues.issueActivity);
  const comments = useAppSelector(s => s.issues.issueComments);
  const subIssues = useAppSelector(s => s.issues.subIssues);
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const labels = useAppSelector(s => s.projects.labels);

  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [commentText, setCommentText] = useState('');
  const [sheet, setSheet] = useState<
    'state' | 'priority' | 'assignees' | 'labels' | 'addLink' | null
  >(null);

  const linkForm = useForm<{ url: string; title: string }>({
    resolver: yupResolver(addLinkSchema as any),
    defaultValues: { url: '', title: '' },
  });

  useEffect(() => {
    if (slug && projectId && issueId) {
      dispatch(fetchIssueDetail({ slug, projectId, issueId }));
      dispatch(fetchIssueActivityAndComments({ slug, projectId, issueId }));
      dispatch(fetchSubIssues({ slug, projectId, issueId }));
      if (projectMembers.length === 0) {
        dispatch(
          fetchProjectMembers({ slug, projectId, currentUserId: userId }),
        );
      }
    }
  }, [slug, projectId, issueId, projectMembers.length, userId, dispatch]);

  useEffect(() => {
    if (issue) {
      setEditTitle(issue.name ?? '');
      setEditDesc(stripHtml(issue.description_html));
    }
  }, [issue]);

  const patchIssue = async (data: Record<string, any>) => {
    if (!slug) return;
    await dispatch(updateIssue({ slug, projectId, issueId, data }));
    dispatch(fetchIssues({ slug, projectId }));
  };

  const handleUploadAttachment = async () => {
    if (!slug) return;
    try {
      const [file] = await pick({ allowMultiSelection: false });
      if (!file?.uri) return;
      const formData = new FormData();
      formData.append('asset', {
        uri: file.uri,
        name: file.name ?? 'attachment',
        type: file.type ?? 'application/octet-stream',
      } as any);
      formData.append('attributes', JSON.stringify({}));
      await uploadMultipart({
        url: APIs.issueAttachments(slug, projectId, issueId),
        formData,
        method: HttpMethod.post,
      });
      dispatch(fetchIssueDetail({ slug, projectId, issueId }));
      dispatch(
        showToast({ message: 'Attachment uploaded', type: ToastType.success }),
      );
    } catch {}
  };

  const handleDelete = () => {
    Alert.alert('Delete Issue', 'Are you sure you want to delete this issue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(deleteIssue({ slug, projectId, issueId }));
          navigation.goBack();
        },
      },
    ]);
  };

  const appBarTitle =
    issue?.project_detail?.identifier && issue?.sequence_id
      ? `${issue.project_detail.identifier}-${issue.sequence_id}`
      : initialTitle ?? 'Issue';

  const statesList = Object.values(statesMap);
  const issueLinks: any[] = issue?.issue_link ?? issue?.links ?? [];
  const attachments: any[] = issue?.issue_attachment ?? [];

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title={appBarTitle}
        onLeftPress={() => navigation.goBack()}
        actions={
          <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
            <Trash2 size={20} color={theme.textErrorColor} />
          </TouchableOpacity>
        }
      />

      {status === StateEnum.loading && !issue ? (
        <ShimmerCardList count={5} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <TextInput
            value={editTitle}
            onChangeText={setEditTitle}
            onEndEditing={() => {
              if (editTitle.trim() && editTitle.trim() !== issue?.name) {
                patchIssue({ name: editTitle.trim() });
              }
            }}
            multiline
            style={[styles.titleInput, { color: theme.primaryTextColor }]}
            placeholder="Issue title"
            placeholderTextColor={theme.placeholderTextColor}
          />

          <TextInput
            value={editDesc}
            onChangeText={setEditDesc}
            onEndEditing={() => {
              patchIssue({ description_html: wrapHtml(editDesc) });
            }}
            multiline
            style={[
              styles.descInput,
              {
                color: theme.secondaryTextColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}
            placeholder="Add description..."
            placeholderTextColor={theme.placeholderTextColor}
          />

          {/* Properties */}
          <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
            Properties
          </CustomText>
          <View style={styles.propsBox}>
            <TouchableOpacity
              onPress={() => setSheet('state')}
              style={[styles.propRow, { borderBottomColor: theme.borderSubtle01Color }]}>
              <CustomText variant="Small" color={theme.placeholderTextColor}>
                State
              </CustomText>
              <View style={styles.rowStart}>
                <StateGroupIcon
                  group={issue?.state_detail?.group}
                  color={issue?.state_detail?.color}
                  size={15}
                />
                <CustomText variant="Small" weight="Medium" style={styles.ml6}>
                  {issue?.state_detail?.name ?? 'Backlog'}
                </CustomText>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setSheet('priority')}
              style={[styles.propRow, { borderBottomColor: theme.borderSubtle01Color }]}>
              <CustomText variant="Small" color={theme.placeholderTextColor}>
                Priority
              </CustomText>
              <View style={styles.rowStart}>
                <PriorityBadge priority={issue?.priority} size={22} />
                <CustomText variant="Small" weight="Medium" style={styles.ml6}>
                  {issue?.priority ?? 'none'}
                </CustomText>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                if (projectMembers.length === 0 && slug && projectId) {
                  dispatch(
                    fetchProjectMembers({
                      slug,
                      projectId,
                      currentUserId: userId,
                    }),
                  );
                }
                setSheet('assignees');
              }}
              style={[styles.propRow, { borderBottomColor: theme.borderSubtle01Color }]}>
              <CustomText variant="Small" color={theme.placeholderTextColor}>
                Assignees
              </CustomText>
              <CustomText variant="Small" weight="Medium">
                {(issue?.assignee_details ?? []).length > 0
                  ? issue!.assignee_details!
                      .map(a => getMemberDisplayLabel(a))
                      .join(', ')
                  : 'Empty'}
              </CustomText>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setSheet('labels')}
              style={[styles.propRow, { borderBottomColor: theme.borderSubtle01Color }]}>
              <CustomText variant="Small" color={theme.placeholderTextColor}>
                Labels
              </CustomText>
              <CustomText variant="Small" weight="Medium">
                {(issue?.label_details ?? []).length > 0
                  ? issue!.label_details!.map(l => l.name).join(', ')
                  : 'Empty'}
              </CustomText>
            </TouchableOpacity>
          </View>

          {/* Sub-Issues */}
          <View style={styles.subHeader}>
            <View style={styles.rowStart}>
              <GitBranch size={16} color={theme.primaryTextColor} />
              <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
                {`Sub-issues (${subIssues.length})`}
              </CustomText>
            </View>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('CreateIssue', {
                  projectId,
                  parentId: issueId,
                })
              }>
              <Plus size={18} color={theme.primaryColour} />
            </TouchableOpacity>
          </View>
          {subIssues.map(sub => (
            <TouchableOpacity
              key={sub.id}
              onPress={() =>
                navigation.push('IssueDetail', {
                  projectId,
                  issueId: sub.id,
                  title: `${sub.project_detail?.identifier ?? ''}-${sub.sequence_id}`,
                })
              }
              style={[
                styles.subRow,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <StateGroupIcon
                group={sub.state_detail?.group}
                color={sub.state_detail?.color}
                size={15}
              />
              <CustomText variant="Small" style={styles.ml8} numberOfLines={1}>
                {sub.name}
              </CustomText>
            </TouchableOpacity>
          ))}

          {/* Links */}
          <View style={styles.subHeader}>
            <View style={styles.rowStart}>
              <Link2 size={16} color={theme.primaryTextColor} />
              <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
                {`Links (${issueLinks.length})`}
              </CustomText>
            </View>
            <TouchableOpacity onPress={() => setSheet('addLink')}>
              <Plus size={18} color={theme.primaryColour} />
            </TouchableOpacity>
          </View>
          {issueLinks.map((lnk: any) => (
            <View
              key={lnk.id}
              style={[
                styles.subRow,
                styles.rowBetween,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <TouchableOpacity
                onPress={() => lnk.url && Linking.openURL(lnk.url)}
                style={styles.rowStart}>
                <ExternalLink size={15} color={theme.primaryColour} />
                <CustomText variant="Small" style={styles.ml8}>
                  {lnk.title || lnk.url}
                </CustomText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  slug &&
                  dispatch(
                    deleteIssueLink({
                      slug,
                      projectId,
                      issueId,
                      linkId: lnk.id,
                    }),
                  )
                }>
                <Trash2 size={15} color={theme.textErrorColor} />
              </TouchableOpacity>
            </View>
          ))}

          {/* Attachments */}
          <View style={styles.subHeader}>
            <View style={styles.rowStart}>
              <Paperclip size={16} color={theme.primaryTextColor} />
              <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
                {`Attachments (${attachments.length})`}
              </CustomText>
            </View>
            <TouchableOpacity onPress={handleUploadAttachment}>
              <Plus size={18} color={theme.primaryColour} />
            </TouchableOpacity>
          </View>
          {attachments.map((att: any) => (
            <TouchableOpacity
              key={att.id}
              onPress={() => att.asset && Linking.openURL(att.asset)}
              style={[
                styles.subRow,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <CustomText variant="XSmall" color={theme.primaryColour}>
                {att.attributes?.name ?? att.asset?.split('/').pop() ?? 'File'}
              </CustomText>
            </TouchableOpacity>
          ))}

          {/* Comments & Activity */}
          <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
            Activity & Comments
          </CustomText>
          <View
            style={[
              styles.commentBox,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <TextInput
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Add comment..."
              placeholderTextColor={theme.placeholderTextColor}
              style={[styles.commentInput, { color: theme.primaryTextColor }]}
            />
            <TouchableOpacity
              onPress={async () => {
                if (!slug || !commentText.trim()) return;
                await dispatch(
                  addIssueComment({
                    slug,
                    projectId,
                    issueId,
                    comment_html: wrapHtml(commentText),
                  }),
                );
                setCommentText('');
              }}>
              <Send size={18} color={theme.primaryColour} />
            </TouchableOpacity>
          </View>

          {comments.map((c: any) => (
            <View
              key={c.id}
              style={[
                styles.commentItem,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.rowStart}>
                <MemberAvatar
                  avatar={c.actor_detail?.avatar}
                  name={c.actor_detail?.display_name || c.actor_detail?.first_name}
                  size={24}
                  rounded
                />
                <CustomText variant="XSmall" weight="Semibold" style={styles.ml8}>
                  {c.actor_detail?.display_name ?? 'Member'}
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}
                  style={styles.ml8}>
                  {formatTimeAgo(c.created_at)}
                </CustomText>
              </View>
              <CustomText variant="Small" style={styles.mt6}>
                {stripHtml(c.comment_html)}
              </CustomText>
            </View>
          ))}

          {activity.slice(0, 10).map((act: any) => (
            <View key={act.id} style={styles.activityRow}>
              <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                {`${act.actor_detail?.display_name ?? 'Someone'} ${act.verb ?? 'updated'} ${act.field ?? ''} · ${formatTimeAgo(act.created_at)}`}
              </CustomText>
            </View>
          ))}
        </ScrollView>
      )}

      <AppBottomSheet
        visible={sheet === 'state'}
        onClose={() => setSheet(null)}
        title="State">
        {statesList.map(st => (
          <TouchableOpacity
            key={st.id}
            onPress={() => {
              patchIssue({ state: st.id });
              setSheet(null);
            }}
            style={styles.sheetRow}>
            <View style={styles.rowStart}>
              <StateGroupIcon group={st.group} color={st.color} size={16} />
              <CustomText variant="Small" style={styles.ml8}>
                {st.name}
              </CustomText>
            </View>
            {issue?.state === st.id ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'priority'}
        onClose={() => setSheet(null)}
        title="Priority">
        {PRIORITIES.map(p => (
          <TouchableOpacity
            key={p}
            onPress={() => {
              patchIssue({ priority: p });
              setSheet(null);
            }}
            style={styles.sheetRow}>
            <View style={styles.rowStart}>
              <PriorityBadge priority={p} size={22} />
              <CustomText variant="Small" style={styles.ml8}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </CustomText>
            </View>
            {issue?.priority === p ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'assignees'}
        onClose={() => setSheet(null)}
        title="Assignees">
        {projectMembers.map(m => {
          const memberId = String(m.member?.id || m.id || '');
          const label = getMemberDisplayLabel(m.member);
          const currentIds = issue?.assignees ?? [];
          const active = currentIds.includes(memberId);
          return (
            <TouchableOpacity
              key={memberId}
              onPress={() => {
                const next = active
                  ? currentIds.filter(x => x !== memberId)
                  : [...currentIds, memberId];
                patchIssue({ assignees: next });
              }}
              style={styles.sheetRow}>
              <View style={[styles.rowStart, styles.memberRowLeft]}>
                <MemberAvatar
                  avatar={m.member?.avatar_url || m.member?.avatar}
                  name={label}
                  size={28}
                />
                <CustomText
                  variant="Small"
                  numberOfLines={1}
                  style={styles.memberLabel}>
                  {label}
                </CustomText>
              </View>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'labels'}
        onClose={() => setSheet(null)}
        title="Labels">
        {labels.map(l => {
          const currentIds = issue?.labels ?? [];
          const active = currentIds.includes(l.id);
          return (
            <TouchableOpacity
              key={l.id}
              onPress={() => {
                const next = active
                  ? currentIds.filter(x => x !== l.id)
                  : [...currentIds, l.id];
                patchIssue({ labels: next });
              }}
              style={styles.sheetRow}>
              <CustomText variant="Small">{l.name}</CustomText>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'addLink'}
        onClose={() => setSheet(null)}
        title="Add Link">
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
          placeholder="Design doc"
        />
        <CustomButton
          text="Add Link"
          onPress={linkForm.handleSubmit(async vals => {
            if (!slug) return;
            await dispatch(
              addIssueLink({
                slug,
                projectId,
                issueId,
                url: vals.url.trim(),
                title: vals.title.trim(),
              }),
            );
            linkForm.reset();
            setSheet(null);
          })}
        />
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  deleteBtn: { padding: 6 },
  scroll: { padding: 16, paddingBottom: 40 },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
  },
  descInput: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  sectionTitle: { marginTop: 22, marginBottom: 10 },
  propsBox: { marginBottom: 8 },
  propRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
  },
  rowStart: { flexDirection: 'row', alignItems: 'center' },
  memberRowLeft: { flex: 1, marginRight: 10 },
  memberLabel: { marginLeft: 10, flex: 1 },
  rowBetween: { justifyContent: 'space-between' },
  ml6: { marginLeft: 6 },
  ml8: { marginLeft: 8 },
  mt6: { marginTop: 6 },
  commentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 12,
  },
  commentInput: { flex: 1, fontSize: 14, marginRight: 8 },
  commentItem: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 12,
    marginBottom: 10,
  },
  activityRow: { paddingVertical: 6 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
  },
});
