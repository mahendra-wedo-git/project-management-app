import React from 'react';
import { Image, StatusBar, StyleSheet, View } from 'react-native';
import { ImageAssets } from '../assets';
import { useTheme } from '../store/hooks';
import { Colors } from '../theme/colors';

export const TimelyLogoSpinner: React.FC<{
  size?: number;
  forceDark?: boolean;
}> = ({ size = 84, forceDark }) => {
  const theme = useTheme();
  const isDark = forceDark ?? theme.isDark;

  return (
    <View style={styles.center}>
      <Image
        source={
          isDark ? ImageAssets.logoSpinnerDark : ImageAssets.logoSpinnerLight
        }
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  );
};

export const TimelySplashView: React.FC = () => {
  return (
    <View style={styles.splash}>
      <StatusBar barStyle="light-content" />
      <TimelyLogoSpinner size={96} forceDark />
    </View>
  );
};

const styles = StyleSheet.create({
  center: {
    alignSelf: 'center',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splash: {
    flex: 1,
    backgroundColor: Colors.splashBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
