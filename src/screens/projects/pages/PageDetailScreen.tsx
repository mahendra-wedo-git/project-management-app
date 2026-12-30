import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowUpRight,
  Lock,
  Palette,
  Plus,
  Star,
  Tag,
  Trash2,
  Unlock,
} from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  convertBlockToIssue,
  deletePage,
  fetchPageBlocks,
  mutatePageBlock,
  toggleFavoritePage,
  updatePage,
} from '../../../store/slices/pagesSlice';
import { fetchLabels } from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { HttpMethod, Role, StateEnum, ToastType } from '../../../types/enums';
import type { PageBlockItem } from '../../../types/models';
import { stripHtml } from '../../../utils/htmlUtils';
import { pageBlockSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';
import { ShimmerCardList } from '../../../components/ShimmerLoader';

type Props = NativeStackScreenProps<RootStackParamList, 'PageDetail'>;

const PAGE_COLORS = [
  '#B71F1F',
  '#08AB22',
  '#BC009E',
  '#F15700',
  '#290CDE',
  '#B1700D',
  '#08BECA',
  '#6500CA',
  '#E98787',
  '#ADC57C',
  '#75A0C8',
  '#E96B6B',
];

interface BlockForm {
  name: string;
  description?: string;
}

export const PageDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId, pageId, title } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const { selectedFilter, pagesByFilter, blocks, blocksStatus } = useAppSelector(s => s.pages);
  const projectLabels = useAppSelector(s => s.projects.labels);
  const currentProject = useAppSelector(s => s.projects.currentProject);
  const role = useAppSelector(s => s.projects.role);
  const canEdit = role >= Role.member;

  const page = useMemo(() => {
    const activeList = pagesByFilter[selectedFilter] || [];
    const found = activeList.find(p => p.id === pageId);
    if (found) return found;
    for (const list of Object.values(pagesByFilter)) {
      const m = list.find(p => p.id === pageId);
      if (m) return m;
    }
    return null;
  }, [pagesByFilter, selectedFilter, pageId]);

  const [pageTitle, setPageTitle] = useState(page?.name || title || 'Untitled');
  const [selectedColor, setSelectedColor] = useState(page?.color || PAGE_COLORS[0]);
  const [showColors, setShowColors] = useState(false);
  const [showLabelsModal, setShowLabelsModal] = useState(false);
  const [blockModalVisible, setBlockModalVisible] = useState(false);
  const [editingBlock, setEditingBlock] = useState<PageBlockItem | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<BlockForm>({
    resolver: yupResolver(pageBlockSchema) as any,
    defaultValues: { name: '', description: '' },
  });

  useEffect(() => {
    if (!slug) return;
    dispatch(fetchPageBlocks({ slug, projectId, pageId }));
    dispatch(fetchLabels({ slug, projectId }));
  }, [dispatch, slug, projectId, pageId]);

  useEffect(() => {
    if (page?.name) setPageTitle(page.name);
    if (page?.color) setSelectedColor(page.color);
  }, [page?.name, page?.color]);

  const isLocked = Boolean(page?.is_locked);

  const handleSaveMeta = async (nextColor?: string) => {
    if (!slug || !canEdit) return;
    await dispatch(
      updatePage({
        slug,
        projectId,
        pageId,
        data: {
          name: pageTitle.trim() || 'Untitled',
          color: nextColor || selectedColor,
        },
      }),
    );
  };

  const handleToggleLock = async () => {
    if (!slug || !canEdit) return;
    const res = await dispatch(
      updatePage({
        slug,
        projectId,
        pageId,
        data: { is_locked: !isLocked },
      }),
    );
    if (updatePage.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: !isLocked ? 'Page locked' : 'Page unlocked',
          type: ToastType.default,
        }),
      );
    }
  };

  const handleToggleLabel = async (labelId: string) => {
    if (!slug || !canEdit) return;
    const existing: string[] = page?.labels || [];
    const next = existing.includes(labelId)
      ? existing.filter((id: string) => id !== labelId)
      : [...existing, labelId];
    await dispatch(
      updatePage({
        slug,
        projectId,
        pageId,
        data: { labels_list: next },
      }),
    );
  };

  const openBlockEditor = (block?: PageBlockItem) => {
    if (!canEdit || isLocked) return;
    if (block) {
      setEditingBlock(block);
      reset({
        name: block.name || '',
        description: block.description_stripped || stripHtml(block.description_html || ''),
      });
    } else {
      setEditingBlock(null);
      reset({ name: '', description: '' });
    }
    setBlockModalVisible(true);
  };

  const onSaveBlock = async (values: BlockForm) => {
    if (!slug) return;
    const method = editingBlock ? HttpMethod.patch : HttpMethod.post;
    const res = await dispatch(
      mutatePageBlock({
        slug,
        projectId,
        pageId,
        method,
        blockId: editingBlock?.id,
        name: values.name.trim(),
        description: values.description || '',
      }),
    );
    if (mutatePageBlock.fulfilled.match(res)) {
      setBlockModalVisible(false);
      dispatch(
        showToast({
          message: editingBlock ? 'Block updated' : 'Block added',
          type: ToastType.success,
        }),
      );
    }
  };

  const handleDeleteBlock = (block: PageBlockItem) => {
    Alert.alert('Delete Block', `Delete "${block.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(
            mutatePageBlock({
              slug,
              projectId,
              pageId,
              method: HttpMethod.delete,
              blockId: block.id,
            }),
          );
        },
      },
    ]);
  };

  const handleConvertBlock = async (block: PageBlockItem) => {
    if (!slug) return;
    const res = await dispatch(convertBlockToIssue({ slug, projectId, pageId, blockId: block.id }));
    if (convertBlockToIssue.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Block converted to issue', type: ToastType.success }));
    }
  };

  const handleDeletePage = () => {
    Alert.alert('Delete Page', 'Are you sure you want to delete this page?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(deletePage({ slug, projectId, pageId }));
          if (deletePage.fulfilled.match(res)) {
            navigation.goBack();
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title={pageTitle}
        onLeftPress={() => {
          handleSaveMeta();
          navigation.goBack();
        }}
        actions={
          <View style={styles.headerActions}>
            {canEdit ? (
              <TouchableOpacity
                onPress={() =>
                  slug &&
                  page &&
                  dispatch(
                    toggleFavoritePage({
                      slug,
                      projectId,
                      pageId,
                      isFavorite: !page.is_favorite,
                    }),
                  )
                }
                style={styles.iconBtn}>
                <Star
                  size={20}
                  color={page?.is_favorite ? '#F59E0B' : theme.primaryTextColor}
                  fill={page?.is_favorite ? '#F59E0B' : 'none'}
                />
              </TouchableOpacity>
            ) : null}
            {canEdit ? (
              <TouchableOpacity onPress={handleToggleLock} style={styles.iconBtn}>
                {isLocked ? (
                  <Lock size={19} color={theme.primaryColour} />
                ) : (
                  <Unlock size={19} color={theme.primaryTextColor} />
                )}
              </TouchableOpacity>
            ) : null}
            {canEdit ? (
              <TouchableOpacity onPress={handleDeletePage} style={styles.iconBtn}>
                <Trash2 size={19} color={theme.textErrorColor} />
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      {canEdit ? (
        <View
          style={[
            styles.toolbar,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderBottomColor: theme.borderSubtle01Color,
            },
          ]}>
          <TouchableOpacity
            onPress={() => setShowLabelsModal(true)}
            style={[styles.toolChip, { borderColor: theme.borderSubtle01Color }]}>
            <Tag size={14} color={theme.primaryTextColor} />
            <CustomText variant="XSmall">Labels ({page?.labels?.length || 0})</CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowColors(v => !v)}
            style={[styles.toolChip, { borderColor: theme.borderSubtle01Color }]}>
            <View style={[styles.colorDot, { backgroundColor: selectedColor }]} />
            <Palette size={14} color={theme.primaryTextColor} />
            <CustomText variant="XSmall">Color</CustomText>
          </TouchableOpacity>
        </View>
      ) : null}

      {showColors ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.colorStrip}
          contentContainerStyle={styles.colorStripContent}>
          {PAGE_COLORS.map(hex => (
            <TouchableOpacity
              key={hex}
              onPress={() => {
                setSelectedColor(hex);
                handleSaveMeta(hex);
                setShowColors(false);
              }}
              style={[
                styles.colorSwatch,
                {
                  backgroundColor: hex,
                  borderWidth: selectedColor === hex ? 3 : 0,
                  borderColor: theme.primaryTextColor,
                },
              ]}
            />
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.titleInputBox}>
        <TextInput
          value={pageTitle}
          onChangeText={setPageTitle}
          onEndEditing={() => handleSaveMeta()}
          editable={canEdit && !isLocked}
          placeholder="Page title"
          placeholderTextColor={theme.placeholderTextColor}
          style={[styles.titleInput, { color: theme.primaryTextColor }]}
        />
        {isLocked ? (
          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            This page is locked for editing
          </CustomText>
        ) : null}
      </View>

      {blocksStatus === StateEnum.loading && blocks.length === 0 ? (
        <ShimmerCardList count={4} />
      ) : (
        <FlatList
          data={blocks}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              title="No page blocks yet"
              description="Break down this page into structured blocks."
              actionLabel={canEdit && !isLocked ? 'Add Block' : undefined}
              onActionPress={() => openBlockEditor()}
            />
          }
          renderItem={({ item, index }) => (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => openBlockEditor(item)}
              style={[
                styles.blockCard,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <View style={styles.blockHeader}>
                <View style={styles.blockTitleWrap}>
                  {item.issue ? (
                    <View
                      style={[
                        styles.issueBadge,
                        { backgroundColor: theme.primaryBackgroundSelectedColour },
                      ]}>
                      <CustomText variant="XSmall" weight="Semibold" color={theme.primaryColour}>
                        {currentProject?.identifier || 'ISSUE'}-{index + 1}
                      </CustomText>
                    </View>
                  ) : null}
                  <CustomText variant="Medium" weight="Semibold" style={styles.blockTitle}>
                    {item.name}
                  </CustomText>
                </View>

                {canEdit && !isLocked ? (
                  <View style={styles.blockActions}>
                    {!item.issue ? (
                      <TouchableOpacity
                        onPress={() => handleConvertBlock(item)}
                        style={styles.iconBtn}>
                        <ArrowUpRight size={17} color={theme.primaryColour} />
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity onPress={() => handleDeleteBlock(item)} style={styles.iconBtn}>
                      <Trash2 size={16} color={theme.placeholderTextColor} />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              {item.description_stripped || item.description_html ? (
                <CustomText
                  variant="Small"
                  color={theme.secondaryTextColor}
                  numberOfLines={4}>
                  {item.description_stripped || stripHtml(item.description_html || '')}
                </CustomText>
              ) : null}
            </TouchableOpacity>
          )}
        />
      )}

      {canEdit && !isLocked ? (
        <TouchableOpacity
          onPress={() => openBlockEditor()}
          style={[styles.fab, { backgroundColor: theme.primaryColour }]}>
          <Plus size={22} color="#FFFFFF" />
        </TouchableOpacity>
      ) : null}

      {/* Block Editor Modal */}
      <Modal
        visible={blockModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setBlockModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: theme.primaryBackgroundDefaultColor },
            ]}>
            <CustomText variant="H6" weight="Semibold">
              {editingBlock ? 'Edit Block' : 'Add Block'}
            </CustomText>

            <FormInput
              control={control}
              name="name"
              label="Block Title"
              required
              placeholder="Enter block title"
            />
            <FormInput
              control={control}
              name="description"
              label="Description"
              placeholder="Write details..."
              multiline
              numberOfLines={4}
            />

            <View style={styles.modalButtons}>
              <CustomButton
                text="Cancel"
                filled={false}
                style={styles.modalBtn}
                onPress={() => setBlockModalVisible(false)}
              />
              <CustomButton
                text={editingBlock ? 'Update' : 'Add Block'}
                loading={isSubmitting}
                style={styles.modalBtn}
                onPress={handleSubmit(onSaveBlock)}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Labels Picker Modal */}
      <Modal
        visible={showLabelsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLabelsModal(false)}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: theme.primaryBackgroundDefaultColor },
            ]}>
            <CustomText variant="H6" weight="Semibold">
              Page Labels
            </CustomText>
            <ScrollView style={styles.labelList}>
              {projectLabels.map(lbl => {
                const selected = page?.labels?.includes(lbl.id);
                return (
                  <TouchableOpacity
                    key={lbl.id}
                    onPress={() => handleToggleLabel(lbl.id)}
                    style={[
                      styles.labelRow,
                      {
                        backgroundColor: selected
                          ? theme.primaryBackgroundSelectedColour
                          : 'transparent',
                      },
                    ]}>
                    <View
                      style={[
                        styles.colorDot,
                        { backgroundColor: lbl.color || theme.primaryColour },
                      ]}
                    />
                    <CustomText variant="Medium" style={styles.labelName}>
                      {lbl.name}
                    </CustomText>
                    {selected ? (
                      <CustomText variant="Small" color={theme.primaryColour}>
                        Selected
                      </CustomText>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <CustomButton text="Done" onPress={() => setShowLabelsModal(false)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: { padding: 4 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
  colorStrip: { maxHeight: 54 },
  colorStripContent: { paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  colorSwatch: { width: 28, height: 28, borderRadius: 14, marginRight: 10 },
  titleInputBox: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, gap: 4 },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    paddingVertical: 4,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  padded: { padding: 16 },
  listContent: { padding: 16, paddingBottom: 90, gap: 12 },
  blockCard: { padding: 16, borderRadius: 8, borderWidth: 1, gap: 8 },
  blockHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  blockTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  issueBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  blockTitle: { flex: 1 },
  blockActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 14,
    maxHeight: '80%',
  },
  modalButtons: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1 },
  labelList: { maxHeight: 280 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  labelName: { flex: 1 },
});
