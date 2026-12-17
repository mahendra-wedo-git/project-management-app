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

const styles = StyleSheet.create({
  list: {
    padding: 16,
  },
  item: {
    marginBottom: 12,
  },
});
