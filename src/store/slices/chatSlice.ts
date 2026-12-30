import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Platform } from 'react-native';
import { chatSocketService } from '../../api/chatSocketService';
import { APIs } from '../../api/endpoints';
import {
  apiRequest,
  extractErrorMessage,
  uploadMultipart,
} from '../../api/httpClient';
import { HttpMethod, StateEnum } from '../../types/enums';
import type {
  ChatGroup,
  ChatGroupLog,
  ChatGroupReadStatus,
  ChatMessage,
  ChatMessageLite,
  ChatReaction,
  ChatRequest,
  GroupAttachment,
  LastMessageItem,
} from '../../types/models';
import { extractInlineImageSrcs } from '../../utils/chatUtils';
import {
  formatReactionEmoji,
  toReactionCodepoint,
  wrapHtml,
} from '../../utils/htmlUtils';
import { extractList, normalizeMembers } from '../../utils/issueNormalizer';

function extractId(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    const nested = val.member ?? val.user_detail ?? val.user;
    if (nested && typeof nested === 'object' && nested.id) {
      return String(nested.id);
    }
    if (typeof nested === 'string' && nested) return nested;
    if (val.member_id) return String(val.member_id);
    if (val.user_id) return String(val.user_id);
    if (val.id) return String(val.id);
    return '';
  }
  return String(val);
}

function collectMemberIntoMap(
  raw: any,
  target: Record<string, Record<string, any>>,
): void {
  if (!raw || typeof raw !== 'object') return;
  const inner =
    raw.member && typeof raw.member === 'object'
      ? raw.member
      : raw.user_detail && typeof raw.user_detail === 'object'
        ? raw.user_detail
        : raw.user && typeof raw.user === 'object'
          ? raw.user
          : raw;
  const id = extractId(raw);
  if (!id) return;
  const normalized = normalizeMembers([{ ...raw, member: inner, id }])[0]?.member;
  if (normalized?.id) {
    target[id] = { ...(target[id] ?? {}), ...normalized, id };
  }
}

function parseAttachments(raw: any): GroupAttachment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(item => {
      if (item && typeof item === 'object') {
        const attrs = item.attributes ?? {};
        const rawSize = item.file_size ?? item.size ?? attrs.size;
        return {
          id: String(item.id ?? item.asset_id ?? ''),
          asset: item.asset ? String(item.asset) : null,
          assetUrl: (item.asset_url ?? item.url ?? item.asset)?.toString() ?? null,
          fileName: (item.file_name ?? item.name ?? attrs.name)?.toString() ?? null,
          fileType: (item.file_type ?? item.mime_type ?? attrs.type)?.toString() ?? null,
          fileSize: rawSize != null ? Number(rawSize) || null : null,
          sender: item.sender
            ? extractId(item.sender)
            : item.created_by
              ? extractId(item.created_by)
              : null,
          createdAt: item.created_at?.toString() ?? null,
          messageId: item.message?.toString() ?? null,
        } as GroupAttachment;
      }
      if (typeof item === 'string' && item) {
        return { id: item, asset: item, assetUrl: item } as GroupAttachment;
      }
      return null;
    })
    .filter(Boolean) as GroupAttachment[];
}

function parseChatGroupLog(j: any, fallbackGroupId?: string): ChatGroupLog {
  const actorId = j?.removed_by
    ? extractId(j.removed_by)
    : j?.actor
    ? extractId(j.actor)
    : j?.created_by
    ? extractId(j.created_by)
    : j?.user
    ? extractId(j.user)
    : null;
  const targetId = j?.user
    ? extractId(j.user)
    : j?.member
    ? extractId(j.member)
    : null;
  return {
    id: String(j?.id ?? `${j?.action ?? 'log'}-${j?.created_at ?? Date.now()}`),
    group: extractId(j?.group ?? j?.group_id) || fallbackGroupId || '',
    actor: actorId,
    targetUser: targetId,
    action: (j?.action ?? j?.verb ?? j?.event)?.toString().toLowerCase() ?? null,
    description: (j?.description ?? j?.message ?? j?.comment)?.toString() ?? null,
    createdAt: j?.created_at?.toString() ?? new Date().toISOString(),
  };
}

function mergeInlineImageAttachments(
  attachments: GroupAttachment[],
  content: string,
): GroupAttachment[] {
  const inlineSrcs = extractInlineImageSrcs(content);
  if (inlineSrcs.length === 0) return attachments;
  const existingKeys = new Set<string>();
  attachments.forEach(a => {
    if (a.id) existingKeys.add(a.id);
    if (a.asset) existingKeys.add(a.asset);
    if (a.assetUrl) existingKeys.add(a.assetUrl);
  });
  const extras: GroupAttachment[] = [];
  inlineSrcs.forEach((src, idx) => {
    if (existingKeys.has(src)) return;
    // Also skip if an existing attachment URL contains this exact asset ID
    const alreadyCovered = attachments.some(
      a =>
        (a.asset && a.asset.includes(src)) ||
        (a.assetUrl && a.assetUrl.includes(src)),
    );
    if (alreadyCovered) return;
    extras.push({
      id: src.includes('/') ? `inline-${idx}-${src.slice(-12)}` : src,
      asset: src,
      assetUrl: src,
      fileName: 'Image',
      fileType: 'image/png',
    });
  });
  return extras.length > 0 ? [...attachments, ...extras] : attachments;
}

export function parseChatGroup(json: any): ChatGroup {
  const rawMembers = Array.isArray(json?.members) ? json.members : [];
  const members = rawMembers.map(extractId).filter(Boolean);
  const rawName = json?.name?.toString().trim() || null;
  const rawGroupName =
    (json?.group_name ?? json?.name)?.toString().trim() || null;
  const rawGroupAvatar =
    (
      json?.group_avatar_detail?.asset ??
      json?.group_avatar_detail?.asset_url ??
      json?.group_avatar ??
      json?.group_avatar_url ??
      json?.avatar
    )
      ?.toString()
      .trim() || null;
  const readStatus: ChatGroupReadStatus[] = Array.isArray(json?.read_status)
    ? json.read_status
        .filter((rs: any) => rs && typeof rs === 'object')
        .map((rs: any) => ({
          user: extractId(rs.user ?? rs.sender),
          lastReadMessage:
            rs.last_read_message?.toString() ??
            rs.message_id?.toString() ??
            null,
          updatedAt:
            rs.updated_at?.toString() ?? rs.read_at?.toString() ?? null,
        }))
    : [];
  return {
    id: String(json?.id ?? ''),
    name: rawName,
    groupName: rawGroupName,
    groupAvatar: rawGroupAvatar,
    isPrivate: json?.is_private === true,
    members,
    createdBy: json?.created_by ? extractId(json.created_by) : null,
    updatedBy: json?.updated_by ? extractId(json.updated_by) : null,
    createdAt: json?.created_at?.toString() ?? null,
    updatedAt: json?.updated_at?.toString() ?? null,
    isPinned: json?.is_pinned === true || json?.pin_id != null,
    pinId: json?.pin_id?.toString() ?? null,
    isMuted: json?.is_muted === true || json?.mute_id != null,
    muteId: json?.mute_id?.toString() ?? null,
    workspace: json?.workspace?.toString() ?? null,
    isIntegration:
      json?.is_integration === true ||
      Boolean(json?.integration_type && String(json.integration_type).length > 0),
    integrationType: json?.integration_type?.toString() ?? null,
    readStatus,
  };
}

