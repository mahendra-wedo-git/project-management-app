import type { ChatGroup, UserProfile, WorkspaceMember } from '../types/models';

export interface ChatMemberRecord {
  id?: string;
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  email?: string | null;
  avatar?: string | null;
  avatar_url?: string | null;
  [key: string]: any;
}

export interface ChatGroupDisplay {
  title: string;
  avatar?: string;
  subtitle: string;
  isDm: boolean;
  peerId?: string;
}

function nonEmpty(val?: string | null): string | undefined {
  const trimmed = typeof val === 'string' ? val.trim() : '';
  return trimmed.length > 0 ? trimmed : undefined;
}

function mergeMemberRecord(
  base?: ChatMemberRecord | null,
  extra?: ChatMemberRecord | null,
): ChatMemberRecord | undefined {
  if (!base && !extra) return undefined;
  if (!base) return extra ?? undefined;
  if (!extra) return base;
  const avatar = nonEmpty(base.avatar) ?? nonEmpty(extra.avatar);
  const avatarUrl =
    nonEmpty(base.avatar_url) ?? nonEmpty(extra.avatar_url) ?? avatar;
  return {
    ...extra,
    ...base,
    first_name: nonEmpty(base.first_name) ?? nonEmpty(extra.first_name) ?? '',
    last_name: nonEmpty(base.last_name) ?? nonEmpty(extra.last_name) ?? '',
    display_name:
      nonEmpty(base.display_name) ?? nonEmpty(extra.display_name) ?? '',
    email: nonEmpty(base.email) ?? nonEmpty(extra.email) ?? '',
    avatar: avatar ?? avatarUrl ?? '',
    avatar_url: avatarUrl ?? avatar ?? '',
  };
}

/**
 * Builds a unified member map from chat membersById, normalized workspaceMembers,
 * and the signed-in user's profile.
 */
export function buildChatMemberMap(
  membersById: Record<string, Record<string, any>>,
  workspaceMembers: WorkspaceMember[],
  userProfile?: UserProfile | null,
): Record<string, ChatMemberRecord> {
  const map: Record<string, ChatMemberRecord> = {};

  workspaceMembers.forEach(wm => {
    const inner =
      wm?.member && typeof wm.member === 'object' ? wm.member : (wm as any);
    const id = String(inner?.id || wm?.id || '').trim();
    if (id) {
      map[id] = mergeMemberRecord(map[id], { ...inner, id })!;
    }
  });

  Object.entries(membersById || {}).forEach(([key, val]) => {
    if (!val || typeof val !== 'object') return;
    const id = String(val.id || key).trim();
    if (id) {
      map[id] = mergeMemberRecord({ ...val, id }, map[id])!;
    }
  });

  if (userProfile?.id) {
    const meId = String(userProfile.id).trim();
    map[meId] = mergeMemberRecord(map[meId], {
      id: meId,
      first_name: userProfile.first_name,
      last_name: userProfile.last_name,
      display_name: userProfile.display_name,
      email: userProfile.email,
      avatar: userProfile.avatar,
      avatar_url: userProfile.avatar_url ?? userProfile.avatar,
    })!;
  }

  return map;
}

export function getChatMemberName(
  member?: ChatMemberRecord | null,
  fallback = 'Member',
): string {
  if (!member) return fallback;
  const display = nonEmpty(member.display_name);
  if (display) return display;
  const full = `${nonEmpty(member.first_name) ?? ''} ${nonEmpty(member.last_name) ?? ''}`.trim();
  if (full) return full;
  return nonEmpty(member.email) ?? fallback;
}

export function getChatMemberAvatar(
  member?: ChatMemberRecord | null,
): string | undefined {
  if (!member) return undefined;
  return nonEmpty(member.avatar_url) ?? nonEmpty(member.avatar);
}

/**
 * Determines whether a chat group represents a 1-on-1 Direct Message.
 * Backend DM records often include a generated `name`/`group_name` alongside
 * `is_private: true`, so `isPrivate` with <= 2 members must take precedence.
 */
export function isDirectMessageGroup(group: ChatGroup): boolean {
  if (group.isIntegration) return false;
  if (group.isPrivate && group.members.length <= 2) return true;
  const hasGroupName = Boolean(nonEmpty(group.groupName) || nonEmpty(group.name));
  return !hasGroupName && group.members.length <= 2;
}

export function getChatGroupDisplay(
  group: ChatGroup,
  currentUserId: string,
  memberMap: Record<string, ChatMemberRecord>,
): ChatGroupDisplay {
  if (isDirectMessageGroup(group)) {
    const peerId =
      group.members.find(id => id && id !== currentUserId) ||
      group.members[0] ||
      '';
    const peer = peerId ? memberMap[peerId] : undefined;
    const fallbackName =
      nonEmpty(group.groupName) ?? nonEmpty(group.name) ?? 'Direct Message';
    return {
      title: peer ? getChatMemberName(peer, fallbackName) : fallbackName,
      avatar: getChatMemberAvatar(peer) ?? nonEmpty(group.groupAvatar),
      subtitle: 'Direct Message',
      isDm: true,
      peerId,
    };
  }

  return {
    title: nonEmpty(group.groupName) ?? nonEmpty(group.name) ?? 'Group',
    avatar: nonEmpty(group.groupAvatar),
    subtitle: `${group.members.length} members`,
    isDm: false,
  };
}
