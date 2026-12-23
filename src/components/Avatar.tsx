import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View, ViewStyle } from 'react-native';
import { SvgUri } from 'react-native-svg';
import { getBaseApi, resolveAssetUrl } from '../api/endpoints';
import { authHeaders } from '../api/httpClient';
import { useTheme } from '../store/hooks';
import { getPaletteColor } from '../theme/colors';
import type { MemberUser, ProjectModel } from '../types/models';
import { CustomText } from './CustomText';

export const MemberAvatar: React.FC<{
  avatar?: string | null;
  name?: string | null;
  size?: number;
  index?: number;
  rounded?: boolean;
  fallbackBackgroundColor?: string;
  fallbackIcon?: React.ReactNode;
  style?: ViewStyle;
}> = ({
  avatar,
  name,
  size = 28,
  index = 0,
  rounded = false,
  fallbackBackgroundColor,
  fallbackIcon,
  style,
}) => {
  const theme = useTheme();
  const display = (name ?? '').trim();
  const initial = display.length > 0 ? display[0].toUpperCase() : '?';
  const radius = rounded ? size / 2 : 6;
  const resolvedUri = resolveAssetUrl(avatar);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUri]);

  if (resolvedUri && !imgFailed) {
    const isSvg = /\.svg(\?|$)/i.test(resolvedUri);
    if (isSvg) {
      return (
        <View
          style={[
            styles.svgWrap,
            {
              width: size,
              height: size,
              borderRadius: radius,
              borderColor: theme.borderSubtle01Color,
            },
            style,
          ]}>
          <SvgUri
            uri={resolvedUri}
            width={size}
            height={size}
            onError={() => setImgFailed(true)}
          />
        </View>
      );
    }

    const base = getBaseApi();
    const source = resolvedUri.startsWith(base)
      ? { uri: resolvedUri, headers: authHeaders() }
      : { uri: resolvedUri };

    return (
      <Image
        source={source}
        resizeMode="cover"
        onError={() => setImgFailed(true)}
        style={[
          styles.avatarImg,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderColor: theme.borderSubtle01Color,
          },
          style as any,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: fallbackBackgroundColor ?? getPaletteColor(index),
        },
        style,
      ]}>
      {fallbackIcon ?? (
        <CustomText
          variant="XSmall"
          weight="Semibold"
          overrideColor
          color="#FFFFFF"
          fontSize={Math.max(10, Math.round(size * 0.44))}>
          {initial}
        </CustomText>
      )}
    </View>
  );
};

export const Avatar: React.FC<{
  uri?: string | null;
  name?: string | null;
  size?: number;
  rounded?: boolean;
  fallbackBackgroundColor?: string;
  fallbackIcon?: React.ReactNode;
  style?: ViewStyle;
}> = ({ uri, ...rest }) => <MemberAvatar avatar={uri} {...rest} />;

export const MemberAvatarStack: React.FC<{
  members: Array<Partial<MemberUser>>;
  size?: number;
  maxVisible?: number;
  rounded?: boolean;
}> = ({ members, size = 24, maxVisible = 3, rounded = false }) => {
  const theme = useTheme();
  const visible = members.slice(0, maxVisible);
  const extra = Math.max(0, members.length - maxVisible);
  const badgeRadius = rounded ? size / 2 : 6;

  if (members.length === 0) return null;

  return (
    <View style={styles.stackRow}>
      {visible.map((m, idx) => (
        <View
          key={`${m.id ?? 'member'}-${idx}`}
          style={[
            styles.stackAvatarWrap,
            {
              marginLeft: idx === 0 ? 0 : -(size * 0.3),
              zIndex: idx + 1,
              borderRadius: badgeRadius,
              borderColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <MemberAvatar
            avatar={m.avatar_url || m.avatar}
            name={m.display_name || m.first_name || m.email}
            size={size}
            index={idx}
            rounded={rounded}
          />
        </View>
      ))}
      {extra > 0 ? (
        <View
          style={[
            styles.extraBadge,
            {
              width: size,
              height: size,
              borderRadius: badgeRadius,
              marginLeft: -(size * 0.3),
              zIndex: visible.length + 1,
              backgroundColor: theme.isDark
                ? theme.tertiaryBackgroundDefaultColor
                : theme.primaryBackgroundSelectedColour,
              borderColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <CustomText
            variant="XSmall"
            weight="Semibold"
            overrideColor
            color={theme.isDark ? theme.primaryTextColor : theme.primaryColour}
            fontSize={9}>
            {`+${extra}`}
          </CustomText>
        </View>
      ) : null}
    </View>
  );
};

export const ProjectLogo: React.FC<{
  project?: Partial<ProjectModel> | null;
  size?: number;
}> = ({ project, size = 34 }) => {
  const theme = useTheme();
  const emojiRaw = project?.emoji;
  let emojiChar = '';
  if (emojiRaw) {
    const code = Number(emojiRaw);
    if (!Number.isNaN(code) && code > 127) {
      try {
        emojiChar = String.fromCodePoint(code);
      } catch {
        emojiChar = emojiRaw;
      }
    } else {
      emojiChar = emojiRaw;
    }
  }

  return (
    <View
      style={[
        styles.projectLogo,
        {
          width: size,
          height: size,
          backgroundColor: theme.tertiaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      {emojiChar ? (
        <CustomText fontSize={Math.round(size * 0.55)}>{emojiChar}</CustomText>
      ) : (
        <CustomText
          variant="XSmall"
          weight="Bold"
          color={theme.primaryColour}
          fontSize={Math.round(size * 0.36)}>
          {(project?.identifier || project?.name || 'P').slice(0, 2).toUpperCase()}
        </CustomText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    borderWidth: 1,
  },
  svgWrap: {
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatarWrap: {
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  extraBadge: {
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectLogo: {
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
