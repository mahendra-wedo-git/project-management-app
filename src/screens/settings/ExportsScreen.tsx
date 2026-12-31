import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson2,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Square,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getBaseApi } from '../../api/endpoints';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchProjects } from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import {
  createWorkspaceExport,
  fetchWorkspaceExports,
  type WorkspaceExportItem,
  type WorkspaceExportListResponse,
} from '../../store/slices/workspaceSlice';
import { ToastType } from '../../types/enums';
import {
  canViewWorkspaceSettings,
  resolveRoleLevel,
} from '../../utils/permissions';
import { BorderRadius, BorderWidth, Spacing } from '../../theme/tokens';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ShimmerCardList } from '../../components/ShimmerLoader';

type Props = NativeStackScreenProps<RootStackParamList, 'Exports'>;

type ExportProvider = 'csv' | 'xlsx' | 'json';

const PER_PAGE = 10;
const INITIAL_CURSOR = '10:0:0';

const EXPORTERS_LIST: Array<{
  provider: ExportProvider;
  title: string;
  label: string;
  description: string;
}> = [
  {
    provider: 'csv',
    title: 'CSV',
    label: 'CSV',
    description: 'Export tickets to a CSV file.',
  },
  {
    provider: 'xlsx',
    title: 'Excel',
    label: 'Excel',
    description: 'Export tickets to a Excel file.',
  },
  {
    provider: 'json',
    title: 'JSON',
    label: 'JSON',
    description: 'Export tickets to a JSON file.',
  },
];

function getProviderLabel(provider: string): string {
  if (provider === 'csv') return 'CSV';
  if (provider === 'xlsx' || provider === 'excel') return 'Excel';
  if (provider === 'json') return 'JSON';
  return String(provider || '').toUpperCase();
}

