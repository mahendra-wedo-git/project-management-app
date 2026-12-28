import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  CheckCheck,
  Clock,
  ExternalLink,
  Forward,
  Trash2,
} from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { getPaletteColor } from '../../theme/colors';
import { Shadows } from '../../theme/tokens';
import type { ChatMessage, ChatMessageLite } from '../../types/models';
import {
  type ChatMemberRecord,
  formatFileSize,
  getChatAccentIndex,
  getChatMemberAvatar,
  getChatMemberName,
  getFileAccentColor,
  getFileExtension,
  getMessagePreviewText,
  isImageAttachment,
  openExternalUrl,
  resolveChatMediaUrl,
} from '../../utils/chatUtils';
import { formatReactionEmoji, stripHtml } from '../../utils/htmlUtils';
import { formatTime } from '../../utils/timeManager';
import { Avatar } from '../Avatar';
import { CustomText } from '../CustomText';
import { ChatRichText } from './ChatModals';
import { AnimatedScalePressable, ChatMessageEntrance } from './ChatPrimitives';
import { SwipeableReplyRow } from './SwipeableReplyRow';

interface MessageBubbleProps {
  message: ChatMessage;
  isMe: boolean;
  isDm: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  dateHeaderLabel: string;
  currentUserId: string;
  senderMember?: ChatMemberRecord;
  senderName: string;
  highlighted: boolean;
  shouldAnimateEntrance: boolean;
  memberMap: Record<string, ChatMemberRecord>;
  onLongPress: (msg: ChatMessage) => void;
  onReply: (msg: ChatMessage) => void;
  onToggleReaction: (msg: ChatMessage, emoji: string) => void;
  onScrollToMessage: (messageId: string) => void;
  onPreviewImage: (payload: { url: string; title?: string }) => void;
}

const AttachmentImageTile: React.FC<{
  url: string;
  title: string;
  onPress: () => void;
  isMediaOnly?: boolean;
  metaOverlay?: React.ReactNode;
}> = ({ url, title, onPress, isMediaOnly, metaOverlay }) => {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={[
        styles.imageTile,
        { backgroundColor: theme.tertiaryBackgroundDefaultColor },
      ]}>
      <Image
        source={{ uri: url }}
        style={styles.attImage}
        resizeMode="cover"
        onLoadEnd={() => setLoading(false)}
      />
      {loading ? (
        <View style={styles.imageLoaderOverlay}>
          <ActivityIndicator size="small" color={theme.primaryColour} />
        </View>
      ) : null}
      {isMediaOnly && metaOverlay ? (
        <View style={styles.mediaMetaPill}>{metaOverlay}</View>
      ) : null}
      {title ? <View style={styles.srOnly} /> : null}
    </TouchableOpacity>
  );
};

