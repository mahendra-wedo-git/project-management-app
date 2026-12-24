import {
  Briefcase,
  CircleEllipsis,
  CodeXml,
  FileCog,
  FlaskConical,
  MessageSquareMore,
  Palette,
  ScanSearch,
  Shapes,
  UserRound,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type {
  WorklogDisplayProperties,
  WorklogItem,
  WorklogSpreadsheetProperty,
  WorklogTimeDisplayMode,
} from '../types/models';
import { stripHtml } from './htmlUtils';
import { SHORT_MONTH_LIST } from './timeManager';

export const WORKLOG_PAGE_SIZE = 20;

export const WORKLOG_ROLE_LEVELS = {
  ADMIN: 45,
  MANAGER: 40,
  TEAM_LEAD: 30,
  EMPLOYEE: 25,
  INTERN: 20,
} as const;

export interface WorklogTypeChoice {
  key: string;
  title: string;
  icon: LucideIcon;
  color: string;
  hidden?: boolean;
}

export const WORKLOG_TYPE_CHOICES: WorklogTypeChoice[] = [
  { key: 'development', title: 'Development', icon: CodeXml, color: '#06B6D4' },
  { key: 'testing', title: 'Testing', icon: FlaskConical, color: '#14B8A6' },
  { key: 'design', title: 'Design', icon: Palette, color: '#EC4899' },
  {
    key: 'r&d',
    title: 'Research & Development',
    icon: FileCog,
    color: '#3B82F6',
  },
  { key: 'client', title: 'Client Meeting', icon: Briefcase, color: '#16A34A' },
  {
    key: 'internal',
    title: 'Internal Meeting',
    icon: UserRound,
    color: '#EAB308',
  },
  {
    key: 'seo_off_page',
    title: 'SEO Off Page',
    icon: ScanSearch,
    color: '#6B7280',
  },
  {
    key: 'other',
    title: 'Other',
    icon: CircleEllipsis,
    color: '#6B7280',
    hidden: true,
  },
  {
    key: 'meeting',
    title: 'Meeting',
    icon: MessageSquareMore,
    color: '#6B7280',
    hidden: true,
  },
];

export const WORKLOG_SPREADSHEET_PROPERTY_LIST: WorklogSpreadsheetProperty[] = [
  'worklog_type',
  'project',
  'issue',
  'total_hours',
  'date',
  'created_at',
  'updated_at',
  'user',
];

export const WORKLOG_SPREADSHEET_DEFAULT_ORDER_BY = '-created_at';

export const WORKLOG_DEFAULT_DISPLAY_PROPERTIES: WorklogDisplayProperties =
  WORKLOG_SPREADSHEET_PROPERTY_LIST.reduce(
    (properties, property) => ({ ...properties, [property]: true }),
    {} as WorklogDisplayProperties,
  );

export interface WorklogPropertyDetail {
  title: string;
  ascendingOrderKey: string;
  ascendingOrderTitle: string;
  descendingOrderKey: string;
  descendingOrderTitle: string;
}

export const WORKLOG_SPREADSHEET_PROPERTY_DETAILS: Record<
  WorklogSpreadsheetProperty,
  WorklogPropertyDetail
> = {
  date: {
    title: 'Date',
    ascendingOrderKey: '-date',
    ascendingOrderTitle: 'New',
    descendingOrderKey: 'date',
    descendingOrderTitle: 'Old',
  },
  project: {
    title: 'Project',
    ascendingOrderKey: 'project__name',
    ascendingOrderTitle: 'A',
    descendingOrderKey: '-project__name',
    descendingOrderTitle: 'Z',
  },
  issue: {
    title: 'Work item',
    ascendingOrderKey: 'issue__name',
    ascendingOrderTitle: 'A',
    descendingOrderKey: '-issue__name',
    descendingOrderTitle: 'Z',
  },
  user: {
    title: 'User',
    ascendingOrderKey: 'created_by__first_name',
    ascendingOrderTitle: 'A',
    descendingOrderKey: '-created_by__first_name',
    descendingOrderTitle: 'Z',
  },
  created_at: {
    title: 'Created on',
    ascendingOrderKey: '-created_at',
    ascendingOrderTitle: 'New',
    descendingOrderKey: 'created_at',
    descendingOrderTitle: 'Old',
  },
  updated_at: {
    title: 'Updated on',
    ascendingOrderKey: '-updated_at',
    ascendingOrderTitle: 'New',
    descendingOrderKey: 'updated_at',
    descendingOrderTitle: 'Old',
  },
  worklog_type: {
    title: 'Type',
    ascendingOrderKey: 'worklog_type',
    ascendingOrderTitle: 'A',
    descendingOrderKey: '-worklog_type',
    descendingOrderTitle: 'Z',
  },
  total_hours: {
    title: 'Total hours',
    ascendingOrderKey: '-total_hours',
    ascendingOrderTitle: 'More',
    descendingOrderKey: 'total_hours',
    descendingOrderTitle: 'Less',
  },
};

export function getWorklogTypeMeta(typeKey?: string | null): WorklogTypeChoice {
  const normalized = (typeKey ?? '').trim().toLowerCase();
  const match = WORKLOG_TYPE_CHOICES.find(
    choice => choice.key.toLowerCase() === normalized,
  );
  if (match) {
    return match;
  }
  return {
    key: normalized || 'unknown',
    title: typeKey ? typeKey.replace(/_/g, ' ') : 'Select Type',
    icon: Shapes,
    color: '#6B7280',
  };
}

export function worklogPageCursor(pageIndex: number): string {
  return pageIndex === 0
    ? `${WORKLOG_PAGE_SIZE}:0:1`
    : `${WORKLOG_PAGE_SIZE}:${pageIndex}:0`;
}

export function getWorklogMinutes(worklog?: Partial<WorklogItem> | null): number {
  return (Number(worklog?.hours) || 0) * 60 + (Number(worklog?.minutes) || 0);
}

export function formatWorklogDuration(
  hours?: number | null,
  minutes?: number | null,
  emptyLabel = 'None',
): string {
  const h = Number(hours) || 0;
  const m = Number(minutes) || 0;
  if (h === 0 && m === 0) {
    return emptyLabel;
  }
  const parts: string[] = [];
  if (h > 0) {
    parts.push(`${h}h`);
  }
  if (m > 0 || h === 0) {
    parts.push(`${m}m`);
  }
  return parts.join(' ');
}

export function formatWorklogClock(
  hours?: number | null,
  minutes?: number | null,
): string {
  const h = Math.max(0, Number(hours) || 0);
  const m = Math.max(0, Number(minutes) || 0);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function resolveTimeDisplayMode(
  totalMinutes: number,
  displayMode: WorklogTimeDisplayMode,
): Exclude<WorklogTimeDisplayMode, 'auto'> {
  if (displayMode !== 'auto') {
    return displayMode;
  }
  const hours = totalMinutes / 60;
  if (hours > 8 * 24) {
    return 'months';
  }
  if (hours > 8 * 7) {
    return 'weeks';
  }
  if (hours > 48) {
    return 'days';
  }
  return 'hours';
}

export function formatTotalWorkingTime(
  totalMinutes: number,
  displayMode: WorklogTimeDisplayMode = 'auto',
): string {
  const safeMinutes = Math.max(0, Number(totalMinutes) || 0);
  const computedMode = resolveTimeDisplayMode(safeMinutes, displayMode);
  const hours = safeMinutes / 60;

  switch (computedMode) {
    case 'hours': {
      const h = Math.floor(hours);
      const m = Math.round((hours - h) * 60);
      return `${h}h ${m}m`;
    }
    case 'days': {
      const days = hours / 8;
      return `${days.toFixed(1)} day${days >= 2 ? 's' : ''}`;
    }
    case 'weeks': {
      const weeks = hours / (8 * 5);
      return `${weeks.toFixed(1)} week${weeks >= 2 ? 's' : ''}`;
    }
    case 'months': {
      const months = hours / (8 * 22);
      return `${months.toFixed(1)} month${months >= 2 ? 's' : ''}`;
    }
  }
}

export function formatWorklogDate(dateStr?: string | null): string {
  if (!dateStr) {
    return '-';
  }
  const raw = String(dateStr).trim();
  const dateOnlyMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      return `${SHORT_MONTH_LIST[month]} ${String(day).padStart(2, '0')}, ${year}`;
    }
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  return `${SHORT_MONTH_LIST[parsed.getMonth()]} ${String(parsed.getDate()).padStart(2, '0')}, ${parsed.getFullYear()}`;
}

function extractTextFromProseMirrorNode(node: any): string {
  if (!node || typeof node !== 'object') {
    return '';
  }
  if (typeof node.text === 'string') {
    return node.text;
  }
  if (!Array.isArray(node.content)) {
    return '';
  }
  const children = node.content.map(extractTextFromProseMirrorNode);
  if (
    node.type === 'doc' ||
    node.type === 'bulletList' ||
    node.type === 'orderedList'
  ) {
    return children.filter(Boolean).join('\n');
  }
  return children.join('');
}

export function extractWorklogDescriptionText(desc: unknown): string {
  if (!desc) {
    return '';
  }
  if (typeof desc === 'object') {
    const node = desc as any;
    if (node.type === 'doc') {
      return extractTextFromProseMirrorNode(node).trim();
    }
    return '';
  }
  const raw = String(desc).trim();
  if (!raw) {
    return '';
  }
  if (raw.startsWith('{') && raw.includes('"type":"doc"')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.type === 'doc') {
        return extractTextFromProseMirrorNode(parsed).trim();
      }
    } catch {
      // Fall through to HTML stripping
    }
  }
  return stripHtml(raw);
}