function formatExportDate(dateStr?: string | null): string {
  if (!dateStr) return '--';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function isExportUnexpired(inputDateString?: string | null): boolean {
  if (!inputDateString) return false;
  const expiryDate = new Date(inputDateString);
  if (Number.isNaN(expiryDate.getTime())) return false;
  expiryDate.setDate(expiryDate.getDate() + 7);
  return expiryDate > new Date();
}

function getStatusColors(status: string): { bg: string; fg: string } {
  switch (status) {
    case 'completed':
      return { bg: 'rgba(34, 197, 94, 0.16)', fg: '#22C55E' };
    case 'processing':
      return { bg: 'rgba(234, 179, 8, 0.16)', fg: '#EAB308' };
    case 'failed':
      return { bg: 'rgba(239, 68, 68, 0.16)', fg: '#EF4444' };
    case 'expired':
      return { bg: 'rgba(249, 115, 22, 0.16)', fg: '#F97316' };
    default:
      return { bg: 'rgba(148, 163, 184, 0.16)', fg: '#94A3B8' };
  }
}

export const ExportsScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const role = useAppSelector(s => s.workspace.role);
  const rawRole = useAppSelector(s => s.workspace.rawRole);
  const projects = useAppSelector(s => s.projects.projects);

  // Matches timely-fronted: exports/page.tsx (ADMIN or MANAGER)
  const hasWorkspaceExportAccess = canViewWorkspaceSettings(
    resolveRoleLevel(rawRole, role),
    'export',
  );

  const [cursor, setCursor] = useState<string>(INITIAL_CURSOR);
  const [exportsData, setExportsData] =
    useState<WorkspaceExportListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Export modal state (matches timely-fronted Exporter component)
  const [activeProvider, setActiveProvider] = useState<ExportProvider | null>(
    null,
  );
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [multiple, setMultiple] = useState(false);
  const [exporting, setExporting] = useState(false);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const availableProjects = useMemo(
    () => projects.filter(p => p?.id),
    [projects],
  );
  const hasProjects = availableProjects.length > 0;

  const loadExports = useCallback(
    async (opts?: { isRefresh?: boolean; silent?: boolean }) => {
      if (!slug || !hasWorkspaceExportAccess) {
        setLoading(false);
        return;
      }
      if (opts?.isRefresh) {
        setRefreshing(true);
      } else if (!opts?.silent) {
        setLoading(true);
      }
      if (!opts?.silent) {
        setError(null);
      }
      try {
        const res = await dispatch(
          fetchWorkspaceExports({ slug, cursor, perPage: PER_PAGE }),
        ).unwrap();
        setExportsData(res);
      } catch (err) {
        if (!opts?.silent) {
          setError(String(err ?? 'Failed to load exports'));
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dispatch, slug, cursor, hasWorkspaceExportAccess],
  );

  useEffect(() => {
    if (slug && projects.length === 0) {
      dispatch(fetchProjects({ slug }));
    }
  }, [dispatch, slug, projects.length]);

  useEffect(() => {
    loadExports();
  }, [loadExports]);

  // Auto-poll every 3s while any export is processing (matches timely-fronted guide.tsx)
  useEffect(() => {
    const hasProcessing = Boolean(
      exportsData?.results?.some(item => item.status === 'processing'),
    );
    if (!hasProcessing) {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    pollTimerRef.current = setInterval(() => {
      loadExports({ silent: true });
    }, 3000);

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [exportsData, loadExports]);

  const openExportModal = (provider: ExportProvider) => {
    setActiveProvider(provider);
    setSelectedProjectIds([]);
    setMultiple(false);
  };

  const closeExportModal = () => {
    if (exporting) return;
    setActiveProvider(null);
  };

  const toggleProjectId = (projectId: string) => {
    setSelectedProjectIds(prev =>
      prev.includes(projectId)
        ? prev.filter(id => id !== projectId)
        : [...prev, projectId],
    );
  };

  const handleSubmitExport = async () => {
    if (!slug || !activeProvider || exporting) return;
    setExporting(true);
    try {
      await dispatch(
        createWorkspaceExport({
          slug,
          provider: activeProvider,
          project: selectedProjectIds,
          multiple,
        }),
      ).unwrap();

      const label = getProviderLabel(activeProvider);
      setActiveProvider(null);
      setCursor(INITIAL_CURSOR);
      await loadExports({ isRefresh: true });
      dispatch(
        showToast({
          message: `You will be able to download the exported ${label} from the previous export.`,
          type: ToastType.success,
        }),
      );
    } catch {
      dispatch(
        showToast({
          message: 'Export was unsuccessful. Please try again.',
          type: ToastType.failure,
        }),
      );
    } finally {
      setExporting(false);
    }
  };

  const handleDownload = async (item: WorkspaceExportItem) => {
    if (!item.url) return;
    const url = /^https?:\/\//i.test(item.url)
      ? item.url
      : `${getBaseApi()}${item.url}`;
    try {
      await Linking.openURL(url);
    } catch {
      dispatch(
        showToast({
          message: 'Unable to open download link.',
          type: ToastType.failure,
        }),
      );
    }
  };

  const renderProviderIcon = (provider: ExportProvider) => {
    if (provider === 'csv') {
      return <FileText size={20} color="#22C55E" />;
    }
    if (provider === 'xlsx') {
      return <FileSpreadsheet size={20} color="#16A34A" />;
    }
    return <FileJson2 size={20} color="#F59E0B" />;
  };

  const exportRows = exportsData?.results ?? [];

  if (!hasWorkspaceExportAccess) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[
          styles.safe,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <CustomAppBar title="Exports" onLeftPress={() => navigation.goBack()} />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to access workspace exports."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar title="Exports" onLeftPress={() => navigation.goBack()} />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadExports({ isRefresh: true })}
            tintColor={theme.primaryColour}
          />
        }>
        <CustomText
          variant="Small"
          color={theme.secondaryTextColor}
          style={styles.description}>
          Export your project data in various formats and access your export
          history with download links.
        </CustomText>

        {/* Format cards (matches EXPORTERS_LIST in timely-fronted) */}
        <View style={styles.exportersWrap}>
          {EXPORTERS_LIST.map((service, idx) => (
            <AnimatedListItem
              key={service.provider}
              index={idx}
              staggerMs={42}
              translateY={12}>
              <View
                style={[
                  styles.exporterCard,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: theme.primaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  {renderProviderIcon(service.provider)}
                </View>
                <View style={styles.exporterInfo}>
                  <CustomText variant="Medium" weight="Semibold">
                    {service.title}
                  </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.secondaryTextColor}>
                    {service.description}
                  </CustomText>
                </View>
                {hasWorkspaceExportAccess ? (
                  <CustomButton
                    text="Export"
                    size="sm"
                    disabled={!hasProjects}
                    onPress={() => openExportModal(service.provider)}
                    style={styles.exportBtn}
                  />
                ) : null}
              </View>
            </AnimatedListItem>
          ))}
        </View>

        {/* Previous Exports section */}
        {hasWorkspaceExportAccess ? (
          <View style={styles.historySection}>
            <View
              style={[
                styles.historyHeader,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.historyTitleRow}>
                <CustomText variant="H6" weight="Semibold">
                  Previous exports
                </CustomText>
                <AnimatedScalePressable
                  scaleTo={0.94}
                  onPress={() => loadExports({ isRefresh: true })}
                  disabled={refreshing}
                  style={[
                    styles.refreshChip,
                    { backgroundColor: theme.secondaryBackgroundDefaultColor },
                  ]}>
                  <RefreshCw size={12} color={theme.secondaryTextColor} />
                  <CustomText
                    variant="XSmall"
                    color={theme.secondaryTextColor}>
                    {refreshing ? 'Refreshing...' : 'Refresh status'}
                  </CustomText>
                </AnimatedScalePressable>
              </View>

              <View style={styles.pagerRow}>
                <AnimatedScalePressable
                  scaleTo={0.94}
                  disabled={!exportsData?.prev_page_results}
                  onPress={() =>
                    exportsData?.prev_cursor &&
                    setCursor(exportsData.prev_cursor)
                  }
                  style={[
                    styles.pagerBtn,
                    {
                      borderColor: theme.primaryColour,
                      opacity: exportsData?.prev_page_results ? 1 : 0.45,
                    },
                  ]}>
                  <ChevronLeft size={14} color={theme.primaryColour} />
                  <CustomText variant="XSmall" color={theme.primaryColour}>
                    Prev
                  </CustomText>
                </AnimatedScalePressable>
                <AnimatedScalePressable
                  scaleTo={0.94}
                  disabled={!exportsData?.next_page_results}
                  onPress={() =>
                    exportsData?.next_cursor &&
                    setCursor(exportsData.next_cursor)
                  }
                  style={[
                    styles.pagerBtn,
                    {
                      borderColor: theme.primaryColour,
                      opacity: exportsData?.next_page_results ? 1 : 0.45,
                    },
                  ]}>
                  <CustomText variant="XSmall" color={theme.primaryColour}>
                    Next
                  </CustomText>
                  <ChevronRight size={14} color={theme.primaryColour} />
                </AnimatedScalePressable>
              </View>
            </View>

            {error && exportRows.length === 0 && !loading ? (
              <ErrorState
                message="Failed to load exports. Please try again."
                onRetry={() => loadExports()}
              />
            ) : loading && !exportsData ? (
              <ShimmerCardList count={4} />
            ) : exportRows.length === 0 ? (
              <EmptyState
                title="No exports yet"
                description="Anytime you export, you will also have a copy here for reference."
              />
            ) : (
              <View style={styles.historyList}>
                {exportRows.map((item, idx) => {
                  const statusStyle = getStatusColors(item.status);
                  const unexpired = isExportUnexpired(item.created_at);
                  const canDownload =
                    unexpired && item.status === 'completed' && Boolean(item.url);
                  const initiatedBy =
                    item.initiated_by_detail?.display_name ||
                    [
                      item.initiated_by_detail?.first_name,
                      item.initiated_by_detail?.last_name,
                    ]
                      .filter(Boolean)
                      .join(' ')
                      .trim() ||
                    item.initiated_by_detail?.email ||
                    '';

                  return (
                    <AnimatedListItem
                      key={item.id}
                      index={idx}
                      staggerMs={35}
                      maxStaggerIndex={9}
                      translateY={10}>
                      <View
                        style={[
                          styles.exportRowCard,
                          {
                            backgroundColor: theme.secondaryBackgroundDefaultColor,
                            borderColor: theme.borderSubtle01Color,
                          },
                        ]}>
                        <View style={styles.exportRowInfo}>
                          <View style={styles.exportTitleRow}>
                            <CustomText variant="Medium" weight="Medium">
                              Export to {getProviderLabel(item.provider)}
                            </CustomText>
                            <View
                              style={[
                                styles.statusPill,
                                { backgroundColor: statusStyle.bg },
                              ]}>
                              <CustomText
                                variant="overline"
                                weight="Semibold"
                                overrideColor
                                color={statusStyle.fg}>
                                {refreshing ? 'Refreshing...' : item.status}
                              </CustomText>
                            </View>
                          </View>
                          <CustomText
                            variant="XSmall"
                            color={theme.placeholderTextColor}>
                            {formatExportDate(item.created_at)}
                            {initiatedBy ? `  ·  Exported by ${initiatedBy}` : ''}
                          </CustomText>
                        </View>

                        {!unexpired ? (
                          <CustomText
                            variant="XSmall"
                            weight="Medium"
                            color={theme.textErrorColor}>
                            Expired
                          </CustomText>
                        ) : canDownload ? (
                          <AnimatedScalePressable
                            scaleTo={0.94}
                            onPress={() => handleDownload(item)}
                            style={[
                              styles.downloadBtn,
                              { backgroundColor: theme.primaryColour },
                            ]}>
                            <Download size={14} color="#FFFFFF" />
                            <CustomText
                              variant="XSmall"
                              weight="Semibold"
                              overrideColor
                              color="#FFFFFF">
                              Download
                            </CustomText>
                          </AnimatedScalePressable>
                        ) : null}
                      </View>
                    </AnimatedListItem>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          <View
            style={[
              styles.noAccessBox,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText variant="Small" color={theme.secondaryTextColor}>
              Only workspace Admins and Managers can export workspace data.
            </CustomText>
          </View>
        )}
      </ScrollView>

      {/* Export Configuration Sheet (matches timely-fronted Exporter modal) */}
      <AppBottomSheet
        visible={Boolean(activeProvider)}
        onClose={closeExportModal}
        title={
          activeProvider
            ? `Export to ${getProviderLabel(activeProvider)}`
            : 'Export'
        }
        snapPoints={['68%']}>
        <CustomText
          variant="Small"
          weight="Medium"
          color={theme.secondaryTextColor}
          style={styles.sheetLabel}>
          Projects ({selectedProjectIds.length > 0 ? selectedProjectIds.length : 'All projects'})
        </CustomText>

        <ScrollView
          nestedScrollEnabled
          style={[
            styles.projectList,
            { borderColor: theme.borderSubtle01Color },
          ]}>
          {availableProjects.map(project => {
            const selected = selectedProjectIds.includes(project.id);
            return (
              <AnimatedScalePressable
                key={project.id}
                scaleTo={0.98}
                onPress={() => toggleProjectId(project.id)}
                style={[
                  styles.projectRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.projectInfo}>
                  <CustomText
                    variant="XSmall"
                    color={theme.placeholderTextColor}
                    style={styles.projectIdentifier}>
                    {project.identifier}
                  </CustomText>
                  <CustomText
                    variant="Small"
                    color={theme.primaryTextColor}
                    numberOfLines={1}
                    style={styles.projectName}>
                    {project.name}
                  </CustomText>
                </View>
                {selected ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </AnimatedScalePressable>
            );
          })}
        </ScrollView>

        <AnimatedScalePressable
          scaleTo={0.98}
          onPress={() => setMultiple(prev => !prev)}
          style={styles.checkboxRow}>
          {multiple ? (
            <CheckSquare size={18} color={theme.primaryColour} />
          ) : (
            <Square size={18} color={theme.placeholderTextColor} />
          )}
          <CustomText variant="Small" color={theme.primaryTextColor}>
            Export the data into separate files
          </CustomText>
        </AnimatedScalePressable>

        <View style={styles.sheetFooter}>
          <CustomButton
            text="Cancel"
            variant="neutral-primary"
            onPress={closeExportModal}
            style={styles.footerBtn}
          />
          <CustomButton
            text={exporting ? 'Exporting...' : 'Exports'}
            loading={exporting}
            onPress={handleSubmitExport}
            style={styles.footerBtn}
          />
        </View>
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: Spacing[4],
    paddingBottom: 40,
    gap: Spacing[4],
  },
  description: {
    lineHeight: 20,
  },
  exportersWrap: {
    gap: Spacing[2.5],
  },
  exporterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
    padding: Spacing[3.5],
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.hairline,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exporterInfo: {
    flex: 1,
    gap: 2,
  },
  exportBtn: {
    width: 'auto',
    flexShrink: 0,
    minWidth: 74,
  },
  historySection: {
    marginTop: Spacing[2],
    gap: Spacing[3],
  },
  historyHeader: {
    paddingBottom: Spacing[3],
    borderBottomWidth: BorderWidth.hairline,
    gap: Spacing[2.5],
  },
  historyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing[2],
  },
  refreshChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.sm,
  },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing[2],
  },
  pagerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: BorderWidth.default,
  },
  historyList: {
    gap: Spacing[2.5],
  },
  exportRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing[3],
    padding: Spacing[3.5],
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.hairline,
  },
  exportRowInfo: {
    flex: 1,
    gap: 4,
  },
  exportTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.md,
  },
  noAccessBox: {
    padding: Spacing[4],
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.hairline,
  },
  sheetLabel: {
    marginBottom: Spacing[2],
  },
  projectList: {
    maxHeight: 260,
    borderWidth: BorderWidth.hairline,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    marginBottom: Spacing[3.5],
  },
  projectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2.5],
    borderBottomWidth: BorderWidth.hairline,
  },
  projectInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
    marginRight: 8,
  },
  projectIdentifier: {
    minWidth: 44,
  },
  projectName: {
    flex: 1,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: Spacing[2],
    marginBottom: Spacing[4],
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: Spacing[3],
  },
  footerBtn: {
    flex: 1,
  },
});
