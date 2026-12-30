import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  FileText,
  Pencil,
  Plus,
  Reply,
  Send,
  Smile,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { Shadows } from '../../theme/tokens';
import type { ChatMessage, GroupAttachment } from '../../types/models';
import {
  getAttachmentMediaRef,
  getFileAccentColor,
  getFileExtension,
  getMessagePreviewText,
  isImageAttachment,
  resolveChatImageSource,
} from '../../utils/chatUtils';
import { CustomText } from '../CustomText';
import { AnimatedScalePressable } from './ChatPrimitives';

interface MessageComposerProps {
  inputRef: React.RefObject<any>;
  workspaceSlug?: string;
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onOpenAttachments: () => void;
  onOpenEmoji: () => void;
  attachmentMenuOpen: boolean;
  uploading: boolean;
  pendingAttachments: GroupAttachment[];
  onRemoveAttachment: (index: number) => void;
  replyingTo: ChatMessage | null;
  editingMessage: ChatMessage | null;
  replyAuthorName: string;
  onCancelContext: () => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  inputRef,
  workspaceSlug,
  value,
  onChangeText,
  onSend,
  onOpenAttachments,
  onOpenEmoji,
  attachmentMenuOpen,
  uploading,
  pendingAttachments,
  onRemoveAttachment,
  replyingTo,
  editingMessage,
  replyAuthorName,
  onCancelContext,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [focused, setFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const canSend = value.trim().length > 0 || pendingAttachments.length > 0;
  const sendActive = useSharedValue(canSend ? 1 : 0);
  const plusRotate = useSharedValue(attachmentMenuOpen ? 1 : 0);
  const bannerAnim = useSharedValue(replyingTo || editingMessage ? 1 : 0);

  useEffect(() => {
    sendActive.value = withSpring(canSend ? 1 : 0, {
      damping: 14,
      stiffness: 280,
      mass: 0.6,
    });
  }, [canSend, sendActive]);

  useEffect(() => {
    plusRotate.value = withSpring(attachmentMenuOpen ? 1 : 0, {
      damping: 15,
      stiffness: 260,
    });
  }, [attachmentMenuOpen, plusRotate]);

  useEffect(() => {
    bannerAnim.value = withTiming(replyingTo || editingMessage ? 1 : 0, {
      duration: 180,
    });
  }, [bannerAnim, editingMessage, replyingTo]);

  const sendBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(sendActive.value, [0, 1], [0.92, 1]) }],
    opacity: interpolate(sendActive.value, [0, 1], [0.55, 1]),
  }));

  const plusIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(plusRotate.value, [0, 1], [0, 45])}deg` }],
  }));

  const bannerStyle = useAnimatedStyle(() => ({
    opacity: bannerAnim.value,
    transform: [{ translateY: interpolate(bannerAnim.value, [0, 1], [8, 0]) }],
  }));

  const bannerTarget = editingMessage || replyingTo;
  const bannerAtt = bannerTarget?.attachments?.[0];
  const bannerThumbSource =
    bannerAtt && isImageAttachment(bannerAtt)
      ? resolveChatImageSource(getAttachmentMediaRef(bannerAtt), workspaceSlug)
      : null;
  const bannerExcerpt = bannerTarget
    ? getMessagePreviewText(
        bannerTarget.content,
        bannerTarget.attachments,
        bannerTarget.isDeleted,
      )
    : '';

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderTopColor: theme.borderSubtle01Color,
          paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 10),
        },
      ]}>
      {bannerTarget ? (
        <Animated.View style={[styles.contextBannerWrap, bannerStyle]}>
          <View
            style={[
              styles.contextCard,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.contextAccentBar,
                {
                  backgroundColor: editingMessage
                    ? theme.textWarningColor
                    : theme.primaryColour,
                },
              ]}
            />
            <View style={styles.contextTextBlock}>
              <View style={styles.contextHeaderRow}>
                {editingMessage ? (
                  <Pencil size={12} color={theme.textWarningColor} />
                ) : (
                  <Reply size={12.5} color={theme.primaryColour} />
                )}
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={
                    editingMessage ? theme.textWarningColor : theme.primaryColour
                  }
                  numberOfLines={1}>
                  {editingMessage
                    ? 'Editing message'
                    : `Replying to ${replyAuthorName}`}
                </CustomText>
              </View>
              <CustomText
                variant="XSmall"
                color={theme.secondaryTextColor}
                numberOfLines={1}>
                {bannerExcerpt || 'Attachment'}
              </CustomText>
            </View>
            {bannerThumbSource ? (
              <Image
                source={bannerThumbSource}
                style={styles.contextThumb}
                resizeMode="cover"
              />
            ) : null}
            <TouchableOpacity
              onPress={onCancelContext}
              accessibilityRole="button"
              accessibilityLabel="Dismiss context"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[
                styles.contextCloseBtn,
                { backgroundColor: theme.tertiaryBackgroundDefaultColor },
              ]}>
              <X size={14} color={theme.secondaryTextColor} />
            </TouchableOpacity>
          </View>
        </Animated.View>
      ) : null}

      {pendingAttachments.length > 0 || uploading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pendingStrip}>
          {pendingAttachments.map((att, idx) => {
            const isImg = isImageAttachment(att);
            const imgSource = isImg
              ? resolveChatImageSource(getAttachmentMediaRef(att), workspaceSlug)
              : null;
            const ext = getFileExtension(att);
            const accent = getFileAccentColor(ext);

            return (
              <View
                key={att.id || idx}
                style={[
                  isImg ? styles.pendingImageWrap : styles.pendingFileChip,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                {isImg && imgSource ? (
                  <Image
                    source={imgSource}
                    style={styles.pendingImage}
                    resizeMode="cover"
                  />
                ) : (
                  <>
                    <View
                      style={[
                        styles.pendingFileIcon,
                        { backgroundColor: `${accent}20` },
                      ]}>
                      <FileText size={14} color={accent} />
                    </View>
                    <CustomText
                      variant="XSmall"
                      weight="Medium"
                      numberOfLines={1}
                      style={styles.pendingFileName}>
                      {att.fileName || 'Attachment'}
                    </CustomText>
                  </>
                )}
                <TouchableOpacity
                  onPress={() => onRemoveAttachment(idx)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  style={[
                    styles.removeAttBtn,
                    {
                      backgroundColor: theme.layer2BackgroundColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <X size={11} color={theme.primaryTextColor} />
                </TouchableOpacity>
              </View>
            );
          })}

          {uploading ? (
            <View
              style={[
                styles.uploadingChip,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <ActivityIndicator size="small" color={theme.primaryColour} />
              <CustomText variant="XSmall" color={theme.secondaryTextColor}>
                Uploading...
              </CustomText>
            </View>
          ) : null}
        </ScrollView>
      ) : null}

      <View style={styles.bar}>
        {!editingMessage ? (
          <AnimatedScalePressable
            scaleTo={0.9}
            disabled={uploading}
            onPress={onOpenAttachments}
            accessibilityRole="button"
            accessibilityLabel="Add attachment"
            style={[
              styles.sideBtn,
              {
                backgroundColor: attachmentMenuOpen
                  ? theme.secondaryBackgroundActiveColor
                  : theme.secondaryBackgroundDefaultColor,
                borderColor: attachmentMenuOpen
                  ? theme.primaryColour
                  : theme.borderSubtle01Color,
              },
            ]}>
            <Animated.View style={plusIconStyle}>
              <Plus
                size={20}
                color={
                  attachmentMenuOpen
                    ? theme.primaryColour
                    : theme.secondaryTextColor
                }
              />
            </Animated.View>
          </AnimatedScalePressable>
        ) : null}

        <View
          style={[
            styles.inputPill,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: focused
                ? theme.primaryColour
                : theme.borderSubtle01Color,
            },
          ]}>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={
              editingMessage ? 'Edit your message...' : 'Message...'
            }
            placeholderTextColor={theme.placeholderTextColor}
            multiline
            maxLength={4000}
            style={[
              styles.textInput,
              value.length === 0 ? styles.textInputEmpty : undefined,
              { color: theme.primaryTextColor },
            ]}
          />

          <AnimatedScalePressable
            scaleTo={0.86}
            onPress={onOpenEmoji}
            accessibilityRole="button"
            accessibilityLabel="Insert emoji"
            style={styles.emojiBtn}>
            <Smile size={20} color={theme.secondaryTextColor} />
          </AnimatedScalePressable>
        </View>

        <AnimatedScalePressable
          scaleTo={0.88}
          disabled={!canSend}
          onPress={onSend}
          accessibilityRole="button"
          accessibilityLabel={editingMessage ? 'Save edit' : 'Send message'}>
          <Animated.View
            style={[
              styles.sendBtn,
              canSend ? Shadows.xs : undefined,
              {
                backgroundColor: canSend
                  ? theme.primaryColour
                  : theme.tertiaryBackgroundDefaultColor,
              },
              sendBtnStyle,
            ]}>
            {editingMessage ? (
              <Check
                size={19}
                color={canSend ? '#FFFFFF' : theme.placeholderTextColor}
              />
            ) : (
              <Send
                size={17}
                color={canSend ? '#FFFFFF' : theme.placeholderTextColor}
                style={styles.sendIconNudge}
              />
            )}
          </Animated.View>
        </AnimatedScalePressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  contextBannerWrap: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  contextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingRight: 8,
    gap: 10,
  },
  contextAccentBar: {
    width: 3.5,
    alignSelf: 'stretch',
  },
  contextTextBlock: {
    flex: 1,
    paddingVertical: 8,
    gap: 2,
  },
  contextHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  contextThumb: {
    width: 36,
    height: 36,
    borderRadius: 7,
  },
  contextCloseBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingStrip: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 8,
    alignItems: 'center',
  },
  pendingImageWrap: {
    width: 58,
    height: 58,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  pendingImage: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  pendingFileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingLeft: 8,
    paddingRight: 26,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 180,
    position: 'relative',
  },
  pendingFileIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingFileName: {
    flexShrink: 1,
  },
  removeAttBtn: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    gap: 8,
  },
  sideBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: 40,
    maxHeight: 118,
    borderRadius: 21,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 4,
    gap: 4,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    paddingTop: 6,
    paddingBottom: 6,
    maxHeight: 106,
    includeFontPadding: false,
  },
  textInputEmpty: {
    maxHeight: 34,
  },
  emojiBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendIconNudge: {
    marginLeft: -1,
    marginTop: 1,
  },
});
