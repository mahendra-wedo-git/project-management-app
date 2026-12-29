import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Role } from '../types/enums';
import type {
  IssueItem,
  IssueViewConfig,
  ProjectModel,
  UserProfile,
  WorkspaceModel,
} from '../types/models';

export const SNAPSHOT_STORAGE_KEY = 'timely_app_snapshot_v1';
export const SNAPSHOT_VERSION = 1;
export const SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** Stale-While-Revalidate freshness windows (ms). */
export const SWR_TTL = {
  dashboard: 60_000, // 60s
  issuesClosed: 120_000, // 2m
  userActivity: 60_000, // 60s
  myIssues: 45_000, // 45s
  projects: 120_000, // 2m
  workspaceMembers: 5 * 60_000, // 5m
} as const;

const MAX_CACHED_ISSUES_PER_TAB = 200;
const MAX_CACHED_ACTIVITY_ITEMS = 30;
const MAX_CACHED_WORKSPACES = 5;
const SAVE_DEBOUNCE_MS = 450;

export type MyIssuesTabKey = 'assigned' | 'created' | 'subscribed';

export interface MyIssuesTabCache {
  rawIssues: IssueItem[];
  groupedIssues: Record<string, IssueItem[]>;
  groupOrdering: string[];
  fetchedAt: number;
  configKey: string;
}

export interface DashboardCacheEntry {
  data: Record<string, any>;
  fetchedAt: number;
}

export interface ActivityCacheEntry {
  items: any[];
  userId: string;
  fetchedAt: number;
}

export interface ProjectsCacheEntry {
  projects: ProjectModel[];
  starred: any[];
  fetchedAt: number;
}

export interface WorkspaceSnapshot {
  homeDashboardId: string | null;
  dashboard: DashboardCacheEntry | null;
  issuesClosedByMonth: Record<string, DashboardCacheEntry>;
  userActivity: ActivityCacheEntry | null;
  projects: ProjectsCacheEntry | null;
  myIssuesByTab: Partial<Record<MyIssuesTabKey, MyIssuesTabCache>>;
  lastAccessedAt: number;
}

export interface AppSnapshot {
  version: number;
  savedAt: number;
  userId: string;
  profile: UserProfile | null;
  workspaces: WorkspaceModel[];
  selectedWorkspace: WorkspaceModel | null;
  role: Role;
  rawRole: number;
  byWorkspace: Record<string, WorkspaceSnapshot>;
}

/**
 * Returns true if a cached timestamp exists and is still within the SWR TTL.
 */
export function isCacheFresh(
  fetchedAt: number | null | undefined,
  staleTimeMs: number,
): boolean {
  if (!fetchedAt || fetchedAt <= 0) {
    return false;
  }
  return Date.now() - fetchedAt < staleTimeMs;
}

/**
 * Stable serialization of issue view config fields that affect query results or grouping.
 */
export function buildMyIssuesConfigKey(cfg: IssueViewConfig): string {
  const f = cfg.filters;
  const sortCopy = (arr?: string[]) =>
    Array.isArray(arr) ? [...arr].sort().join(',') : '';
  return [
    cfg.orderBY,
    cfg.issueType,
    cfg.groupBY,
    cfg.showEmptyGroups ? '1' : '0',
    cfg.showSubIssues ? '1' : '0',
    `a:${sortCopy(f?.assignees)}`,
    `c:${sortCopy(f?.created_by)}`,
    `l:${sortCopy(f?.labels)}`,
    `p:${sortCopy(f?.priority)}`,
    `s:${sortCopy(f?.state)}`,
    `sg:${sortCopy(f?.state_group)}`,
    `sub:${sortCopy(f?.subscriber)}`,
    `sd:${sortCopy(f?.start_date)}`,
    `td:${sortCopy(f?.target_date)}`,
  ].join('|');
}