export function parseChatMessage(json: any): ChatMessage {
  const rawReply = json?.reply_to;
  let replyObj: ChatMessageLite | null = null;
  let replyId: string | null = null;
  if (rawReply && typeof rawReply === 'object') {
    const replyContent = String(rawReply.content ?? '');
    const replyAttachments = mergeInlineImageAttachments(
      parseAttachments(rawReply.attachments ?? rawReply.attachment),
      replyContent,
    );
    replyObj = {
      id: String(rawReply.id ?? ''),
      sender: extractId(rawReply.sender),
      content: replyContent,
      attachments: replyAttachments,
      createdAt: rawReply.created_at?.toString() ?? null,
      isDeleted:
        rawReply.is_deleted === true || Boolean(rawReply.deleted_at),
    };
    replyId = replyObj.id;
  } else if (rawReply != null) {
    replyId = String(rawReply);
  }

  const rawForward = json?.forwarded_from;
  let forwardObj: ChatMessageLite | null = null;
  let forwardId: string | null = null;
  if (rawForward && typeof rawForward === 'object') {
    const fwdContent = String(rawForward.content ?? '');
    const fwdAttachments = mergeInlineImageAttachments(
      parseAttachments(rawForward.attachments ?? rawForward.attachment),
      fwdContent,
    );
    forwardObj = {
      id: String(rawForward.id ?? ''),
      sender: extractId(rawForward.sender),
      content: fwdContent,
      attachments: fwdAttachments,
      createdAt: rawForward.created_at?.toString() ?? null,
      isDeleted:
        rawForward.is_deleted === true || Boolean(rawForward.deleted_at),
    };
    forwardId = forwardObj.id;
  } else if (rawForward != null) {
    forwardId = String(rawForward);
  }

  const reactions: ChatReaction[] = Array.isArray(json?.reactions)
    ? json.reactions.map((r: any) => ({
      id: String(r?.id ?? ''),
      emoji: String(r?.emoji ?? ''),
      user: extractId(r?.user),
      message: r?.message ? extractId(r.message) : null,
      group: r?.group ? extractId(r.group) : null,
      createdAt: r?.created_at?.toString() ?? null,
    }))
    : [];

  const content = String(json?.content ?? '');
  const baseAttachments = parseAttachments(
    json?.attachments ?? json?.attachment,
  );
  const attachments = mergeInlineImageAttachments(baseAttachments, content);

  const createdAt = json?.created_at?.toString() ?? null;
  const updatedAt = json?.updated_at?.toString() ?? null;
  const createdMs = createdAt ? Date.parse(createdAt) : NaN;
  const updatedMs = updatedAt ? Date.parse(updatedAt) : NaN;
  const isEditedByTimestamp =
    !Number.isNaN(createdMs) &&
    !Number.isNaN(updatedMs) &&
    updatedMs - createdMs > 2000;

  return {
    id: String(json?.id ?? json?.message_id ?? ''),
    group: extractId(json?.group ?? json?.group_id),
    sender: extractId(json?.sender),
    content,
    attachments,
    replyTo: replyObj,
    replyToId: replyId,
    isForwarded: json?.is_forwarded === true,
    forwardedFrom: forwardObj,
    forwardedFromId: forwardId,
    isEdited: json?.is_edited === true || isEditedByTimestamp,
    isDeleted: json?.is_deleted === true || Boolean(json?.deleted_at),
    isPinned: json?.is_pinned === true,
    reactions,
    readStatus: [],
    createdAt,
    updatedAt,
    clientMessageId: json?.clientMessageId?.toString() ?? null,
    isOptimistic: false,
  };
}

function sortMessagesChronological(list: ChatMessage[]): ChatMessage[] {
  return [...list].sort((a, b) => {
    const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
    const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
    return ta - tb;
  });
}

function generateUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface ChatState {
  groupsState: StateEnum;
  requestsState: StateEnum;
  currentWorkspaceSlug: string | null;
  activeGroupId: string | null;
  isSocketConnected: boolean;
  lastSocketError: string | null;
  groupMap: Record<string, ChatGroup>;
  membersById: Record<string, Record<string, any>>;
  lastMessages: Record<string, LastMessageItem>;
  unreadCounts: Record<string, number>;
  messagesByGroup: Record<string, ChatMessage[]>;
  nextCursorByGroup: Record<string, string | null>;
  hasMoreByGroup: Record<string, boolean>;
  loadingMessagesByGroup: Record<string, boolean>;
  attachmentsByGroup: Record<string, GroupAttachment[]>;
  logsByGroup: Record<string, ChatGroupLog[]>;
  typingUsersByGroup: Record<string, string[]>;
  receivedRequests: ChatRequest[];
  sentRequests: ChatRequest[];
  replyingTo: ChatMessage | null;
  editingMessage: ChatMessage | null;
}

const initialState: ChatState = {
  groupsState: StateEnum.empty,
  requestsState: StateEnum.empty,
  currentWorkspaceSlug: null,
  activeGroupId: null,
  isSocketConnected: false,
  lastSocketError: null,
  groupMap: {},
  membersById: {},
  lastMessages: {},
  unreadCounts: {},
  messagesByGroup: {},
  nextCursorByGroup: {},
  hasMoreByGroup: {},
  loadingMessagesByGroup: {},
  attachmentsByGroup: {},
  logsByGroup: {},
  typingUsersByGroup: {},
  receivedRequests: [],
  sentRequests: [],
  replyingTo: null,
  editingMessage: null,
};

