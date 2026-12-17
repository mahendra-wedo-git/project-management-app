import * as RN from 'react-native';
import { Linking, Share } from 'react-native';
import { resolveAssetUrl } from '../api/endpoints';
import type {
  ChatGroup,
  GroupAttachment,
  UserProfile,
  WorkspaceMember,
} from '../types/models';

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

export function resolveChatMediaUrl(url?: string | null): string {
  return resolveAssetUrl(url) ?? '';
}

export function isImageAttachment(att: GroupAttachment): boolean {
  const url = att.assetUrl || att.asset || '';
  return (
    Boolean(att.fileType?.startsWith('image/')) ||
    /\.(png|jpe?g|gif|webp|bmp|heic)(\?|$)/i.test(url)
  );
}

export function formatMessageDateHeader(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round(
    (today.getTime() - msgDay.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (dt.getFullYear() === now.getFullYear()) {
    return dt.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
  }
  return dt.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function shouldShowDateHeader(
  currentIso?: string | null,
  prevIso?: string | null,
): boolean {
  if (!currentIso) return false;
  const cur = new Date(currentIso);
  if (Number.isNaN(cur.getTime())) return false;
  if (!prevIso) return true;
  const prev = new Date(prevIso);
  if (Number.isNaN(prev.getTime())) return true;
  return (
    cur.getFullYear() !== prev.getFullYear() ||
    cur.getMonth() !== prev.getMonth() ||
    cur.getDate() !== prev.getDate()
  );
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  const clipboard = (RN as any).Clipboard;
  if (clipboard && typeof clipboard.setString === 'function') {
    clipboard.setString(text);
    return true;
  }
  try {
    await Share.share({ message: text });
    return true;
  } catch {
    return false;
  }
}

export function openExternalUrl(url?: string | null): void {
  const resolved = resolveChatMediaUrl(url);
  if (!resolved) return;
  Linking.openURL(resolved).catch(() => {});
}

export const CHAT_EMOJI_CATEGORIES: Array<{ label: string; emojis: string[] }> = [
  {
    label: 'Reactions',
    emojis: ['👍', '👎', '❤️', '🔥', '🎉', '😂', '😮', '😢', '😡', '👀', '🙌', '👏', '💯', '✅', '🚀', '✨'],
  },
  {
    label: 'Faces',
    emojis: ['😀', '😃', '😄', '😁', '😅', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '🤔', '🤨', '😐', '😒', '🙄', '😬', '😴', '🤯', '🥳', '😎', '🤓'],
  },
  {
    label: 'Work & Symbols',
    emojis: ['💬', '📌', '📎', '📝', '📅', '⏰', '🔔', '🛠️', '⚙️', '🐞', '🔒', '🔑', '💡', '📈', '🏆', '☕'],
  },
];