function capGroupedIssues(
  rawIssues: IssueItem[],
  groupedIssues: Record<string, IssueItem[]>,
  groupOrdering: string[],
): {
  rawIssues: IssueItem[];
  groupedIssues: Record<string, IssueItem[]>;
  groupOrdering: string[];
} {
  if (rawIssues.length <= MAX_CACHED_ISSUES_PER_TAB) {
    return { rawIssues, groupedIssues, groupOrdering };
  }
  const trimmedRaw = rawIssues.slice(0, MAX_CACHED_ISSUES_PER_TAB);
  const allowedIds = new Set(trimmedRaw.map(i => i.id));
  const trimmedGrouped: Record<string, IssueItem[]> = {};
  for (const key of groupOrdering) {
    const items = groupedIssues[key];
    if (Array.isArray(items)) {
      trimmedGrouped[key] = items.filter(i => allowedIds.has(i.id));
    }
  }
  return {
    rawIssues: trimmedRaw,
    groupedIssues: trimmedGrouped,
    groupOrdering,
  };
}

let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let lastGetter: (() => any) | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let snapshotGeneration = 0;

export function buildSnapshotFromState(state: any): AppSnapshot | null {
  const isAuthenticated = Boolean(state?.auth?.isAuthenticated);
  const profile: UserProfile | undefined = state?.profile?.userProfile;
  const userId = profile?.id;
  if (!isAuthenticated || !userId) {
    return null;
  }

  const workspace = state?.workspace;
  const projectsState = state?.projects;
  const issuesState = state?.issues;
  const profileState = state?.profile;

  const selectedSlug: string = workspace?.selectedWorkspace?.slug || '';
  const allSlugs = new Set<string>();
  if (selectedSlug) allSlugs.add(selectedSlug);
  Object.keys(workspace?.dashboardCacheBySlug ?? {}).forEach(s => {
    if (s) allSlugs.add(s);
  });
  Object.keys(workspace?.homeDashboardIdsBySlug ?? {}).forEach(s => {
    if (s) allSlugs.add(s);
  });
  Object.keys(projectsState?.projectsCacheBySlug ?? {}).forEach(s => {
    if (s) allSlugs.add(s);
  });
  Object.keys(issuesState?.myIssuesCacheByWorkspace ?? {}).forEach(s => {
    if (s) allSlugs.add(s);
  });

  const byWorkspace: Record<string, WorkspaceSnapshot> = {};
  const entries: Array<[string, WorkspaceSnapshot]> = [];

  allSlugs.forEach(slug => {
    const dashEntry = workspace?.dashboardCacheBySlug?.[slug] ?? null;
    const rawClosed = workspace?.issuesClosedCacheBySlug?.[slug] ?? {};
    const closedMap: Record<string, DashboardCacheEntry> = {};
    Object.keys(rawClosed).forEach(monthKey => {
      const entry = rawClosed[monthKey];
      if (entry?.data && entry?.fetchedAt) {
        closedMap[monthKey] = entry;
      }
    });

    const actEntry = profileState?.userActivityByWorkspace?.[slug] ?? null;
    const projEntry = projectsState?.projectsCacheBySlug?.[slug] ?? null;
    const rawTabs = issuesState?.myIssuesCacheByWorkspace?.[slug] ?? {};
    const myIssuesByTab: Partial<Record<MyIssuesTabKey, MyIssuesTabCache>> = {};

    (['assigned', 'created', 'subscribed'] as MyIssuesTabKey[]).forEach(tab => {
      const t = rawTabs[tab];
      if (t && Array.isArray(t.rawIssues) && t.fetchedAt > 0) {
        const capped = capGroupedIssues(
          t.rawIssues,
          t.groupedIssues ?? {},
          t.groupOrdering ?? [],
        );
        myIssuesByTab[tab] = {
          ...capped,
          fetchedAt: t.fetchedAt,
          configKey: t.configKey ?? '',
        };
      }
    });

    const hasAnything = Boolean(
      dashEntry ||
        Object.keys(closedMap).length > 0 ||
        actEntry ||
        projEntry ||
        Object.keys(myIssuesByTab).length > 0,
    );
    if (!hasAnything) {
      return;
    }

    const lastAccessedAt = Math.max(
      slug === selectedSlug ? Date.now() : 0,
      dashEntry?.fetchedAt ?? 0,
      actEntry?.fetchedAt ?? 0,
      projEntry?.fetchedAt ?? 0,
      ...Object.values(myIssuesByTab).map(t => t?.fetchedAt ?? 0),
    );

    entries.push([
      slug,
      {
        homeDashboardId:
          workspace?.homeDashboardIdsBySlug?.[slug] ??
          (slug === selectedSlug ? workspace?.homeDashboardId ?? null : null),
        dashboard: dashEntry
          ? {
              data: dashEntry.data,
              fetchedAt: dashEntry.fetchedAt,
            }
          : null,
        issuesClosedByMonth: closedMap,
        userActivity:
          actEntry && Array.isArray(actEntry.items) && actEntry.userId === userId
            ? {
                items: actEntry.items.slice(0, MAX_CACHED_ACTIVITY_ITEMS),
                userId: actEntry.userId,
                fetchedAt: actEntry.fetchedAt,
              }
            : null,
        projects:
          projEntry && Array.isArray(projEntry.projects)
            ? {
                projects: projEntry.projects,
                starred: Array.isArray(projEntry.starred) ? projEntry.starred : [],
                fetchedAt: projEntry.fetchedAt,
              }
            : null,
        myIssuesByTab,
        lastAccessedAt,
      },
    ]);
  });

  // Keep only the most recently accessed workspaces to bound AsyncStorage size
  entries
    .sort((a, b) => b[1].lastAccessedAt - a[1].lastAccessedAt)
    .slice(0, MAX_CACHED_WORKSPACES)
    .forEach(([slug, snap]) => {
      byWorkspace[slug] = snap;
    });

  return {
    version: SNAPSHOT_VERSION,
    savedAt: Date.now(),
    userId,
    profile: profile ?? null,
    workspaces: Array.isArray(workspace?.workspaces) ? workspace.workspaces : [],
    selectedWorkspace: workspace?.selectedWorkspace?.slug
      ? workspace.selectedWorkspace
      : null,
    role: workspace?.role ?? 0,
    rawRole: Number(workspace?.rawRole ?? 0),
    byWorkspace,
  };
}