async function fetchAllChatMembers(slug: string): Promise<any[]> {
  const all: any[] = [];
  const limit = 100;
  let offset = 0;
  const baseUrl = APIs.getWorkspaceMembers(slug);
  const sep = baseUrl.includes('?') ? '&' : '?';

  for (let page = 0; page < 25; page++) {
    const res = await apiRequest({
      url: `${baseUrl}${sep}limit=${limit}&offset=${offset}`,
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const raw = res.data;
    if (Array.isArray(raw)) {
      all.push(...raw);
      break;
    }
    if (raw && typeof raw === 'object') {
      all.push(...extractList(raw));
      if (raw.next && String(raw.next).length > 0) {
        offset += limit;
        continue;
      }
    }
    break;
  }
  return all;
}

export const initializeChatWorkspace = createAsyncThunk<
  {
    slug: string;
    groups: ChatGroup[];
    lastMessages: LastMessageItem[];
    receivedRequests: ChatRequest[];
    sentRequests: ChatRequest[];
    membersById: Record<string, Record<string, any>>;
  },
  { slug: string }
>('chat/initializeWorkspace', async ({ slug }, { rejectWithValue }) => {
  try {
    chatSocketService.connect(slug);
    const [groupsRes, lastRes, recRes, sentRes, rawMembers] = await Promise.all([
      apiRequest({
        url: APIs.chatGroups(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      }),
      apiRequest({
        url: APIs.chatLastMessages(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      }).catch(() => ({ data: [] })),
      apiRequest({
        url: APIs.chatRequestsReceived(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      }).catch(() => ({ data: [] })),
      apiRequest({
        url: APIs.chatRequestsSent(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      }).catch(() => ({ data: [] })),
      fetchAllChatMembers(slug).catch(() => []),
    ]);

    const rawGroupList = extractList(groupsRes.data);
    const groups = rawGroupList.map(parseChatGroup);
    const rawLastList = extractList(lastRes.data);
    const lastMessages: LastMessageItem[] = rawLastList.map((item: any) => {
      const groupId = extractId(item.group);
      let lastMsg: ChatMessage | null = null;
      if (item.last_message && typeof item.last_message === 'object') {
        lastMsg = parseChatMessage({
          ...item.last_message,
          group: item.last_message.group || groupId,
        });
      }
      return {
        groupId,
        isLastActive: Boolean(item.is_last_active),
        lastMessage: lastMsg,
        unreadCount: Number(item.unread_count ?? 0),
      };
    });

    const parseReq = (r: any): ChatRequest => ({
      id: String(r?.id ?? ''),
      sender: extractId(r?.sender ?? r?.created_by),
      receiver: extractId(r?.receiver ?? r?.user),
      status: String(r?.status ?? r?.request_status ?? 'pending'),
      createdAt: r?.created_at?.toString() ?? null,
      updatedAt: r?.updated_at?.toString() ?? null,
    });

    const membersById: Record<string, Record<string, any>> = {};
    rawGroupList.forEach((g: any) => {
      if (Array.isArray(g?.members)) {
        g.members.forEach((m: any) => collectMemberIntoMap(m, membersById));
      }
      if (Array.isArray(g?.member_details)) {
        g.member_details.forEach((m: any) =>
          collectMemberIntoMap(m, membersById),
        );
      }
    });
    rawLastList.forEach((item: any) => {
      const sender = item?.last_message?.sender;
      if (sender && typeof sender === 'object') {
        collectMemberIntoMap(sender, membersById);
      }
    });
    normalizeMembers(rawMembers).forEach(wm => {
      const inner = wm?.member;
      if (inner?.id) {
        const key = String(inner.id);
        const existing = membersById[key] ?? {};
        const avatar =
          (typeof inner.avatar === 'string' && inner.avatar.trim()) ||
          (typeof existing.avatar === 'string' && existing.avatar.trim()) ||
          '';
        const avatarUrl =
          (typeof inner.avatar_url === 'string' && inner.avatar_url.trim()) ||
          (typeof existing.avatar_url === 'string' &&
            existing.avatar_url.trim()) ||
          avatar;
        membersById[key] = {
          ...existing,
          ...inner,
          avatar,
          avatar_url: avatarUrl,
        };
      }
    });

    return {
      slug,
      groups,
      lastMessages,
      receivedRequests: extractList(recRes.data).map(parseReq),
      sentRequests: extractList(sentRes.data).map(parseReq),
      membersById,
    };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchChatMessages = createAsyncThunk<
  {
    groupId: string;
    messages: ChatMessage[];
    nextCursor: string | null;
    hasMore: boolean;
    appendOlder: boolean;
  },
  { slug: string; groupId: string; cursor?: string | null }
>(
  'chat/fetchMessages',
  async ({ slug, groupId, cursor }, { rejectWithValue }) => {
    try {
      let url = APIs.chatMessages(slug, groupId);
      if (cursor) {
        url += `?cursor=${encodeURIComponent(cursor)}`;
      }
      const res = await apiRequest({
        url,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const rawList = Array.isArray(res.data)
        ? res.data
        : res.data?.results ?? [];
      const messages = sortMessagesChronological(rawList.map(parseChatMessage));
      const rawNextCursor = res.data?.next_cursor;
      const trimmedNextCursor =
        rawNextCursor != null ? String(rawNextCursor).trim() : '';
      const candidateCursor =
        trimmedNextCursor.length > 0 ? trimmedNextCursor : null;
      const serverHasNext =
        typeof res.data?.next_page_results === 'boolean'
          ? res.data.next_page_results
          : Boolean(candidateCursor);
      const hasMore =
        rawList.length > 0 &&
        serverHasNext &&
        candidateCursor !== null &&
        candidateCursor !== (cursor ?? null);
      const nextCursor = hasMore ? candidateCursor : null;
      return {
        groupId,
        messages,
        nextCursor,
        hasMore,
        appendOlder: Boolean(cursor),
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchGroupAttachments = createAsyncThunk<
  { groupId: string; attachments: GroupAttachment[] },
  { slug: string; groupId: string }
>('chat/fetchAttachments', async ({ slug, groupId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.chatAttachments(slug, groupId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
    const flattened: GroupAttachment[] = [];
    list.forEach((item: any) => {
      if (item && typeof item === 'object' && (Array.isArray(item.attachment) || Array.isArray(item.attachments))) {
        const nested = parseAttachments(item.attachments ?? item.attachment);
        nested.forEach(att => {
          flattened.push({
            ...att,
            sender: att.sender || (item.sender ? extractId(item.sender) : null),
            createdAt: att.createdAt || item.created_at?.toString() || null,
            messageId: att.messageId || item.id?.toString() || null,
          });
        });
      } else if (item && typeof item === 'object' && typeof item.content === 'string') {
        const inlineSrcs = extractInlineImageSrcs(item.content);
        inlineSrcs.forEach((src, idx) => {
          flattened.push({
            id: src.includes('/') ? `inline-${item.id ?? idx}-${src.slice(-10)}` : src,
            asset: src,
            assetUrl: src,
            fileName: 'Image',
            fileType: 'image/png',
            sender: item.sender ? extractId(item.sender) : null,
            createdAt: item.created_at?.toString() ?? null,
            messageId: item.id?.toString() ?? null,
          });
        });
      } else {
        flattened.push(...parseAttachments([item]));
      }
    });
    return { groupId, attachments: flattened };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchGroupLogs = createAsyncThunk<
  { groupId: string; logs: ChatGroupLog[] },
  { slug: string; groupId: string }
>('chat/fetchLogs', async ({ slug, groupId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: `${APIs.chatGroupLog(slug)}?group__id=${encodeURIComponent(groupId)}`,
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const logs: ChatGroupLog[] = extractList(res.data).map((j: any) =>
      parseChatGroupLog(j, groupId),
    );
    return { groupId, logs };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const uploadChatAttachment = createAsyncThunk<
  GroupAttachment,
  { slug: string; uri: string; name: string; type: string }
>('chat/uploadAttachment', async ({ slug, uri, name, type }, { rejectWithValue }) => {
  try {
    const formData = new FormData();
    formData.append('file', { uri, name, type } as any);
    formData.append('entity_identifier', `temp-${Date.now()}`);
    formData.append('entity_type', 'CHAT_ATTACHMENT');
    const res = await uploadMultipart({
      url: APIs.chatAssetUpload(slug),
      formData,
    });
    const uploaded = parseAttachments([res.data])[0];
    return {
      ...uploaded,
      id: uploaded?.id || String(res.data?.asset_id ?? res.data?.id ?? ''),
      localUri: uri,
      fileName: uploaded?.fileName || name,
      fileType: uploaded?.fileType || type,
    };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const createChatGroup = createAsyncThunk<
  ChatGroup,
  { slug: string; name?: string; members: string[]; isPrivate?: boolean }
>(
  'chat/createGroup',
  async ({ slug, name, members, isPrivate = false }, { rejectWithValue }) => {
    try {
      const trimmedName = name?.trim();
      const isGroupChat = Boolean(trimmedName);

      // Ensure live WebSocket connection (timely-fronted creates groups & DMs over WS)
      if (!chatSocketService.isConnected) {
        chatSocketService.connect(slug);
        for (let i = 0; i < 12; i++) {
          if (chatSocketService.isConnected) break;
          await sleep(200);
        }
      }

      if (chatSocketService.isConnected) {
        const createdGroupId = await new Promise<string | null>(
          (resolve, reject) => {
            let settled = false;
            const timer = setTimeout(() => {
              if (settled) return;
              settled = true;
              unsub();
              resolve(null);
            }, 6000);

            const unsub = chatSocketService.onEvent(event => {
              if (settled) return;
              const type = String(event?.type ?? '');
              const intent = String(event?.intent ?? event?.intend ?? '');
              if (type === 'error' && event?.message) {
                settled = true;
                clearTimeout(timer);
                unsub();
                reject(new Error(String(event.message)));
                return;
              }
              if (type === 'group' && intent === 'create') {
                const gid = String(
                  event?.id ?? event?.group_id ?? event?.result?.id ?? '',
                );
                if (gid) {
                  settled = true;
                  clearTimeout(timer);
                  unsub();
                  resolve(gid);
                }
              }
            });

            // Matches timely-fronted create-group-modal & search-user-modal verbatim
            const wsPayload = isGroupChat
              ? {
                  type: 'group',
                  intend: 'create',
                  name: trimmedName,
                  members,
                }
              : {
                  type: 'group',
                  intent: 'create',
                  is_private: true,
                  members,
                };

            const sent = chatSocketService.send(wsPayload);
            if (!sent) {
              settled = true;
              clearTimeout(timer);
              unsub();
              resolve(null);
            }
          },
        );

        if (createdGroupId) {
          chatSocketService.send({
            type: 'group',
            intent: 'join_group',
            group_id: createdGroupId,
          });
          try {
            const detailRes = await apiRequest({
              url: APIs.chatGroupDetails(slug, createdGroupId),
              method: HttpMethod.get,
              hasAuth: true,
              hasBody: false,
            });
            return parseChatGroup(detailRes.data);
          } catch {
            // Fallback: fetch full groups list to locate the created group
            const listRes = await apiRequest({
              url: APIs.chatGroups(slug),
              method: HttpMethod.get,
              hasAuth: true,
              hasBody: false,
            });
            const found = extractList(listRes.data)
              .map(parseChatGroup)
              .find(g => g.id === createdGroupId);
            if (found) return found;
            return {
              id: createdGroupId,
              name: trimmedName ?? null,
              groupName: trimmedName ?? null,
              isPrivate: !isGroupChat || isPrivate,
              members,
              isPinned: false,
              isMuted: false,
              isIntegration: false,
            };
          }
        }
      }

      // Fallback REST call (note: timely-fronted backend primarily expects WS)
      const body: Record<string, any> = {
        members,
        is_private: isPrivate,
      };
      if (trimmedName) {
        body.name = trimmedName;
        body.group_name = trimmedName;
      }
      const res = await apiRequest({
        url: APIs.chatGroups(slug),
        method: HttpMethod.post,
        hasAuth: true,
        data: body,
      });
      const created = parseChatGroup(res.data);
      chatSocketService.send({
        type: 'group',
        intent: 'join_group',
        group_id: created.id,
      });
      return created;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const togglePinChatGroup = createAsyncThunk<
  ChatGroup,
  { slug: string; group: ChatGroup }
>('chat/togglePin', async ({ slug, group }, { rejectWithValue }) => {
  try {
    if (group.isPinned && group.pinId) {
      await apiRequest({
        url: APIs.chatPinDetail(slug, group.pinId),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      return { ...group, isPinned: false, pinId: null };
    }
    const res = await apiRequest({
      url: APIs.chatPin(slug),
      method: HttpMethod.post,
      hasAuth: true,
      data: { group: group.id },
    });
    return { ...group, isPinned: true, pinId: String(res.data?.id ?? '') };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const toggleMuteChatGroup = createAsyncThunk<
  ChatGroup,
  { slug: string; group: ChatGroup }
>('chat/toggleMute', async ({ slug, group }, { rejectWithValue }) => {
  try {
    if (group.isMuted && group.muteId) {
      await apiRequest({
        url: APIs.chatMuteDetail(slug, group.muteId),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      return { ...group, isMuted: false, muteId: null };
    }
    const res = await apiRequest({
      url: APIs.chatMute(slug),
      method: HttpMethod.post,
      hasAuth: true,
      data: { group: group.id },
    });
    return { ...group, isMuted: true, muteId: String(res.data?.id ?? '') };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const sendChatRequest = createAsyncThunk<
  ChatRequest,
  { slug: string; receiverId: string }
>('chat/sendRequest', async ({ slug, receiverId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.chatRequestCreate(slug),
      method: HttpMethod.post,
      hasAuth: true,
      data: { receiver: receiverId },
    });
    const r = res.data ?? {};
    return {
      id: String(r.id ?? ''),
      sender: extractId(r.sender ?? r.created_by),
      receiver: extractId(r.receiver ?? r.user),
      status: String(r.status ?? 'pending'),
      createdAt: r.created_at?.toString() ?? null,
    };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const respondChatRequest = createAsyncThunk<
  { requestId: string; status: string },
  { slug: string; requestId: string; status: 'accepted' | 'rejected' }
>(
  'chat/respondRequest',
  async ({ slug, requestId, status }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.chatRequestAction(slug, requestId),
        method: HttpMethod.patch,
        hasAuth: true,
        data: { status },
      });
      if (status === 'accepted') {
        await dispatch(initializeChatWorkspace({ slug }));
      }
      return { requestId, status };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(() => resolve(), ms));

const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearAllTypingTimers(): void {
  typingTimers.forEach(t => clearTimeout(t));
  typingTimers.clear();
}

export const fetchChatGroups = createAsyncThunk<
  { groups: ChatGroup[]; membersById: Record<string, Record<string, any>> },
  { slug: string }
>('chat/fetchGroups', async ({ slug }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.chatGroups(slug),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const rawGroupList = extractList(res.data);
    const membersById: Record<string, Record<string, any>> = {};
    rawGroupList.forEach((g: any) => {
      if (Array.isArray(g?.members)) {
        g.members.forEach((m: any) => collectMemberIntoMap(m, membersById));
      }
      if (Array.isArray(g?.member_details)) {
        g.member_details.forEach((m: any) =>
          collectMemberIntoMap(m, membersById),
        );
      }
    });
    return { groups: rawGroupList.map(parseChatGroup), membersById };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchChatGroupDetails = createAsyncThunk<
  { group: ChatGroup; membersById: Record<string, Record<string, any>> },
  { slug: string; groupId: string }
>('chat/fetchGroupDetails', async ({ slug, groupId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.chatGroupDetails(slug, groupId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const raw = res.data;
    const membersById: Record<string, Record<string, any>> = {};
    if (Array.isArray(raw?.members)) {
      raw.members.forEach((m: any) => collectMemberIntoMap(m, membersById));
    }
    if (Array.isArray(raw?.member_details)) {
      raw.member_details.forEach((m: any) =>
        collectMemberIntoMap(m, membersById),
      );
    }
    return { group: parseChatGroup(raw), membersById };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const openChatGroup = createAsyncThunk<
  void,
  { slug: string; groupId: string; currentUserId: string }
>('chat/openGroup', async ({ slug, groupId, currentUserId }, { dispatch, getState }) => {
  dispatch(setActiveGroupId(groupId));
  const preState: any = getState();
  if (!chatSocketService.isConnected) {
    chatSocketService.connect(slug);
  }
  const tasks: Array<Promise<any>> = [
    dispatch(fetchChatMessages({ slug, groupId })),
    dispatch(fetchGroupLogs({ slug, groupId })),
    dispatch(fetchChatGroupDetails({ slug, groupId })),
  ];
  if (!preState?.chat?.groupMap?.[groupId]) {
    tasks.push(dispatch(fetchChatGroups({ slug })));
  }
  await Promise.all(tasks);
  const state: any = getState();
  const list: ChatMessage[] = state?.chat?.messagesByGroup?.[groupId] ?? [];
  const last = list[list.length - 1];
  if (last?.id && !last.isOptimistic && currentUserId) {
    chatSocketService.send({
      type: 'message',
      intent: 'read_status',
      group_id: groupId,
      message_id: last.id,
      sender: currentUserId,
    });
  }
});

export const searchGroupMessages = createAsyncThunk<
  ChatMessage[],
  { slug: string; groupId: string; query: string }
>(
  'chat/searchMessages',
  async ({ slug, groupId, query }, { rejectWithValue }) => {
    try {
      const trimmed = query.trim();
      if (!trimmed) return [];
      const res = await apiRequest({
        url: `${APIs.chatMessages(slug, groupId)}?search=${encodeURIComponent(trimmed)}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const rawList = Array.isArray(res.data)
        ? res.data
        : res.data?.results ?? [];
      return sortMessagesChronological(rawList.map(parseChatMessage));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const addMembersToGroup = createAsyncThunk<
  ChatGroup | null,
  { slug: string; groupId: string; members: string[] }
>('chat/addMembers', async ({ slug, groupId, members }, { rejectWithValue }) => {
  try {
    if (members.length === 0) return null;
    const sent = chatSocketService.send({
      type: 'group',
      intent: 'add_member',
      group_id: groupId,
      members,
    });
    if (!sent) {
      return rejectWithValue('Not connected to live chat. Please try again.');
    }
    await sleep(450);
    const res = await apiRequest({
      url: APIs.chatGroupDetails(slug, groupId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return parseChatGroup(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const removeMemberFromGroup = createAsyncThunk<
  { groupId: string; userId: string; isSelf: boolean },
  { slug: string; groupId: string; userId: string; currentUserId: string }
>(
  'chat/removeMember',
  async ({ groupId, userId, currentUserId }, { rejectWithValue }) => {
    const sent = chatSocketService.send({
      type: 'group',
      intent: 'remove_member',
      group_id: groupId,
      member: userId,
    });
    if (!sent) {
      return rejectWithValue('Not connected to live chat. Please try again.');
    }
    return {
      groupId,
      userId,
      isSelf: Boolean(currentUserId && userId === currentUserId),
    };
  },
);

export const updateChatGroupAvatar = createAsyncThunk<
  ChatGroup,
  { slug: string; groupId: string; uri: string; name: string; type: string }
>(
  'chat/updateGroupAvatar',
  async ({ slug, groupId, uri, name, type }, { rejectWithValue }) => {
    try {
      const formData = new FormData();
      formData.append('file', { uri, name, type } as any);
      formData.append('entity_identifier', `temp-${Date.now()}`);
      formData.append('entity_type', 'CHAT_ATTACHMENT');
      const uploadRes = await uploadMultipart({
        url: APIs.chatAssetUpload(slug),
        formData,
      });
      const uploaded = parseAttachments([uploadRes.data])[0];
      const avatarUrl = uploaded?.asset || uploaded?.assetUrl;
      if (!avatarUrl) {
        return rejectWithValue('Upload did not return an asset path');
      }
      const res = await apiRequest({
        url: APIs.chatGroupDetails(slug, groupId),
        method: HttpMethod.patch,
        hasAuth: true,
        data: { group_avatar: avatarUrl },
      });
      return parseChatGroup(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const processChatSocketEvent = createAsyncThunk<
  void,
  { event: Record<string, any>; currentUserId: string }
>('chat/processSocketEvent', async ({ event, currentUserId }, { dispatch, getState }) => {
  dispatch(handleChatSocketEvent({ event, currentUserId }));

  const type = String(event.type ?? '');
  if (type === 'typing') {
    const groupId = String(event.group ?? event.group_id ?? '');
    const senderId = String(event.sender ?? '');
    if (!groupId || !senderId || senderId === currentUserId) return;
    const key = `${groupId}:${senderId}`;
    const prevTimer = typingTimers.get(key);
    if (prevTimer) clearTimeout(prevTimer);
    typingTimers.set(
      key,
      setTimeout(() => {
        typingTimers.delete(key);
        dispatch(clearTypingUser({ groupId, userId: senderId }));
      }, 5000),
    );
    return;
  }

  if (type === 'group') {
    const state: any = getState();
    const slug: string | null = state?.chat?.currentWorkspaceSlug ?? null;
    const activeGroupId: string | null = state?.chat?.activeGroupId ?? null;
    if (!slug) return;
    const intent = String(event.intent ?? '');

    if (intent === 'create') {
      const groupId = String(event.group_id ?? event.id ?? '');
      if (groupId) {
        chatSocketService.send({
          type: 'group',
          intent: 'join_group',
          group_id: groupId,
        });
      }
      await dispatch(fetchChatGroups({ slug }));
      return;
    }

    if (intent === 'remove_member') {
      const groupId = String(event.group_id ?? event.result?.id ?? '');
      const removedUser = String(event.member ?? '');
      if (removedUser && removedUser === currentUserId && groupId) {
        chatSocketService.send({
          type: 'group',
          intent: 'discard_group',
          group_id: groupId,
        });
        dispatch(removeGroupById(groupId));
        return;
      }
    }

    if (
      intent === 'new_log' ||
      intent === 'latest_info' ||
      intent === 'updateGroupMembers' ||
      intent === 'add_member' ||
      intent === 'remove_member'
    ) {
      await dispatch(fetchChatGroups({ slug }));
      const groupId = String(
        event.group_id ?? event.group ?? event.result?.id ?? '',
      );
      if (groupId && groupId === activeGroupId) {
        dispatch(fetchGroupLogs({ slug, groupId }));
      }
    }
  }
});

export const renameChatGroup = createAsyncThunk<
  ChatGroup,
  { slug: string; groupId: string; name: string }
>(
  'chat/renameGroup',
  async ({ slug, groupId, name }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.chatGroupDetails(slug, groupId),
        method: HttpMethod.patch,
        hasAuth: true,
        data: { group_name: name, name },
      });
      return parseChatGroup(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setSocketConnected(state, action: PayloadAction<boolean>) {
      state.isSocketConnected = action.payload;
      if (action.payload) {
        state.lastSocketError = null;
      }
    },
    clearSocketError(state) {
      state.lastSocketError = null;
    },
    setActiveGroupId(state, action: PayloadAction<string | null>) {
      state.activeGroupId = action.payload;
      if (action.payload) {
        state.unreadCounts[action.payload] = 0;
      }
      state.replyingTo = null;
      state.editingMessage = null;
    },
    setReplyingTo(state, action: PayloadAction<ChatMessage | null>) {
      state.replyingTo = action.payload;
      if (action.payload) state.editingMessage = null;
    },
    setEditingMessage(state, action: PayloadAction<ChatMessage | null>) {
      state.editingMessage = action.payload;
      if (action.payload) state.replyingTo = null;
    },
    sendMessageOptimistic(
      state,
      action: PayloadAction<{
        groupId: string;
        text: string;
        currentUserId: string;
        attachments?: GroupAttachment[];
        replyToId?: string | null;
      }>,
    ) {
      const { groupId, text, currentUserId, attachments = [], replyToId } =
        action.payload;
      const html = wrapHtml(text);
      if (!html && attachments.length === 0) return;

      const clientMsgId = generateUuid();
      const nowIso = new Date().toISOString();
      const target = replyToId
        ? (state.messagesByGroup[groupId] ?? []).find(m => m.id === replyToId)
        : undefined;
      const optimistic: ChatMessage = {
        id: `temp-${clientMsgId}`,
        group: groupId,
        sender: currentUserId,
        content: html,
        attachments,
        replyTo: target
          ? {
            id: target.id,
            sender: target.sender,
            content: target.content,
            attachments: target.attachments,
            createdAt: target.createdAt,
            isDeleted: target.isDeleted,
          }
          : null,
        replyToId: replyToId ?? null,
        isForwarded: false,
        isEdited: false,
        isDeleted: false,
        isPinned: false,
        reactions: [],
        readStatus: [],
        createdAt: nowIso,
        updatedAt: nowIso,
        clientMessageId: clientMsgId,
        isOptimistic: true,
      };
      state.messagesByGroup[groupId] = [
        ...(state.messagesByGroup[groupId] ?? []),
        optimistic,
      ];
      state.lastMessages[groupId] = {
        groupId,
        isLastActive: true,
        lastMessage: optimistic,
        unreadCount: 0,
      };
      state.replyingTo = null;

      const attachmentIds = attachments
        .map(a => (a.id ? a.id : a.asset ?? ''))
        .filter(Boolean);

      const sent = chatSocketService.send({
        type: 'message',
        content: html,
        group_id: groupId,
        reply_to: replyToId ?? null,
        clientMessageId: clientMsgId,
        attachments: attachmentIds,
        browser_data: { platform: Platform.OS },
      });
      if (!sent) {
        state.lastSocketError = 'Unable to send message while reconnecting.';
      }
    },
    editMessageOptimistic(
      state,
      action: PayloadAction<{
        groupId: string;
        message: ChatMessage;
        newText: string;
      }>,
    ) {
      const { groupId, message, newText } = action.payload;
      const html = wrapHtml(newText);
      if (!html) return;
      const createdMs = message.createdAt ? Date.parse(message.createdAt) : 0;
      const nextUpdatedIso = new Date(
        Math.max(Date.now(), (Number.isNaN(createdMs) ? 0 : createdMs) + 3000),
      ).toISOString();
      state.messagesByGroup[groupId] = (state.messagesByGroup[groupId] ?? []).map(
        m =>
          m.id === message.id
            ? { ...m, content: html, isEdited: true, updatedAt: nextUpdatedIso }
            : m,
      );
      if (state.lastMessages[groupId]?.lastMessage?.id === message.id) {
        state.lastMessages[groupId] = {
          ...state.lastMessages[groupId],
          lastMessage: {
            ...state.lastMessages[groupId].lastMessage!,
            content: html,
            isEdited: true,
            updatedAt: nextUpdatedIso,
          },
        };
      }
      state.editingMessage = null;
      const sent = chatSocketService.send({
        type: 'message',
        intent: 'update',
        content: html,
        message_id: message.id,
        reply_to: message.replyToId,
        forwarded_from: message.forwardedFromId,
        is_forwarded: message.isForwarded,
        group_id: groupId,
        attachments: message.attachments.map(a => a.id || a.asset || '').filter(Boolean),
      });
      if (!sent) {
        state.lastSocketError = 'Unable to edit message while reconnecting.';
      }
    },
    deleteMessageOptimistic(
      state,
      action: PayloadAction<{
        groupId: string;
        message: ChatMessage;
        currentUserId: string;
      }>,
    ) {
      const { groupId, message, currentUserId } = action.payload;
      state.messagesByGroup[groupId] = (state.messagesByGroup[groupId] ?? []).map(
        m => (m.id === message.id ? { ...m, isDeleted: true, content: '' } : m),
      );
      if (state.lastMessages[groupId]?.lastMessage?.id === message.id) {
        state.lastMessages[groupId] = {
          ...state.lastMessages[groupId],
          lastMessage: {
            ...state.lastMessages[groupId].lastMessage!,
            isDeleted: true,
            content: '',
          },
        };
      }
      const sent = chatSocketService.send({
        type: 'message',
        intent: 'delete',
        message_id: message.id,
        group_id: groupId,
        sender: currentUserId,
      });
      if (!sent) {
        state.lastSocketError = 'Unable to delete message while reconnecting.';
      }
    },
    forwardChatMessage(
      state,
      action: PayloadAction<{
        message: ChatMessage;
        targetGroupIds: string[];
        note?: string;
      }>,
    ) {
      const { message, targetGroupIds, note = '' } = action.payload;
      if (!targetGroupIds.length || !message.id) return;
      const html = note.trim() ? wrapHtml(note) : '';
      const sent = chatSocketService.send({
        type: 'message',
        intent: 'create',
        content: html,
        is_forwarded: true,
        forward_members: targetGroupIds,
        forwarded_from: message.id,
      });
      if (!sent) {
        state.lastSocketError = 'Unable to forward message while reconnecting.';
      }
    },
    toggleReactionOptimistic(
      state,
      action: PayloadAction<{
        groupId: string;
        message: ChatMessage;
        rawEmoji: string;
        currentUserId: string;
      }>,
    ) {
      const { groupId, message, rawEmoji, currentUserId } = action.payload;
      const targetDisplay = formatReactionEmoji(rawEmoji);
      const codepoint = toReactionCodepoint(rawEmoji);
      const alreadyReacted = message.reactions.some(
        r =>
          r.user === currentUserId &&
          formatReactionEmoji(r.emoji) === targetDisplay,
      );
      // Optimistically match backend single-reaction-per-user semantics
      const list = state.messagesByGroup[groupId];
      if (list) {
        const idx = list.findIndex(m => m.id === message.id);
        if (idx >= 0) {
          const filtered = list[idx].reactions.filter(
            r => r.user !== currentUserId,
          );
          if (!alreadyReacted) {
            filtered.push({
              id: `temp-r-${currentUserId}`,
              emoji: codepoint,
              user: currentUserId,
              message: message.id,
              group: groupId,
            });
          }
          list[idx] = { ...list[idx], reactions: filtered };
        }
      }
      const sent = chatSocketService.send({
        type: 'reaction',
        intent: alreadyReacted ? 'delete' : 'create',
        message_id: message.id,
        emoji: codepoint,
        group_id: groupId,
      });
      if (!sent) {
        state.lastSocketError = 'Unable to update reaction while reconnecting.';
      }
    },
    handleChatSocketEvent(
      state,
      action: PayloadAction<{
        event: Record<string, any>;
        currentUserId: string;
      }>,
    ) {
      const { event, currentUserId } = action.payload;
      const type = String(event.type ?? '');
      if (type === 'error') {
        state.lastSocketError = event.message?.toString() ?? 'Chat error';
        return;
      }

      if (type === 'typing') {
        const groupId = String(event.group ?? event.group_id ?? '');
        const senderId = String(event.sender ?? '');
        if (!groupId || !senderId || senderId === currentUserId) return;
        const current = state.typingUsersByGroup[groupId] ?? [];
        if (!current.includes(senderId)) {
          state.typingUsersByGroup[groupId] = [...current, senderId];
        }
        return;
      }

      if (type === 'reaction') {
        const intent = String(event.intent ?? 'create').toLowerCase();
        const groupId = extractId(event.group ?? event.group_id);
        const msgId = extractId(event.message ?? event.message_id);
        const list = state.messagesByGroup[groupId];
        if (!list) return;
        const idx = list.findIndex(m => m.id === msgId);
        if (idx === -1) return;
        const userId = extractId(event.user ?? event.sender);
        const emoji = String(event.emoji ?? '');
        const reactionId = String(event.id ?? event.reaction_id ?? '');
        let reactions = [...list[idx].reactions];
        if (intent === 'delete' || intent === 'remove') {
          // Backend enforces one reaction per user per message (matches timely-fronted message.store.ts):
          // delete may omit emoji or id, so match by reactionId OR userId.
          reactions = reactions.filter(
            r =>
              !(
                (reactionId && r.id === reactionId) ||
                (userId && r.user === userId)
              ),
          );
        } else {
          const newR: ChatReaction = {
            id: reactionId,
            emoji,
            user: userId,
            message: msgId,
            group: groupId,
          };
          const existingIdx = reactions.findIndex(r => r.user === newR.user);
          if (existingIdx >= 0) reactions[existingIdx] = newR;
          else reactions.push(newR);
        }
        list[idx] = { ...list[idx], reactions };
        return;
      }

      if (type === 'message') {
        const intent = String(event.intent ?? '');
        const groupId = String(event.group ?? event.group_id ?? '');
        if (intent === 'delete') {
          const msgId = String(event.message_id ?? event.id ?? '');
          if (state.messagesByGroup[groupId]) {
            state.messagesByGroup[groupId] = state.messagesByGroup[groupId].map(
              m => (m.id === msgId ? { ...m, isDeleted: true, content: '' } : m),
            );
          }
          if (state.lastMessages[groupId]?.lastMessage?.id === msgId) {
            state.lastMessages[groupId] = {
              ...state.lastMessages[groupId],
              lastMessage: {
                ...state.lastMessages[groupId].lastMessage!,
                isDeleted: true,
                content: '',
              },
            };
          }
          return;
        }
        if (intent === 'read_status') {
          const readerId = String(event.user ?? event.sender ?? '');
          const lastReadMsgId =
            event.last_read_message?.toString() ??
            event.message_id?.toString() ??
            null;
          const updatedAt =
            event.updated_at?.toString() ??
            event.read_at?.toString() ??
            new Date().toISOString();
          if (readerId === currentUserId && groupId) {
            state.unreadCounts[groupId] = 0;
          }
          if (groupId && readerId && state.groupMap[groupId]) {
            const existingRs = state.groupMap[groupId].readStatus ?? [];
            state.groupMap[groupId] = {
              ...state.groupMap[groupId],
              readStatus: [
                ...existingRs.filter(rs => rs.user !== readerId),
                {
                  user: readerId,
                  lastReadMessage: lastReadMsgId,
                  updatedAt,
                },
              ],
            };
          }
          return;
        }

        const rawMsg =
          event.message && typeof event.message === 'object' ? event.message : event;
        if (rawMsg?.sender && typeof rawMsg.sender === 'object') {
          collectMemberIntoMap(rawMsg.sender, state.membersById);
        }
        const parsed = parseChatMessage(rawMsg);
        const targetGroup = parsed.group || groupId;
        if (!targetGroup || !parsed.id) return;

        const clientId = String(
          event.clientMessageId ?? parsed.clientMessageId ?? '',
        );
        const existingList = state.messagesByGroup[targetGroup] ?? [];
        const tempIdx = clientId
          ? existingList.findIndex(
            m => m.clientMessageId === clientId || m.id === `temp-${clientId}`,
          )
          : -1;

        if (!parsed.replyTo && tempIdx >= 0 && existingList[tempIdx]?.replyTo) {
          parsed.replyTo = existingList[tempIdx].replyTo;
        } else if (!parsed.replyTo && parsed.replyToId) {
          const refMsg = existingList.find(m => m.id === parsed.replyToId);
          if (refMsg) {
            parsed.replyTo = {
              id: refMsg.id,
              sender: refMsg.sender,
              content: refMsg.content,
              attachments: refMsg.attachments,
              createdAt: refMsg.createdAt,
              isDeleted: refMsg.isDeleted,
            };
          }
        }

        if (tempIdx >= 0) {
          const prevAtts = existingList[tempIdx]?.attachments ?? [];
          if (prevAtts.length > 0 && parsed.attachments.length > 0) {
            parsed.attachments = parsed.attachments.map((att, idx) => {
              const matchedPrev =
                prevAtts.find(p => p.id && p.id === att.id) ?? prevAtts[idx];
              return matchedPrev?.localUri
                ? {
                    ...att,
                    localUri: matchedPrev.localUri,
                    fileType: att.fileType || matchedPrev.fileType,
                    fileName: att.fileName || matchedPrev.fileName,
                  }
                : att;
            });
          } else if (prevAtts.length > 0 && parsed.attachments.length === 0) {
            parsed.attachments = prevAtts;
          }
          existingList[tempIdx] = parsed;
          state.messagesByGroup[targetGroup] = [...existingList];
        } else {
          const idIdx = existingList.findIndex(m => m.id === parsed.id);
          if (idIdx >= 0) {
            const prevMsg = existingList[idIdx];
            if (intent === 'update') {
              parsed.isEdited = true;
            } else if (prevMsg.isEdited && !parsed.isEdited) {
              parsed.isEdited = true;
            }
            existingList[idIdx] = parsed;
            state.messagesByGroup[targetGroup] = sortMessagesChronological(existingList);
          } else {
            state.messagesByGroup[targetGroup] = sortMessagesChronological([
              ...existingList,
              parsed,
            ]);
          }
        }

        const currentLast = state.lastMessages[targetGroup]?.lastMessage;
        const currentLastMs = currentLast?.createdAt
          ? Date.parse(currentLast.createdAt)
          : 0;
        const parsedMs = parsed.createdAt ? Date.parse(parsed.createdAt) : 0;
        const shouldUpdateLast =
          !currentLast ||
          currentLast.id === parsed.id ||
          (currentLast.isOptimistic &&
            parsed.clientMessageId &&
            currentLast.clientMessageId === parsed.clientMessageId) ||
          (intent !== 'update' && parsedMs >= currentLastMs);

        if (shouldUpdateLast) {
          state.lastMessages[targetGroup] = {
            groupId: targetGroup,
            isLastActive: true,
            lastMessage: parsed,
            unreadCount: 0,
          };
        }

        if (parsed.sender && state.typingUsersByGroup[targetGroup]) {
          state.typingUsersByGroup[targetGroup] = state.typingUsersByGroup[
            targetGroup
          ].filter(id => id !== parsed.sender);
        }

        if (targetGroup === state.activeGroupId) {
          state.unreadCounts[targetGroup] = 0;
          if (parsed.sender !== currentUserId) {
            chatSocketService.send({
              type: 'message',
              intent: 'read_status',
              group_id: targetGroup,
              message_id: parsed.id,
              sender: currentUserId,
            });
          }
        } else if (parsed.sender !== currentUserId && intent !== 'update') {
          state.unreadCounts[targetGroup] =
            (state.unreadCounts[targetGroup] ?? 0) + 1;
        }
      }

      if (type === 'group') {
        const intent = String(event.intent ?? '');
        if (intent === 'new_log') {
          const logGroupId = String(event.group ?? event.group_id ?? '');
          if (logGroupId) {
            const newLog = parseChatGroupLog(event, logGroupId);
            const existingLogs = state.logsByGroup[logGroupId] ?? [];
            const alreadyExists = existingLogs.some(l => l.id === newLog.id);
            if (!alreadyExists) {
              state.logsByGroup[logGroupId] = [...existingLogs, newLog];
            }
          }
          return;
        }
        // Backend puts group payload in event.result (matches timely-fronted chat-socket/root.tsx)
        const rawGroup =
          event.result && typeof event.result === 'object'
            ? event.result
            : event.group && typeof event.group === 'object'
            ? event.group
            : null;
        if (rawGroup?.id) {
          if (Array.isArray(rawGroup.members)) {
            rawGroup.members.forEach((m: any) =>
              collectMemberIntoMap(m, state.membersById),
            );
          }
          if (Array.isArray(rawGroup.member_details)) {
            rawGroup.member_details.forEach((m: any) =>
              collectMemberIntoMap(m, state.membersById),
            );
          }
          const parsedGroup = parseChatGroup(rawGroup);
          const prev = state.groupMap[parsedGroup.id];
          state.groupMap[parsedGroup.id] = prev
            ? {
                ...prev,
                ...parsedGroup,
                readStatus:
                  parsedGroup.readStatus && parsedGroup.readStatus.length > 0
                    ? parsedGroup.readStatus
                    : prev.readStatus ?? [],
              }
            : parsedGroup;
        }
      }
    },
    clearTypingUser(
      state,
      action: PayloadAction<{ groupId: string; userId: string }>,
    ) {
      const { groupId, userId } = action.payload;
      if (state.typingUsersByGroup[groupId]) {
        state.typingUsersByGroup[groupId] = state.typingUsersByGroup[
          groupId
        ].filter(id => id !== userId);
      }
    },
    removeGroupById(state, action: PayloadAction<string>) {
      const gid = action.payload;
      delete state.groupMap[gid];
      if (state.activeGroupId === gid) {
        state.activeGroupId = null;
      }
    },
    clearChatState(state) {
      clearAllTypingTimers();
      chatSocketService.disconnect();
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(initializeChatWorkspace.pending, state => {
        state.groupsState = StateEnum.loading;
      })
      .addCase(initializeChatWorkspace.fulfilled, (state, action) => {
        state.currentWorkspaceSlug = action.payload.slug;
        const map: Record<string, ChatGroup> = {};
        action.payload.groups.forEach(g => {
          map[g.id] = g;
        });
        state.groupMap = map;
        const nextLastMessages: Record<string, LastMessageItem> = {};
        const nextUnreadCounts: Record<string, number> = {};
        action.payload.lastMessages.forEach(item => {
          nextLastMessages[item.groupId] = item;
          nextUnreadCounts[item.groupId] =
            item.groupId === state.activeGroupId ? 0 : Math.max(0, item.unreadCount);
        });
        state.lastMessages = nextLastMessages;
        state.unreadCounts = nextUnreadCounts;
        state.receivedRequests = action.payload.receivedRequests;
        state.sentRequests = action.payload.sentRequests;
        state.membersById = action.payload.membersById;
        state.groupsState = StateEnum.success;
        state.requestsState = StateEnum.success;
      })
      .addCase(initializeChatWorkspace.rejected, state => {
        state.groupsState = StateEnum.error;
      })
      .addCase(fetchChatMessages.pending, (state, action) => {
        state.loadingMessagesByGroup[action.meta.arg.groupId] = true;
      })
      .addCase(fetchChatMessages.fulfilled, (state, action) => {
        const { groupId, messages, nextCursor, hasMore, appendOlder } =
          action.payload;
        state.loadingMessagesByGroup[groupId] = false;
        if (appendOlder) {
          const existing = state.messagesByGroup[groupId] ?? [];
          const byId = new Map<string, ChatMessage>();
          [...messages, ...existing].forEach(m => byId.set(m.id, m));
          state.messagesByGroup[groupId] = sortMessagesChronological(
            Array.from(byId.values()),
          );
        } else {
          // Preserve any in-flight optimistic messages or newer WS messages received during fetch
          const existing = state.messagesByGroup[groupId] ?? [];
          const fetchedIds = new Set(messages.map(m => m.id));
          const fetchedClientIds = new Set(
            messages.map(m => m.clientMessageId).filter(Boolean),
          );
          const newestFetchedMs = messages.reduce((max, m) => {
            const t = m.createdAt ? Date.parse(m.createdAt) : 0;
            return Number.isNaN(t) ? max : Math.max(max, t);
          }, 0);
          const preserved = existing.filter(m => {
            if (fetchedIds.has(m.id)) return false;
            if (m.clientMessageId && fetchedClientIds.has(m.clientMessageId)) {
              return false;
            }
            if (m.isOptimistic) return true;
            const t = m.createdAt ? Date.parse(m.createdAt) : 0;
            return newestFetchedMs > 0 && t > newestFetchedMs;
          });
          state.messagesByGroup[groupId] =
            preserved.length > 0
              ? sortMessagesChronological([...messages, ...preserved])
              : messages;
        }
        state.nextCursorByGroup[groupId] = nextCursor;
        state.hasMoreByGroup[groupId] = hasMore;
      })
      .addCase(fetchChatMessages.rejected, (state, action) => {
        state.loadingMessagesByGroup[action.meta.arg.groupId] = false;
      })
      .addCase(fetchGroupAttachments.fulfilled, (state, action) => {
        state.attachmentsByGroup[action.payload.groupId] =
          action.payload.attachments;
      })
      .addCase(fetchGroupLogs.fulfilled, (state, action) => {
        state.logsByGroup[action.payload.groupId] = action.payload.logs;
      })
      .addCase(fetchChatGroupDetails.fulfilled, (state, action) => {
        const fetched = action.payload.group;
        if (fetched.id) {
          const prev = state.groupMap[fetched.id];
          state.groupMap[fetched.id] = prev
            ? {
                ...prev,
                ...fetched,
                readStatus:
                  fetched.readStatus && fetched.readStatus.length > 0
                    ? fetched.readStatus
                    : prev.readStatus ?? [],
              }
            : fetched;
        }
        state.membersById = {
          ...state.membersById,
          ...action.payload.membersById,
        };
      })
      .addCase(createChatGroup.fulfilled, (state, action) => {
        state.groupMap[action.payload.id] = action.payload;
      })
      .addCase(togglePinChatGroup.fulfilled, (state, action) => {
        state.groupMap[action.payload.id] = action.payload;
      })
      .addCase(toggleMuteChatGroup.fulfilled, (state, action) => {
        state.groupMap[action.payload.id] = action.payload;
      })
      .addCase(fetchChatGroups.fulfilled, (state, action) => {
        const map: Record<string, ChatGroup> = {};
        action.payload.groups.forEach(g => {
          map[g.id] = g;
        });
        state.groupMap = map;
        state.membersById = {
          ...state.membersById,
          ...action.payload.membersById,
        };
      })
      .addCase(addMembersToGroup.fulfilled, (state, action) => {
        if (action.payload?.id) {
          state.groupMap[action.payload.id] = action.payload;
        }
      })
      .addCase(removeMemberFromGroup.fulfilled, (state, action) => {
        const { groupId, userId, isSelf } = action.payload;
        if (isSelf) {
          delete state.groupMap[groupId];
          if (state.activeGroupId === groupId) {
            state.activeGroupId = null;
          }
        } else if (state.groupMap[groupId]) {
          state.groupMap[groupId] = {
            ...state.groupMap[groupId],
            members: state.groupMap[groupId].members.filter(id => id !== userId),
          };
        }
      })
      .addCase(updateChatGroupAvatar.fulfilled, (state, action) => {
        state.groupMap[action.payload.id] = action.payload;
      })
      .addCase(renameChatGroup.fulfilled, (state, action) => {
        state.groupMap[action.payload.id] = action.payload;
      })
      .addCase(sendChatRequest.fulfilled, (state, action) => {
        state.sentRequests = [action.payload, ...state.sentRequests];
      })
      .addCase(respondChatRequest.fulfilled, (state, action) => {
        state.receivedRequests = state.receivedRequests.map(r =>
          r.id === action.payload.requestId
            ? { ...r, status: action.payload.status }
            : r,
        );
      });
  },
});

export const {
  setSocketConnected,
  clearSocketError,
  setActiveGroupId,
  setReplyingTo,
  setEditingMessage,
  sendMessageOptimistic,
  editMessageOptimistic,
  deleteMessageOptimistic,
  forwardChatMessage,
  toggleReactionOptimistic,
  handleChatSocketEvent,
  clearTypingUser,
  removeGroupById,
  clearChatState,
} = chatSlice.actions;

export default chatSlice.reducer;
