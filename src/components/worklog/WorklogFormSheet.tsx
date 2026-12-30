import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import {
  CalendarFold,
  Check,
  FolderKanban,
  Layers,
  Search,
  Shapes,
  X,
} from 'lucide-react-native';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { searchProjectIssues } from '../../store/slices/issuesSlice';
import { fetchProjects } from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import {
  createWorklog,
  updateWorklog,
} from '../../store/slices/worklogSlice';
import { ToastType } from '../../types/enums';
import type { IssueItem, WorklogItem } from '../../types/models';
import { stripHtml, wrapHtml } from '../../utils/htmlUtils';
import { toIsoDateOnly } from '../../utils/timeManager';
import {
  WORKLOG_TYPE_CHOICES,
  countWorklogWords,
  extractWorklogDescriptionText,
  formatWorklogDate,
  getWorklogTypeMeta,
  validateWorklogDescription,
} from '../../utils/worklogHelper';
import { AppBottomSheet } from '../AppBottomSheet';
import { CustomButton } from '../CustomButton';
import { CustomText } from '../CustomText';
import { StateGroupIcon } from '../StateAndPriorityIcons';

type PickerMode = 'type' | 'project' | 'issue' | 'date' | null;

interface WorklogFormSheetProps {
  visible: boolean;
  onClose: () => void;
  worklog?: WorklogItem | null;
  lockedProjectId?: string;
  lockedIssueId?: string;
  onSuccess?: (worklog: WorklogItem) => void;
}