function enqueuePersist(snapshot: AppSnapshot | null, gen: number): void {
  if (!snapshot) {
    return;
  }
  writeQueue = writeQueue
    .then(async () => {
      if (gen !== snapshotGeneration) {
        return;
      }
      await AsyncStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
    })
    .catch(() => {
      // Ignore persistence errors so they never affect UX
    });
}

export function scheduleSnapshotSave(getState: () => any): void {
  lastGetter = getState;
  if (pendingTimer) {
    return;
  }
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    if (!lastGetter) {
      return;
    }
    const gen = snapshotGeneration;
    const snap = buildSnapshotFromState(lastGetter());
    enqueuePersist(snap, gen);
  }, SAVE_DEBOUNCE_MS);
}

export function flushSnapshotSave(): void {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  if (!lastGetter) {
    return;
  }
  const gen = snapshotGeneration;
  const snap = buildSnapshotFromState(lastGetter());
  enqueuePersist(snap, gen);
}

export async function loadSnapshot(
  expectedUserId?: string | null,
): Promise<AppSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as AppSnapshot | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== SNAPSHOT_VERSION ||
      !parsed.userId
    ) {
      return null;
    }
    if (Date.now() - Number(parsed.savedAt ?? 0) > SNAPSHOT_MAX_AGE_MS) {
      await AsyncStorage.removeItem(SNAPSHOT_STORAGE_KEY);
      return null;
    }
    if (expectedUserId && parsed.userId !== expectedUserId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearSnapshot(): Promise<void> {
  snapshotGeneration += 1;
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  lastGetter = null;
  try {
    await AsyncStorage.removeItem(SNAPSHOT_STORAGE_KEY);
  } catch {
    // Ignore storage clear errors
  }
}
