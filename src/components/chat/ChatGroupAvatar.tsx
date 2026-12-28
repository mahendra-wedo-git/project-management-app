import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../store/hooks';
import { Avatar } from '../Avatar';

/**
 * Exact GroupIcon SVG synced from timely-fronted
 * (packages/ui/src/icons/group-icon.tsx).
 */
export const ChatGroupSvgIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({ size = 20, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 35 330 290" fill="none">
    <Path
      fill={color}
      d="M166.67 172.59c41.08,0 74.38,33.3 74.38,74.38 0,5.76 -0.65,11.35 -1.89,16.74l-144.97 0c-1.24,-5.38 -1.89,-10.98 -1.89,-16.74 0,-41.08 33.3,-74.38 74.38,-74.38zm103.66 -53.78c18.52,0 33.53,15.01 33.53,33.53 0,18.52 -15.01,33.53 -33.53,33.53 -18.52,0 -33.53,-15.01 -33.53,-33.53 0,-18.52 15.01,-33.53 33.53,-33.53zm0 77.15c30.54,0 55.3,24.76 55.3,55.3 0,4.28 -0.48,8.44 -1.41,12.44l-69.48 0c1.04,-5.52 1.56,-11.12 1.56,-16.74 0,-16.23 -4.31,-31.45 -11.86,-44.59 7.72,-4.1 16.54,-6.43 25.89,-6.43zm-207.32 0c9.35,0 18.16,2.33 25.89,6.43 -7.55,13.13 -11.86,28.35 -11.86,44.59 0,5.61 0.52,11.22 1.56,16.74l-69.48 0c-0.92,-4 -1.41,-8.17 -1.41,-12.44 0,-30.54 24.76,-55.3 55.3,-55.3zm0 -77.15c18.52,0 33.53,15.01 33.53,33.53 0,18.52 -15.01,33.53 -33.53,33.53 -18.52,0 -33.53,-15.01 -33.53,-33.53 0,-18.52 15.01,-33.53 33.53,-33.53zm103.66 -49.18c24.91,0 45.09,20.19 45.09,45.09 0,24.91 -20.19,45.09 -45.09,45.09 -24.91,0 -45.09,-20.19 -45.09,-45.09 0,-24.91 20.19,-45.09 45.09,-45.09z"
    />
  </Svg>
);

interface ChatGroupAvatarProps {
  name: string;
  uri?: string | null;
  isDm: boolean;
  isMuted?: boolean;
  size?: number;
  style?: ViewStyle;
}

/**
 * Website-synced Chat Avatar matching timely-fronted:
 * - core/components/chat/components/group-avatar.tsx
 * - packages/ui/src/avatar/avatar.tsx
 *
 * Rules:
 * - Circle shape with subtle ring
 * - DM: peer avatar_url, fallback to uppercase initial on primary-500 (#264799)
 * - Group: group_avatar_detail.asset, fallback to white GroupIcon on primary-500 (#264799)
 * - Muted chats render at 0.6 opacity
 */
export const ChatGroupAvatar: React.FC<ChatGroupAvatarProps> = ({
  name,
  uri,
  isDm,
  isMuted = false,
  size = 40,
  style,
}) => {
  const theme = useTheme();
  const groupIconSize = Math.max(16, Math.round(size * 0.5));

  return (
    <View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: theme.isDark
            ? 'rgba(255, 255, 255, 0.08)'
            : 'rgba(15, 23, 42, 0.06)',
          opacity: isMuted ? 0.6 : 1,
        },
        style,
      ]}>
      <Avatar
        name={name}
        uri={uri}
        size={size}
        rounded
        fallbackBackgroundColor={theme.primary500Color}
        fallbackIcon={
          !isDm ? (
            <ChatGroupSvgIcon size={groupIconSize} color="#FFFFFF" />
          ) : undefined
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  ring: {
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
