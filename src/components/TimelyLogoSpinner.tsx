import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImageAssets } from '../assets';
import { useTheme } from '../store/hooks';
import { Colors } from '../theme/colors';
import { FONT_FAMILY } from '../theme/typography';

const BRAND_LETTERS = ['T', 'i', 'm', 'e', 'l', 'y'];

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
  const insets = useSafeAreaInsets();
  const letterAnims = useRef(
    BRAND_LETTERS.map(() => new Animated.Value(0)),
  ).current;
  const barScale = useRef(new Animated.Value(0)).current;
  const pulseOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.stagger(
        55,
        letterAnims.map(val =>
          Animated.timing(val, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ),
      ),
      Animated.sequence([
        Animated.delay(220),
        Animated.timing(barScale, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseOpacity, {
          toValue: 0.72,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseOpacity, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    entrance.start(({ finished }) => {
      if (finished) {
        breathing.start();
      }
    });

    return () => {
      entrance.stop();
      breathing.stop();
    };
  }, [barScale, letterAnims, pulseOpacity]);

  return (
    <View style={styles.splash}>
      <StatusBar barStyle="light-content" />
      <TimelyLogoSpinner size={96} forceDark />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.brandWrap,
          {
            bottom: Math.max(insets.bottom, 24) + 20,
            opacity: pulseOpacity,
          },
        ]}>
        <View style={styles.letterRow}>
          {BRAND_LETTERS.map((char, idx) => {
            const anim = letterAnims[idx];
            const translateY = anim.interpolate({
              inputRange: [0, 1],
              outputRange: [12, 0],
            });
            return (
              <Animated.Text
                key={`${char}-${idx}`}
                style={[
                  styles.brandLetter,
                  {
                    opacity: anim,
                    transform: [{ translateY }],
                  },
                ]}>
                {char}
              </Animated.Text>
            );
          })}
        </View>
        <Animated.View
          style={[
            styles.accentBar,
            {
              transform: [{ scaleX: barScale }],
            },
          ]}
        />
      </Animated.View>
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
  brandWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLetter: {
    fontFamily: FONT_FAMILY,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#FFFFFF',
  },
  accentBar: {
    marginTop: 7,
    width: 34,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#3F76FF',
  },
});