export function countWorklogWords(text?: string | null): number {
  const plain = extractWorklogDescriptionText(text);
  if (!plain) {
    return 0;
  }
  return plain
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function validateWorklogDescription(
  text?: string | null,
  maxLength?: number,
): string | null {
  const plain = extractWorklogDescriptionText(text);
  if (!plain) {
    return 'Description is required';
  }
  if (maxLength && plain.length > maxLength) {
    return `Description must be ${maxLength} characters or fewer`;
  }
  if (countWorklogWords(plain) < 5) {
    return 'Description must have at least 5 words';
  }
  return null;
}

export function generateWorklogLink(
  webUrl: string,
  workspaceSlug: string,
  worklogId: string,
): string {
  const trimmedBase = (webUrl || '').replace(/\/+$/, '');
  return `${trimmedBase}/${workspaceSlug}/worklog/${worklogId}`;
}

export function normalizeWorklogFilterValues(values?: string[] | null): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  return Array.from(
    new Set(
      values.flatMap(value =>
        String(value ?? '')
          .split(',')
          .map(item => item.trim())
          .filter(Boolean),
      ),
    ),
  );
}

export function hasActiveWorklogFilters(filters: {
  project: string[];
  user: string[];
  teams: string[];
  worklog_type: string[];
  start_date: string;
  end_date: string;
}): boolean {
  return (
    filters.project.length > 0 ||
    filters.user.length > 0 ||
    filters.teams.length > 0 ||
    filters.worklog_type.length > 0 ||
    Boolean(filters.start_date) ||
    Boolean(filters.end_date)
  );
}

export function enumerateDateRange(
  startDate: string,
  endDate: string,
): string[] {
  if (!startDate || !endDate) {
    return [];
  }
  const startMatch = startDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const endMatch = endDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!startMatch || !endMatch) {
    return [];
  }
  const start = new Date(
    Number(startMatch[1]),
    Number(startMatch[2]) - 1,
    Number(startMatch[3]),
  );
  const end = new Date(
    Number(endMatch[1]),
    Number(endMatch[2]) - 1,
    Number(endMatch[3]),
  );
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }
  const dates: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 366) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}
