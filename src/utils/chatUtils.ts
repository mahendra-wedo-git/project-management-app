import * as RN from 'react-native';
import { Linking, Share } from 'react-native';
import { getBaseApi, resolveAssetUrl } from '../api/endpoints';
import { authHeaders } from '../api/httpClient';
import type {
  ChatGroup,
  ChatGroupLog,
  ChatMessage,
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
      avatar: getChatMemberAvatar(peer),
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

export interface GroupReadMemberItem {
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  readAt?: string | null;
}

export interface GroupMessageReadReceipt {
  totalRecipients: number;
  readBy: GroupReadMemberItem[];
  remaining: GroupReadMemberItem[];
}

/**
 * Computes which group members have read a message (matches timely-fronted MessageInfoModal).
 * A member counts as having read the message when their group `read_status` has a
 * `last_read_message` and either `updated_at >= message.createdAt` or it directly points
 * to `message.id` (guarding against minor client/server clock skew).
 */
export function getGroupMessageReadReceipt(
  group: ChatGroup | null | undefined,
  message: Pick<ChatMessage, 'id' | 'createdAt'> | null | undefined,
  currentUserId: string,
  memberMap: Record<string, ChatMemberRecord>,
): GroupMessageReadReceipt {
  if (!group || !message) {
    return { totalRecipients: 0, readBy: [], remaining: [] };
  }

  const uniqueOtherIds = Array.from(
    new Set(
      (group.members ?? [])
        .map(id => String(id ?? '').trim())
        .filter(id => id.length > 0 && id !== currentUserId),
    ),
  );

  const readStatusByUser = new Map<
    string,
    { lastReadMessage?: string | null; updatedAt?: string | null }
  >();
  (group.readStatus ?? []).forEach(rs => {
    if (rs?.user) {
      readStatusByUser.set(String(rs.user), rs);
    }
  });

  const msgTime = message.createdAt ? Date.parse(message.createdAt) : NaN;
  const readBy: GroupReadMemberItem[] = [];
  const remaining: GroupReadMemberItem[] = [];

  uniqueOtherIds.forEach(userId => {
    const member = memberMap[userId];
    const base: GroupReadMemberItem = {
      userId,
      name: getChatMemberName(member, 'Member'),
      email: nonEmpty(member?.email) ?? '',
      avatar: getChatMemberAvatar(member),
    };
    const status = readStatusByUser.get(userId);
    if (!status?.lastReadMessage) {
      remaining.push(base);
      return;
    }
    const readTime = status.updatedAt ? Date.parse(status.updatedAt) : NaN;
    const matchedDirect = status.lastReadMessage === message.id;
    const matchedByTime =
      !Number.isNaN(readTime) && !Number.isNaN(msgTime) && readTime >= msgTime;

    if (matchedDirect || matchedByTime) {
      readBy.push({ ...base, readAt: status.updatedAt ?? null });
    } else {
      remaining.push(base);
    }
  });

  readBy.sort((a, b) => {
    const ta = a.readAt ? Date.parse(a.readAt) : 0;
    const tb = b.readAt ? Date.parse(b.readAt) : 0;
    return tb - ta;
  });

  return {
    totalRecipients: uniqueOtherIds.length,
    readBy,
    remaining,
  };
}

export function resolveChatMediaUrl(
  url?: string | null,
  workspaceSlug?: string | null,
): string {
  const raw = (url ?? '').trim();
  if (!raw) return '';
  if (
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('file://') ||
    raw.startsWith('content://') ||
    raw.startsWith('data:') ||
    raw.startsWith('/')
  ) {
    return resolveAssetUrl(raw) ?? '';
  }
  // Bare asset UUID (matches timely-fronted getEditorAssetSrc)
  if (workspaceSlug && /^[0-9a-f-]{12,}$/i.test(raw)) {
    return `${getBaseApi()}/api/assets/v2/workspaces/${encodeURIComponent(workspaceSlug)}/${encodeURIComponent(raw)}/`;
  }
  return resolveAssetUrl(raw) ?? '';
}

/**
 * Returns a React Native Image source with auth headers attached when targeting
 * the app's own API server (prevents 401 blank images for private chat assets).
 */
export function resolveChatImageSource(
  url?: string | null,
  workspaceSlug?: string | null,
): { uri: string; headers?: Record<string, string> } | null {
  const resolved = resolveChatMediaUrl(url, workspaceSlug);
  if (!resolved) return null;
  const base = getBaseApi();
  if (resolved.startsWith(base)) {
    return { uri: resolved, headers: authHeaders() };
  }
  return { uri: resolved };
}

/**
 * Extracts image `src` values embedded in rich HTML chat messages
 * (supports timely-fronted `<image-component src="...">` and standard `<img src="...">`).
 */
export function extractInlineImageSrcs(html?: string | null): string[] {
  if (!html) return [];
  const results: string[] = [];
  const seen = new Set<string>();
  const regex = /<(?:image-component|img)[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const src = (match[1] || '').trim();
    if (src && !seen.has(src)) {
      seen.add(src);
      results.push(src);
    }
  }
  return results;
}

export function isImageAttachment(att: GroupAttachment): boolean {
  const url = att.localUri || att.assetUrl || att.asset || '';
  return (
    Boolean(att.fileType?.startsWith('image/')) ||
    /\.(png|jpe?g|gif|webp|bmp|heic)(\?|$)/i.test(url)
  );
}

/**
 * Returns the best available URL/asset key for a chat attachment.
 */
export function getAttachmentMediaRef(att: GroupAttachment): string {
  return (
    nonEmpty(att.localUri) ??
    nonEmpty(att.assetUrl) ??
    nonEmpty(att.asset) ??
    nonEmpty(att.id) ??
    ''
  );
}

function isEmojiCodePoint(cp: number): boolean {
  return (
    (cp >= 0x1f000 && cp <= 0x1ffff) ||
    (cp >= 0x1f1e6 && cp <= 0x1f1ff) ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    cp === 0x200d ||
    cp === 0xfe0f
  );
}

/** Matches timely-fronted's emoji-only message detection. */
export function isEmojiOnlyText(text?: string | null): boolean {
  const compact = (text || '').replace(/\s+/g, '');
  if (!compact) return false;
  const chars = Array.from(compact);
  if (chars.length > 10) return false;
  return chars.every(ch => {
    const cp = ch.codePointAt(0);
    return cp ? isEmojiCodePoint(cp) : false;
  });
}

/** Formats group activity logs exactly like timely-fronted GroupActivityItem. */
export function formatGroupLogMessage(
  log: ChatGroupLog,
  getMemberName: (uid: string) => string,
): string {
  const actorName = log.actor ? getMemberName(log.actor) : 'Someone';
  const targetName = log.targetUser ? getMemberName(log.targetUser) : 'Someone';
  const action = (log.action || '').toLowerCase().trim();

  switch (action) {
    case 'added':
      return `${actorName} added ${targetName} to the chat.`;
    case 'removed':
      return `${actorName} removed ${targetName} from the chat.`;
    case 'left':
      return `${actorName} left the group.`;
    case 'edit':
      return `${actorName} changed the group details.`;
    default:
      if (log.description && log.description.trim().length > 0) {
        return log.description.trim();
      }
      return `${actorName} ${action || 'updated'} ${targetName}`.trim();
  }
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0 || Number.isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

export function getFileExtension(att: GroupAttachment): string {
  const source = att.fileName || att.assetUrl || att.asset || '';
  const clean = source.split('?')[0].split('#')[0];
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx === -1 || dotIdx === clean.length - 1) {
    if (att.fileType?.includes('/')) {
      return att.fileType.split('/')[1].slice(0, 4).toUpperCase();
    }
    return 'FILE';
  }
  return clean.slice(dotIdx + 1, dotIdx + 5).toUpperCase();
}

export function getFileAccentColor(ext: string): string {
  const upper = ext.toUpperCase();
  if (upper === 'PDF') return '#DC3E3E';
  if (['DOC', 'DOCX', 'TXT', 'RTF', 'MD'].includes(upper)) return '#3F76FF';
  if (['XLS', 'XLSX', 'CSV'].includes(upper)) return '#2E9B56';
  if (['PPT', 'PPTX'].includes(upper)) return '#F59E0B';
  if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(upper)) return '#8B5CF6';
  if (['MP4', 'MOV', 'AVI', 'WEBM'].includes(upper)) return '#EC4899';
  if (['MP3', 'WAV', 'M4A', 'OGG'].includes(upper)) return '#06B6D4';
  return '#64748B';
}

export function getMessagePreviewText(
  content?: string | null,
  attachments?: GroupAttachment[] | null,
  isDeleted?: boolean,
): string {
  if (isDeleted) return 'This message was deleted';
  const stripped = (content || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped) return stripped;
  const inlineImages = extractInlineImageSrcs(content);
  if (inlineImages.length > 0) {
    return inlineImages.length === 1 ? 'Photo' : `${inlineImages.length} photos`;
  }
  const count = attachments?.length ?? 0;
  if (count === 0) return '';
  if (count === 1) {
    const first = attachments![0];
    return isImageAttachment(first)
      ? 'Photo'
      : first.fileName || 'Attachment';
  }
  return `${count} attachments`;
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

export function formatChatListTimestamp(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round(
    (today.getTime() - msgDay.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays === 0) {
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) {
    return dt.toLocaleDateString(undefined, { weekday: 'short' });
  }
  if (dt.getFullYear() === now.getFullYear()) {
    return dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  return dt.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });
}

export function getChatAccentIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }
  return Math.abs(hash);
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
