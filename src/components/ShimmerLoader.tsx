import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../store/hooks';

export const ShimmerBox: React.FC<{
  height: number;
  width?: number | `${number}%`;
  borderRadius?: number;
  style?: ViewStyle;
}> = ({ height, width = '100%', borderRadius = 6, style }) => {
  const theme = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          height,
          width,
          borderRadius,
          backgroundColor: theme.tertiaryBackgroundDefaultColor,
          opacity,
        },
        style,
      ]}
    />
  );
};

export const ShimmerCardList: React.FC<{ count?: number }> = ({
  count = 5,
}) => {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, idx) => (
        <ShimmerBox key={idx} height={84} borderRadius={8} style={styles.item} />
      ))}
    </View>
  );
};

const DETAIL_CHIP_WIDTHS = [92, 78, 96, 76, 102, 98, 72, 86, 104];

export const IssueDetailSkeleton: React.FC = () => {
  const theme = useTheme();
  const cardBorder = {
    borderColor: theme.borderSubtle01Color,
    backgroundColor: theme.primaryBackgroundDefaultColor,
  };

  return (
    <View style={styles.detailContainer}>
      {/* Context Breadcrumb Row: [Project] > [Type] */}
      <View style={styles.detailBreadcrumb}>
        <ShimmerBox height={32} width={118} borderRadius={8} />
        <ShimmerBox height={10} width={10} borderRadius={5} />
        <ShimmerBox height={32} width={92} borderRadius={8} />
      </View>

      {/* Title Box */}
      <View style={[styles.detailTitleBox, cardBorder]}>
        <ShimmerBox height={16} width="78%" borderRadius={4} />
      </View>

      {/* Description Box */}
      <View style={[styles.detailDescBox, cardBorder]}>
        <ShimmerBox height={13} width="95%" borderRadius={4} />
        <ShimmerBox height={13} width="88%" borderRadius={4} />
        <ShimmerBox height={13} width="92%" borderRadius={4} />
        <ShimmerBox height={13} width="56%" borderRadius={4} />
      </View>

      {/* Property Chips Row */}
      <View style={styles.detailChipsWrap}>
        {DETAIL_CHIP_WIDTHS.map((w, idx) => (
          <ShimmerBox key={idx} height={31} width={w} borderRadius={8} />
        ))}
      </View>

      {/* Divider */}
      <View
        style={[
          styles.detailDivider,
          { borderTopColor: theme.borderSubtle01Color },
        ]}
      />

      {/* Sub-issues Section */}
      <View style={styles.detailSectionHeader}>
        <ShimmerBox height={15} width={116} borderRadius={4} />
        <ShimmerBox height={18} width={18} borderRadius={4} />
      </View>
      <View style={[styles.detailSubRow, cardBorder]}>
        <ShimmerBox height={15} width={15} borderRadius={8} />
        <ShimmerBox height={13} width="65%" borderRadius={4} />
      </View>

      {/* Links Section */}
      <View style={styles.detailSectionHeader}>
        <ShimmerBox height={15} width={88} borderRadius={4} />
        <ShimmerBox height={18} width={18} borderRadius={4} />
      </View>

      {/* Attachments Section */}
      <View style={styles.detailSectionHeader}>
        <ShimmerBox height={15} width={128} borderRadius={4} />
        <ShimmerBox height={18} width={18} borderRadius={4} />
      </View>

      {/* Activity & Comments */}
      <ShimmerBox
        height={15}
        width={136}
        borderRadius={4}
        style={styles.detailCommentsTitle}
      />
      <View style={[styles.detailCommentInputBox, cardBorder]}>
        <ShimmerBox height={13} width="45%" borderRadius={4} />
        <ShimmerBox height={18} width={18} borderRadius={4} />
      </View>
      <View style={[styles.detailCommentCard, cardBorder]}>
        <View style={styles.detailCommentTop}>
          <ShimmerBox height={24} width={24} borderRadius={12} />
          <ShimmerBox height={12} width={96} borderRadius={4} />
          <ShimmerBox height={11} width={52} borderRadius={4} />
        </View>
        <ShimmerBox height={13} width="82%" borderRadius={4} />
      </View>
    </View>
  );
};

const CHAT_TITLE_WIDTHS: Array<`${number}%`> = ['46%', '58%', '42%', '62%', '50%'];
const CHAT_PREVIEW_WIDTHS: Array<`${number}%`> = ['74%', '62%', '82%', '56%', '70%'];

export const ChatListSkeleton: React.FC = () => {
  const theme = useTheme();
  const sections = [
    { headerWidth: 62, rows: 3 },
    { headerWidth: 74, rows: 5 },
  ];

  return (
    <View style={styles.chatContainer}>
      {sections.map((section, sIdx) => (
        <View key={sIdx} style={styles.chatSection}>
          <ShimmerBox
            height={13}
            width={section.headerWidth}
            borderRadius={4}
            style={styles.chatSectionHeader}
          />
          {Array.from({ length: section.rows }).map((_, rIdx) => {
            const idx = sIdx * 3 + rIdx;
            const titleW = CHAT_TITLE_WIDTHS[idx % CHAT_TITLE_WIDTHS.length];
            const previewW =
              CHAT_PREVIEW_WIDTHS[idx % CHAT_PREVIEW_WIDTHS.length];
            return (
              <View
                key={rIdx}
                style={[
                  styles.chatRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <ShimmerBox height={38} width={38} borderRadius={19} />
                <View style={styles.chatInfo}>
                  <View style={styles.chatTop}>
                    <ShimmerBox height={14} width={titleW} borderRadius={4} />
                    <ShimmerBox height={11} width={36} borderRadius={4} />
                  </View>
                  <View style={styles.chatBottom}>
                    <ShimmerBox height={12} width={previewW} borderRadius={4} />
                    {rIdx === 0 ? (
                      <ShimmerBox height={16} width={16} borderRadius={8} />
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    padding: 16,
  },
  item: {
    marginBottom: 12,
  },
  detailContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  detailBreadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  detailTitleBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    justifyContent: 'center',
    marginBottom: 12,
  },
  detailDescBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 14,
    minHeight: 130,
    gap: 11,
    marginBottom: 18,
  },
  detailChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  detailDivider: {
    borderTopWidth: 1,
    marginBottom: 4,
  },
  detailSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  detailSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 4,
  },
  detailCommentsTitle: {
    marginTop: 20,
    marginBottom: 10,
  },
  detailCommentInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 12,
  },
  detailCommentCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  detailCommentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatContainer: {
    flex: 1,
  },
  chatSection: {
    marginTop: 12,
  },
  chatSectionHeader: {
    marginHorizontal: 16,
    marginBottom: 8,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 8,
    marginBottom: 2,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chatInfo: {
    flex: 1,
    gap: 6,
  },
  chatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