const MessageBubbleInner: React.FC<MessageBubbleProps> = ({
  message,
  isMe,
  isDm,
  isFirstInGroup,
  isLastInGroup,
  dateHeaderLabel,
  currentUserId,
  senderMember,
  senderName,
  highlighted,
  shouldAnimateEntrance,
  memberMap,
  onLongPress,
  onReply,
  onToggleReaction,
  onScrollToMessage,
  onPreviewImage,
}) => {
  const theme = useTheme();
  const pressScale = useSharedValue(1);
  const highlightPulse = useSharedValue(highlighted ? 1 : 0);

  useEffect(() => {
    if (highlighted) {
      highlightPulse.value = withRepeat(
        withTiming(1, { duration: 420 }),
        3,
        true,
      );
    } else {
      highlightPulse.value = withTiming(0, { duration: 220 });
    }
  }, [highlighted, highlightPulse]);

  const bubbleScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const highlightOverlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(highlightPulse.value, [0, 1], [0, 1]),
  }));

  const plain = useMemo(() => stripHtml(message.content), [message.content]);

  const { reactionEntries, myReactions } = useMemo(() => {
    const counts: Record<string, number> = {};
    const mine = new Set<string>();
    message.reactions.forEach(r => {
      const emoji = formatReactionEmoji(r.emoji);
      if (!emoji) return;
      counts[emoji] = (counts[emoji] || 0) + 1;
      if (r.user === currentUserId) {
        mine.add(emoji);
      }
    });
    return {
      reactionEntries: Object.entries(counts),
      myReactions: mine,
    };
  }, [message.reactions, currentUserId]);

  const senderAccentColor = useMemo(
    () =>
      isDm
        ? theme.primaryColour
        : getPaletteColor(getChatAccentIndex(message.sender)),
    [isDm, message.sender, theme.primaryColour],
  );

  // Smart Telegram/iMessage-style asymmetric corner radii for grouped messages
  const bubbleRadiusStyle = useMemo(() => {
    const full = 18;
    const tight = 5;
    if (isMe) {
      return {
        borderTopLeftRadius: full,
        borderBottomLeftRadius: full,
        borderTopRightRadius: isFirstInGroup ? full : tight,
        borderBottomRightRadius: isLastInGroup ? full : tight,
      };
    }
    return {
      borderTopRightRadius: full,
      borderBottomRightRadius: full,
      borderTopLeftRadius: isFirstInGroup ? full : tight,
      borderBottomLeftRadius: isLastInGroup ? full : tight,
    };
  }, [isMe, isFirstInGroup, isLastInGroup]);

  const hasText = plain.length > 0;
  const hasAttachments = message.attachments.length > 0;
  const onlyImages =
    !hasText &&
    !message.isDeleted &&
    !message.replyTo &&
    !message.forwardedFrom &&
    hasAttachments &&
    message.attachments.every(att => isImageAttachment(att));
  const showSenderName = !isMe && !isDm && isFirstInGroup;

  const renderQuoteBox = (quote: ChatMessageLite, isForwardedQuote = false) => {
    const quoteAuthor =
      quote.sender === currentUserId
        ? 'You'
        : getChatMemberName(memberMap[quote.sender]);
    const quoteText = getMessagePreviewText(
      quote.content,
      quote.attachments,
      quote.isDeleted,
    );
    const quoteAtt = quote.attachments?.[0];
    const quoteThumbUrl =
      quoteAtt && isImageAttachment(quoteAtt)
        ? resolveChatMediaUrl(quoteAtt.assetUrl || quoteAtt.asset || '')
        : '';

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => !isForwardedQuote && quote.id && onScrollToMessage(quote.id)}
        style={[
          styles.quoteCard,
          {
            backgroundColor: isMe
              ? 'rgba(255, 255, 255, 0.16)'
              : theme.isDark
              ? 'rgba(255, 255, 255, 0.05)'
              : 'rgba(15, 23, 42, 0.04)',
          },
        ]}>
        <View
          style={[
            styles.quoteAccentBar,
            { backgroundColor: isMe ? '#FFFFFF' : theme.primaryColour },
          ]}
        />
        <View style={styles.quoteContent}>
          <CustomText
            variant="XSmall"
            weight="Semibold"
            overrideColor
            color={isMe ? '#FFFFFF' : theme.primaryColour}
            numberOfLines={1}>
            {quoteAuthor}
          </CustomText>
          <CustomText
            variant="XSmall"
            overrideColor
            color={isMe ? 'rgba(255,255,255,0.85)' : theme.secondaryTextColor}
            numberOfLines={2}>
            {quoteText || 'Attachment'}
          </CustomText>
        </View>
        {quoteThumbUrl ? (
          <Image
            source={{ uri: quoteThumbUrl }}
            style={styles.quoteThumb}
            resizeMode="cover"
          />
        ) : null}
      </TouchableOpacity>
    );
  };

  const renderMetaContent = (onDarkMedia = false) => {
    const color =
      isMe || onDarkMedia
        ? 'rgba(255,255,255,0.82)'
        : theme.placeholderTextColor;
    const isRead = message.readStatus?.some(r => r.isRead);

    return (
      <View style={styles.metaRow}>
        {message.isEdited && !message.isDeleted ? (
          <CustomText
            fontSize={10.5}
            lineHeight={13}
            overrideColor
            color={color}>
            edited
          </CustomText>
        ) : null}
        <CustomText fontSize={10.5} lineHeight={13} overrideColor color={color}>
          {formatTime(message.createdAt)}
        </CustomText>
        {isMe ? (
          message.isOptimistic ? (
            <Clock size={11} color={color} />
          ) : (
            <CheckCheck
              size={13}
              color={isRead ? '#93C5FD' : 'rgba(255,255,255,0.88)'}
            />
          )
        ) : null}
      </View>
    );
  };

  const bubbleBg = message.isDeleted
    ? isMe
      ? theme.isDark
        ? 'rgba(63,118,255,0.18)'
        : 'rgba(63,118,255,0.1)'
      : theme.secondaryBackgroundDefaultColor
    : isMe
    ? theme.primaryColour
    : theme.layer2BackgroundColor;

  const bubbleBorder = message.isDeleted
    ? theme.borderSubtle01Color
    : isMe
    ? theme.primaryColour
    : theme.borderSubtle01Color;

  return (
    <View>
      {dateHeaderLabel ? (
        <View style={styles.dateDividerWrap}>
          <View
            style={[
              styles.dateDividerPill,
              Shadows.xs2,
              {
                backgroundColor: theme.layer2BackgroundColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText
              fontSize={11}
              lineHeight={14}
              weight="Medium"
              color={theme.secondaryTextColor}>
              {dateHeaderLabel}
            </CustomText>
          </View>
        </View>
      ) : null}

      <ChatMessageEntrance animate={shouldAnimateEntrance} isMe={isMe}>
        <SwipeableReplyRow
          enabled={!message.isDeleted}
          onReply={() => onReply(message)}>
          <View
            style={[
              styles.rowWrap,
              isMe ? styles.rowMe : styles.rowOther,
              isFirstInGroup ? styles.groupStartSpacing : styles.groupInnerSpacing,
            ]}>
            {highlighted ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.highlightBackdrop,
                  { backgroundColor: theme.primaryAccentBgColor },
                  highlightOverlayStyle,
                ]}
              />
            ) : null}

            {!isMe ? (
              isLastInGroup ? (
                <View style={styles.avatarWrap}>
                  <Avatar
                    name={senderName}
                    uri={getChatMemberAvatar(senderMember)}
                    size={28}
                    rounded
                    fallbackBackgroundColor={senderAccentColor}
                  />
                </View>
              ) : (
                <View style={styles.avatarSpacer} />
              )
            ) : null}

            <View
              style={[
                styles.bubbleColumn,
                isMe ? styles.alignEnd : styles.alignStart,
              ]}>
              <TouchableOpacity
                activeOpacity={0.92}
                delayLongPress={240}
                onPressIn={() => {
                  if (!message.isDeleted) {
                    pressScale.value = withSpring(0.975, {
                      damping: 18,
                      stiffness: 380,
                    });
                  }
                }}
                onPressOut={() => {
                  pressScale.value = withSpring(1, {
                    damping: 15,
                    stiffness: 300,
                  });
                }}
                onLongPress={() => !message.isDeleted && onLongPress(message)}>
                <Animated.View
                  style={[
                    styles.bubble,
                    onlyImages ? styles.bubbleMediaOnly : styles.bubblePadded,
                    !isMe && !message.isDeleted ? Shadows.xs2 : undefined,
                    bubbleRadiusStyle,
                    {
                      backgroundColor: bubbleBg,
                      borderColor: bubbleBorder,
                      borderWidth: isMe && !message.isDeleted ? 0 : StyleSheet.hairlineWidth * 2,
                      opacity: message.isOptimistic ? 0.88 : 1,
                    },
                    bubbleScaleStyle,
                  ]}>
                  {showSenderName && !onlyImages ? (
                    <CustomText
                      variant="XSmall"
                      weight="Semibold"
                      overrideColor
                      color={senderAccentColor}
                      style={styles.senderName}>
                      {senderName}
                    </CustomText>
                  ) : null}

                  {message.isForwarded ? (
                    <View style={styles.forwardedRow}>
                      <Forward
                        size={11}
                        color={
                          isMe
                            ? 'rgba(255,255,255,0.82)'
                            : theme.placeholderTextColor
                        }
                      />
                      <CustomText
                        fontSize={11}
                        lineHeight={14}
                        weight="Medium"
                        overrideColor
                        color={
                          isMe
                            ? 'rgba(255,255,255,0.82)'
                            : theme.placeholderTextColor
                        }
                        style={styles.italicText}>
                        Forwarded
                      </CustomText>
                    </View>
                  ) : null}

                  {message.replyTo ? renderQuoteBox(message.replyTo, false) : null}
                  {message.forwardedFrom
                    ? renderQuoteBox(message.forwardedFrom, true)
                    : null}

                  {message.isDeleted ? (
                    <View style={styles.deletedRow}>
                      <Trash2
                        size={13}
                        color={
                          isMe ? theme.textPrimaryAccentColor : theme.placeholderTextColor
                        }
                      />
                      <CustomText
                        variant="Small"
                        color={
                          isMe ? theme.textPrimaryAccentColor : theme.placeholderTextColor
                        }
                        style={styles.italicText}>
                        This message was deleted
                      </CustomText>
                    </View>
                  ) : (
                    <>
                      {hasText ? (
                        <ChatRichText
                          text={plain}
                          color={isMe ? '#FFFFFF' : theme.primaryTextColor}
                          linkColor={
                            isMe
                              ? '#DBEAFE'
                              : theme.isDark
                              ? '#82ACFF'
                              : theme.primaryColour
                          }
                        />
                      ) : null}

                      {hasAttachments ? (
                        <View style={styles.attachmentsStack}>
                          {message.attachments.map((att, attIdx) => {
                            const rawUrl = att.assetUrl || att.asset || '';
                            const url = resolveChatMediaUrl(rawUrl);
                            if (isImageAttachment(att) && url) {
                              return (
                                <AttachmentImageTile
                                  key={att.id || attIdx}
                                  url={url}
                                  title={att.fileName || 'Image'}
                                  isMediaOnly={
                                    onlyImages &&
                                    attIdx === message.attachments.length - 1
                                  }
                                  metaOverlay={renderMetaContent(true)}
                                  onPress={() =>
                                    onPreviewImage({
                                      url,
                                      title: att.fileName || 'Image',
                                    })
                                  }
                                />
                              );
                            }

                            const ext = getFileExtension(att);
                            const badgeColor = getFileAccentColor(ext);
                            const sizeLabel = formatFileSize(att.fileSize);

                            return (
                              <TouchableOpacity
                                key={att.id || attIdx}
                                activeOpacity={0.78}
                                onPress={() => openExternalUrl(rawUrl)}
                                style={[
                                  styles.fileCard,
                                  {
                                    backgroundColor: isMe
                                      ? 'rgba(255,255,255,0.14)'
                                      : theme.secondaryBackgroundDefaultColor,
                                    borderColor: isMe
                                      ? 'rgba(255,255,255,0.18)'
                                      : theme.borderSubtle01Color,
                                  },
                                ]}>
                                <View
                                  style={[
                                    styles.fileBadge,
                                    {
                                      backgroundColor: isMe
                                        ? 'rgba(255,255,255,0.22)'
                                        : `${badgeColor}18`,
                                    },
                                  ]}>
                                  <CustomText
                                    fontSize={9}
                                    lineHeight={11}
                                    weight="Bold"
                                    overrideColor
                                    color={isMe ? '#FFFFFF' : badgeColor}>
                                    {ext}
                                  </CustomText>
                                </View>
                                <View style={styles.fileInfo}>
                                  <CustomText
                                    variant="XSmall"
                                    weight="Medium"
                                    overrideColor
                                    color={isMe ? '#FFFFFF' : theme.primaryTextColor}
                                    numberOfLines={1}>
                                    {att.fileName || 'Attachment'}
                                  </CustomText>
                                  {sizeLabel ? (
                                    <CustomText
                                      fontSize={10.5}
                                      lineHeight={13}
                                      overrideColor
                                      color={
                                        isMe
                                          ? 'rgba(255,255,255,0.75)'
                                          : theme.placeholderTextColor
                                      }>
                                      {sizeLabel}
                                    </CustomText>
                                  ) : null}
                                </View>
                                <ExternalLink
                                  size={14}
                                  color={
                                    isMe
                                      ? 'rgba(255,255,255,0.8)'
                                      : theme.placeholderTextColor
                                  }
                                />
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      ) : null}
                    </>
                  )}

                  {!onlyImages ? (
                    <View style={styles.metaWrap}>{renderMetaContent(false)}</View>
                  ) : null}
                </Animated.View>
              </TouchableOpacity>

              {reactionEntries.length > 0 && !message.isDeleted ? (
                <View
                  style={[
                    styles.reactionsRow,
                    isMe ? styles.reactionsEnd : styles.reactionsStart,
                  ]}>
                  {reactionEntries.map(([emoji, count]) => {
                    const isMine = myReactions.has(emoji);
                    return (
                      <AnimatedScalePressable
                        key={emoji}
                        scaleTo={0.88}
                        onPress={() => onToggleReaction(message, emoji)}
                        style={[
                          styles.reactionPill,
                          Shadows.xs2,
                          {
                            backgroundColor: isMine
                              ? theme.secondaryBackgroundActiveColor
                              : theme.layer2BackgroundColor,
                            borderColor: isMine
                              ? theme.primaryColour
                              : theme.borderSubtle01Color,
                          },
                        ]}>
                        <CustomText fontSize={12} lineHeight={15}>
                          {emoji}
                        </CustomText>
                        {count > 1 ? (
                          <CustomText
                            fontSize={11}
                            lineHeight={14}
                            weight="Semibold"
                            color={
                              isMine
                                ? theme.primaryColour
                                : theme.secondaryTextColor
                            }>
                            {count}
                          </CustomText>
                        ) : null}
                      </AnimatedScalePressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          </View>
        </SwipeableReplyRow>
      </ChatMessageEntrance>
    </View>
  );
};

export const MessageBubble = React.memo(MessageBubbleInner, (prev, next) => {
  return (
    prev.message === next.message &&
    prev.isMe === next.isMe &&
    prev.isDm === next.isDm &&
    prev.isFirstInGroup === next.isFirstInGroup &&
    prev.isLastInGroup === next.isLastInGroup &&
    prev.dateHeaderLabel === next.dateHeaderLabel &&
    prev.senderName === next.senderName &&
    prev.senderMember === next.senderMember &&
    prev.highlighted === next.highlighted &&
    prev.shouldAnimateEntrance === next.shouldAnimateEntrance &&
    prev.currentUserId === next.currentUserId
  );
});

const styles = StyleSheet.create({
  dateDividerWrap: {
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 10,
  },
  dateDividerPill: {
    paddingHorizontal: 13,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowWrap: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    gap: 8,
  },
  groupStartSpacing: {
    marginTop: 10,
  },
  groupInnerSpacing: {
    marginTop: 2.5,
  },
  rowMe: {
    justifyContent: 'flex-end',
  },
  rowOther: {
    justifyContent: 'flex-start',
  },
  highlightBackdrop: {
    position: 'absolute',
    top: -3,
    bottom: -3,
    left: 4,
    right: 4,
    borderRadius: 14,
  },
  avatarWrap: {
    marginBottom: 2,
  },
  avatarSpacer: {
    width: 28,
  },
  bubbleColumn: {
    maxWidth: '79%',
  },
  alignStart: {
    alignItems: 'flex-start',
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  bubble: {
    overflow: 'hidden',
  },
  bubblePadded: {
    paddingHorizontal: 13,
    paddingTop: 9,
    paddingBottom: 7,
    gap: 4,
  },
  bubbleMediaOnly: {
    padding: 3,
  },
  senderName: {
    marginBottom: 1,
  },
  forwardedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 1,
  },
  italicText: {
    fontStyle: 'italic',
  },
  deletedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1,
  },
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    overflow: 'hidden',
    paddingRight: 8,
    gap: 8,
    marginBottom: 3,
    minWidth: 140,
  },
  quoteAccentBar: {
    width: 3.5,
    alignSelf: 'stretch',
  },
  quoteContent: {
    flex: 1,
    paddingVertical: 6,
    gap: 1,
  },
  quoteThumb: {
    width: 34,
    height: 34,
    borderRadius: 6,
  },
  attachmentsStack: {
    gap: 6,
    marginTop: 2,
  },
  imageTile: {
    width: 224,
    height: 168,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  attImage: {
    width: '100%',
    height: '100%',
  },
  imageLoaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaMetaPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  srOnly: {
    width: 0,
    height: 0,
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: 190,
  },
  fileBadge: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileInfo: {
    flex: 1,
    gap: 1,
  },
  metaWrap: {
    alignSelf: 'flex-end',
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: -6,
    paddingHorizontal: 8,
  },
  reactionsStart: {
    justifyContent: 'flex-start',
  },
  reactionsEnd: {
    justifyContent: 'flex-end',
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
});