export const WorklogFormSheet: React.FC<WorklogFormSheetProps> = ({
  visible,
  onClose,
  worklog,
  lockedProjectId,
  lockedIssueId,
  onSuccess,
}) => {
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const projects = useAppSelector(s => s.projects.projects);
  const searchIssuesResults = useAppSelector(s => s.issues.searchIssuesResults);

  const isUpdate = Boolean(worklog?.id);
  const isTicketScoped = Boolean(lockedProjectId && lockedIssueId);
  const todayStr = useMemo(() => toIsoDateOnly(new Date()), []);

  const [worklogType, setWorklogType] = useState('');
  const [hoursStr, setHoursStr] = useState('');
  const [minutesStr, setMinutesStr] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [issueId, setIssueId] = useState<string>('');
  const [selectedIssueLabel, setSelectedIssueLabel] = useState<string>('');
  const [selectedIssueColor, setSelectedIssueColor] = useState<string>('');
  const [date, setDate] = useState(todayStr);

  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<PickerMode>(null);

  const [projectQuery, setProjectQuery] = useState('');
  const [issueQuery, setIssueQuery] = useState('');
  const [issueSearching, setIssueSearching] = useState(false);

  // Hydrate form whenever opened
  useEffect(() => {
    if (!visible) {
      return;
    }
    setSubmitted(false);
    setSaving(false);
    setPicker(null);
    setProjectQuery('');
    setIssueQuery('');

    if (worklog) {
      setWorklogType(worklog.worklog_type || '');
      setHoursStr(
        worklog.hours !== undefined && worklog.hours !== null
          ? String(worklog.hours)
          : '',
      );
      setMinutesStr(
        worklog.minutes !== undefined && worklog.minutes !== null
          ? String(worklog.minutes)
          : '',
      );
      setDescription(
        extractWorklogDescriptionText(worklog.description) ||
          worklog.title ||
          '',
      );
      setProjectId(lockedProjectId || worklog.project || '');
      setIssueId(lockedIssueId || worklog.issue || '');
      const existingLabel = [worklog.issue_identifier, worklog.issue_name]
        .filter(Boolean)
        .join(' · ');
      setSelectedIssueLabel(existingLabel);
      setSelectedIssueColor('');
      setDate(worklog.date ? String(worklog.date).slice(0, 10) : todayStr);
    } else {
      setWorklogType('');
      setHoursStr('');
      setMinutesStr('');
      setDescription('');
      setProjectId(lockedProjectId || '');
      setIssueId(lockedIssueId || '');
      setSelectedIssueLabel('');
      setSelectedIssueColor('');
      setDate(todayStr);
    }

    if (slug && projects.length === 0 && !isTicketScoped) {
      dispatch(fetchProjects({ slug }));
    }
  }, [
    visible,
    worklog,
    lockedProjectId,
    lockedIssueId,
    isTicketScoped,
    slug,
    projects.length,
    todayStr,
    dispatch,
  ]);

  // Search issues when issue picker opens
  useEffect(() => {
    if (picker !== 'issue' || !slug || !projectId) {
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setIssueSearching(true);
      try {
        await dispatch(
          searchProjectIssues({
            slug,
            projectId,
            query: issueQuery.trim(),
          }),
        );
      } finally {
        if (active) {
          setIssueSearching(false);
        }
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [picker, slug, projectId, issueQuery, dispatch]);

  const parsedHours = hoursStr === '' ? 0 : Math.max(0, Number(hoursStr) || 0);
  const parsedMinutes =
    minutesStr === '' ? 0 : Math.max(0, Number(minutesStr) || 0);

  const typeError =
    submitted && !worklogType ? 'Worklog type is required' : null;
  const timeError =
    submitted && parsedHours <= 0 && parsedMinutes <= 0
      ? 'Total working time is required'
      : submitted && parsedMinutes > 59
      ? 'Minutes must be between 0 and 59'
      : null;
  const descError = submitted
    ? validateWorklogDescription(description, isTicketScoped ? 1000 : undefined)
    : null;
  const dateError = submitted && !date ? 'Date is required' : null;

  const wordCount = countWorklogWords(description);
  const selectedTypeMeta = worklogType ? getWorklogTypeMeta(worklogType) : null;
  const SelectedTypeIcon = selectedTypeMeta?.icon ?? Shapes;

  const selectedProject = useMemo(
    () => projects.find(p => p.id === projectId),
    [projects, projectId],
  );

  const visibleTypeChoices = useMemo(
    () =>
      WORKLOG_TYPE_CHOICES.filter(
        choice => !choice.hidden || choice.key === worklogType,
      ),
    [worklogType],
  );

  const filteredProjects = useMemo(() => {
    const q = projectQuery.trim().toLowerCase();
    if (!q) {
      return projects;
    }
    return projects.filter(p => p.name.toLowerCase().includes(q));
  }, [projects, projectQuery]);

  const handleHoursChange = (val: string) => {
    const digits = val.replace(/[^0-9]/g, '');
    setHoursStr(digits);
  };

  const handleMinutesChange = (val: string) => {
    const digits = val.replace(/[^0-9]/g, '');
    if (digits === '') {
      setMinutesStr('');
      return;
    }
    const num = Number(digits);
    setMinutesStr(num > 59 ? '59' : digits);
  };

  const handleSave = async () => {
    setSubmitted(true);
    if (!slug) {
      return;
    }
    const nextDescErr = validateWorklogDescription(
      description,
      isTicketScoped ? 1000 : undefined,
    );
    const hasTime = parsedHours > 0 || parsedMinutes > 0;
    if (
      !worklogType ||
      !hasTime ||
      parsedMinutes > 59 ||
      nextDescErr ||
      !date
    ) {
      return;
    }

    setSaving(true);
    try {
      const htmlDesc = wrapHtml(description);
      const plainTitle = stripHtml(htmlDesc);
      const effectiveProject = lockedProjectId || projectId || undefined;
      const effectiveIssue = lockedIssueId || issueId || undefined;

      const payload: Partial<WorklogItem> = {
        worklog_type: worklogType,
        hours: parsedHours,
        minutes: parsedMinutes,
        description: htmlDesc,
        title: plainTitle,
        date,
        ...(effectiveProject ? { project: effectiveProject } : { project: null }),
        ...(effectiveIssue ? { issue: effectiveIssue } : { issue: null }),
      };

      let saved: WorklogItem;
      if (isUpdate && worklog?.id) {
        saved = await dispatch(
          updateWorklog({
            slug,
            worklogId: worklog.id,
            data: payload,
            previous: worklog,
          }),
        ).unwrap();
        dispatch(
          showToast({
            message: 'Worklog updated successfully',
            type: ToastType.success,
          }),
        );
      } else {
        saved = await dispatch(
          createWorklog({
            slug,
            data: payload,
          }),
        ).unwrap();
        dispatch(
          showToast({
            message: 'Worklog created successfully',
            type: ToastType.success,
          }),
        );
      }
      onSuccess?.(saved);
      onClose();
    } catch (err: any) {
      dispatch(
        showToast({
          message:
            typeof err === 'string' && err
              ? err
              : 'Something went wrong',
          type: ToastType.failure,
        }),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AppBottomSheet
        visible={visible && picker === null}
        onClose={onClose}
        title={isUpdate ? 'Update Worklog' : 'Create Worklog'}
        snapPoints={['90%']}>
        {/* Worklog Type & Date Row */}
        <View style={styles.chipRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setPicker('type')}
            style={[
              styles.chip,
              {
                borderColor: typeError
                  ? theme.textErrorColor
                  : theme.borderSubtle01Color,
                backgroundColor: theme.secondaryBackgroundDefaultColor,
              },
            ]}>
            <SelectedTypeIcon
              size={14}
              color={selectedTypeMeta?.color ?? theme.tertiaryTextColor}
            />
            <CustomText
              variant="XSmall"
              weight="Medium"
              color={
                worklogType
                  ? theme.primaryTextColor
                  : theme.placeholderTextColor
              }
              numberOfLines={1}>
              {selectedTypeMeta?.title ?? 'Select Type'}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setPicker('date')}
            style={[
              styles.chip,
              {
                borderColor: dateError
                  ? theme.textErrorColor
                  : theme.borderSubtle01Color,
                backgroundColor: theme.secondaryBackgroundDefaultColor,
              },
            ]}>
            <CalendarFold size={14} color={theme.tertiaryTextColor} />
            <CustomText
              variant="XSmall"
              weight="Medium"
              color={theme.primaryTextColor}>
              {formatWorklogDate(date)}
            </CustomText>
          </TouchableOpacity>
        </View>
        {typeError ? (
          <CustomText
            variant="XSmall"
            color={theme.textErrorColor}
            style={styles.errorText}>
            {typeError}
          </CustomText>
        ) : null}

        {/* Total Time Inputs */}
        <CustomText
          variant="XSmall"
          weight="Semibold"
          color={theme.secondaryTextColor}
          style={styles.fieldLabel}>
          Total working time *
        </CustomText>
        <View
          style={[
            styles.timeContainer,
            {
              borderColor: timeError
                ? theme.textErrorColor
                : theme.borderSubtle01Color,
              backgroundColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <View style={styles.timeHalf}>
            <TextInput
              value={hoursStr}
              onChangeText={handleHoursChange}
              placeholder="0"
              placeholderTextColor={theme.placeholderTextColor}
              keyboardType="number-pad"
              accessibilityLabel="Hours"
              style={[styles.timeInput, { color: theme.primaryTextColor }]}
            />
            <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
              Hours
            </CustomText>
          </View>
          <View
            style={[
              styles.timeDivider,
              { backgroundColor: theme.borderSubtle01Color },
            ]}
          />
          <View style={styles.timeHalf}>
            <TextInput
              value={minutesStr}
              onChangeText={handleMinutesChange}
              placeholder="0"
              placeholderTextColor={theme.placeholderTextColor}
              keyboardType="number-pad"
              maxLength={2}
              accessibilityLabel="Minutes"
              style={[styles.timeInput, { color: theme.primaryTextColor }]}
            />
            <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
              Minutes
            </CustomText>
          </View>
        </View>
        {timeError ? (
          <CustomText
            variant="XSmall"
            color={theme.textErrorColor}
            style={styles.errorText}>
            {timeError}
          </CustomText>
        ) : null}

        {/* Description */}
        <View style={styles.descHeader}>
          <CustomText
            variant="XSmall"
            weight="Semibold"
            color={theme.secondaryTextColor}>
            Description *
          </CustomText>
          <CustomText
            variant="XSmall"
            color={
              wordCount >= 5
                ? theme.tertiaryTextColor
                : submitted
                ? theme.textErrorColor
                : theme.tertiaryTextColor
            }>
            {`${wordCount}/5 words min`}
          </CustomText>
        </View>
        <View
          style={[
            styles.descBox,
            {
              borderColor: descError
                ? theme.textErrorColor
                : theme.borderSubtle01Color,
              backgroundColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            placeholder="Describe what you worked on, key changes, or progress..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.descInput, { color: theme.primaryTextColor }]}
          />
        </View>
        {descError ? (
          <CustomText
            variant="XSmall"
            color={theme.textErrorColor}
            style={styles.errorText}>
            {descError}
          </CustomText>
        ) : null}

        {/* Workspace Mode Properties: Project & Ticket */}
        {!isTicketScoped ? (
          <>
            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={theme.secondaryTextColor}
              style={styles.fieldLabel}>
              Properties
            </CustomText>
            <View style={styles.chipRow}>
              <View
                style={[
                  styles.chip,
                  {
                    borderColor: theme.borderSubtle01Color,
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                  },
                ]}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setPicker('project')}
                  style={styles.chipInner}>
                  <FolderKanban size={14} color={theme.tertiaryTextColor} />
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={
                      selectedProject || worklog?.project_name
                        ? theme.primaryTextColor
                        : theme.placeholderTextColor
                    }
                    numberOfLines={1}
                    style={styles.chipText}>
                    {selectedProject?.name ||
                      worklog?.project_details?.name ||
                      worklog?.project_name ||
                      'Project'}
                  </CustomText>
                </TouchableOpacity>
                {projectId ? (
                  <TouchableOpacity
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    onPress={() => {
                      setProjectId('');
                      setIssueId('');
                      setSelectedIssueLabel('');
                    }}>
                    <X size={13} color={theme.tertiaryTextColor} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {projectId ? (
                <View
                  style={[
                    styles.chip,
                    {
                      borderColor: theme.borderSubtle01Color,
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                    },
                  ]}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setPicker('issue')}
                    style={styles.chipInner}>
                    {selectedIssueColor ? (
                      <View
                        style={[
                          styles.issueDot,
                          { backgroundColor: selectedIssueColor },
                        ]}
                      />
                    ) : (
                      <Layers size={14} color={theme.tertiaryTextColor} />
                    )}
                    <CustomText
                      variant="XSmall"
                      weight="Medium"
                      color={
                        issueId
                          ? theme.primaryTextColor
                          : theme.placeholderTextColor
                      }
                      numberOfLines={1}
                      style={styles.chipText}>
                      {selectedIssueLabel || 'Add Ticket'}
                    </CustomText>
                  </TouchableOpacity>
                  {issueId ? (
                    <TouchableOpacity
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      onPress={() => {
                        setIssueId('');
                        setSelectedIssueLabel('');
                        setSelectedIssueColor('');
                      }}>
                      <X size={13} color={theme.tertiaryTextColor} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {/* Footer Buttons */}
        <View style={styles.footerRow}>
          <CustomButton
            text={isTicketScoped ? 'Cancel' : 'Discard'}
            filled={false}
            borderColor={theme.borderSubtle01Color}
            textColor={theme.primaryTextColor}
            onPress={onClose}
            style={styles.footerBtn}
          />
          <CustomButton
            text={saving ? 'Saving...' : isUpdate ? 'Update' : 'Save'}
            loading={saving}
            onPress={handleSave}
            style={styles.footerBtn}
          />
        </View>
      </AppBottomSheet>

      {/* Worklog Type Picker */}
      <AppBottomSheet
        visible={visible && picker === 'type'}
        onClose={() => setPicker(null)}
        title="Worklog Type"
        snapPoints={['60%']}>
        {visibleTypeChoices.map(choice => {
          const Icon = choice.icon;
          const active = worklogType === choice.key;
          return (
            <TouchableOpacity
              key={choice.key}
              onPress={() => {
                setWorklogType(choice.key);
                setPicker(null);
              }}
              style={[
                styles.pickerRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.pickerLeft}>
                <Icon size={17} color={choice.color} />
                <CustomText
                  variant="Small"
                  weight={active ? 'Semibold' : 'Regular'}>
                  {choice.title}
                </CustomText>
              </View>
              {active ? (
                <Check size={17} color={theme.primaryColour} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Project Picker */}
      <AppBottomSheet
        visible={visible && picker === 'project'}
        onClose={() => setPicker(null)}
        title="Select Project"
        snapPoints={['65%']}>
        <View
          style={[
            styles.searchBox,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <Search size={15} color={theme.tertiaryTextColor} />
          <TextInput
            value={projectQuery}
            onChangeText={setProjectQuery}
            placeholder="Search projects..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.searchInput, { color: theme.primaryTextColor }]}
          />
          {projectQuery ? (
            <TouchableOpacity onPress={() => setProjectQuery('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
        {filteredProjects.length === 0 ? (
          <View style={styles.emptyBox}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No matches found
            </CustomText>
          </View>
        ) : (
          filteredProjects.map(proj => {
            const active = projectId === proj.id;
            return (
              <TouchableOpacity
                key={proj.id}
                onPress={() => {
                  if (proj.id !== projectId) {
                    setIssueId('');
                    setSelectedIssueLabel('');
                    setSelectedIssueColor('');
                  }
                  setProjectId(proj.id);
                  setPicker(null);
                }}
                style={[
                  styles.pickerRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.pickerLeft}>
                  <FolderKanban size={16} color={theme.primaryColour} />
                  <CustomText
                    variant="Small"
                    weight={active ? 'Semibold' : 'Regular'}
                    numberOfLines={1}>
                    {proj.name}
                  </CustomText>
                </View>
                {active ? (
                  <Check size={17} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Ticket Picker */}
      <AppBottomSheet
        visible={visible && picker === 'issue'}
        onClose={() => setPicker(null)}
        title="Select Ticket"
        snapPoints={['70%']}>
        <View
          style={[
            styles.searchBox,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <Search size={15} color={theme.tertiaryTextColor} />
          <TextInput
            value={issueQuery}
            onChangeText={setIssueQuery}
            placeholder="Search tickets..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.searchInput, { color: theme.primaryTextColor }]}
          />
          {issueQuery ? (
            <TouchableOpacity onPress={() => setIssueQuery('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
        {issueSearching ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator size="small" color={theme.primaryColour} />
          </View>
        ) : searchIssuesResults.length === 0 ? (
          <View style={styles.emptyBox}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No matching tickets found
            </CustomText>
          </View>
        ) : (
          searchIssuesResults.map((item: IssueItem) => {
            const active = issueId === item.id;
            const projIdent =
              item.project_detail?.identifier ||
              selectedProject?.identifier ||
              'TICKET';
            const issueKey = item.sequence_id
              ? `${projIdent}-${item.sequence_id}`
              : '';
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  setIssueId(item.id);
                  setSelectedIssueLabel(
                    [issueKey, item.name].filter(Boolean).join(' · '),
                  );
                  setSelectedIssueColor(item.state_detail?.color || '');
                  setPicker(null);
                }}
                style={[
                  styles.pickerRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={[styles.pickerLeft, styles.issueLeft]}>
                  <StateGroupIcon
                    group={item.state_detail?.group ?? 'backlog'}
                    color={item.state_detail?.color}
                    size={15}
                  />
                  <View style={styles.issueTextCol}>
                    {issueKey ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.tertiaryTextColor}>
                        {issueKey}
                      </CustomText>
                    ) : null}
                    <CustomText
                      variant="Small"
                      weight={active ? 'Semibold' : 'Regular'}
                      numberOfLines={1}>
                      {item.name}
                    </CustomText>
                  </View>
                </View>
                {active ? (
                  <Check size={17} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Date Picker (maxDate = today matching timely-fronted) */}
      <AppBottomSheet
        visible={visible && picker === 'date'}
        onClose={() => setPicker(null)}
        title="Log Date"
        snapPoints={['60%']}>
        <Calendar
          current={date || todayStr}
          maxDate={todayStr}
          markedDates={
            date
              ? {
                  [date]: {
                    selected: true,
                    selectedColor: theme.primaryColour,
                  },
                }
              : undefined
          }
          onDayPress={day => {
            setDate(day.dateString);
            setPicker(null);
          }}
          theme={{
            backgroundColor: theme.primaryBackgroundDefaultColor,
            calendarBackground: theme.primaryBackgroundDefaultColor,
            textSectionTitleColor: theme.placeholderTextColor,
            dayTextColor: theme.primaryTextColor,
            todayTextColor: theme.primaryColour,
            monthTextColor: theme.primaryTextColor,
            arrowColor: theme.primaryColour,
            textDisabledColor: theme.borderStrong01Color,
          }}
        />
      </AppBottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    maxWidth: '100%',
  },
  chipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  chipText: {
    flexShrink: 1,
    maxWidth: 180,
  },
  issueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  fieldLabel: {
    marginTop: 10,
    marginBottom: 6,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    height: 46,
  },
  timeHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 6,
  },
  timeInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  timeDivider: {
    width: 1,
    height: 24,
  },
  descHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  descBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 118,
  },
  descInput: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 98,
    paddingVertical: 0,
  },
  errorText: {
    marginTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  footerBtn: {
    flex: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  issueLeft: {
    flex: 1,
    marginRight: 8,
  },
  issueTextCol: {
    flex: 1,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
});
