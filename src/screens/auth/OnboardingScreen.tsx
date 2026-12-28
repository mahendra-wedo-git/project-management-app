import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, MoreHorizontal, Star } from 'lucide-react-native';
import EnvConfig from 'react-native-config';
import { ImageAssets, SvgAssets } from '../../assets';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useTheme } from '../../store/hooks';
import { BorderRadius, BorderWidth, Shadows } from '../../theme/tokens';
import type { RootStackParamList } from '../../navigation/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    title: 'Plan with Issues',
    description:
      'The issue is the building block of the Timely. Most concepts in Timely are either associated with issues and their properties.',
  },
  {
    title: 'Move with cycles',
    description:
      'Cycles help you and your team to progress faster, similar to the sprints commonly used in agile development.',
  },
  {
    title: 'Break into modules',
    description:
      'Modules break your big think into Projects or Features, to help you organize better.',
  },
];

export const OnboardingScreen: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList, 'Onboarding'>>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    clearAllAppState(dispatch, { skipRemoteSignOut: true });
  }, [dispatch]);

  const handleGetStarted = () => {
    const enableOAuth = Number(EnvConfig.ENABLE_O_AUTH ?? 0) === 1;
    navigation.navigate(enableOAuth ? 'SignInSelfHosted' : 'SignUp');
  };

  const renderPreviewCard = (idx: number) => {
    if (idx === 0) {
      return (
        <View
          style={[
            styles.card,
            Shadows.onboardingSm,
            {
              backgroundColor: theme.onboardingBackground200,
              borderColor: theme.onboardingBorder200,
            },
          ]}>
          <CustomText variant="Small" color={theme.tertiaryTextColor}>
            FIR 3
          </CustomText>
          <CustomText
            variant="Large"
            weight="Medium"
            color={theme.primaryTextColor}
            numberOfLines={1}
            style={styles.cardTitle}>
            Add Responsive Design Landing Page
          </CustomText>
          <View style={styles.chipRow}>
            <View style={[styles.chipBox, { borderColor: theme.borderStrong01Color }]}>
              <SvgAssets.graphIcon width={12} height={12} color="#F97316" />
            </View>
            <View style={styles.avatarRow}>
              <Image source={ImageAssets.avatar2} style={[styles.miniAvatar, { borderColor: theme.borderStrong01Color }]} />
              <Image
                source={ImageAssets.avatar1}
                style={[styles.miniAvatar, styles.overlapAvatar, { borderColor: theme.borderStrong01Color }]}
              />
              <View style={[styles.miniAvatar, styles.overlapAvatar, styles.plusBadge, { backgroundColor: theme.secondaryBackgroundDefaultColor, borderColor: theme.borderStrong01Color }]}>
                <CustomText variant="XSmall" weight="Medium" color={theme.tertiaryTextColor}>
                  +2
                </CustomText>
              </View>
            </View>
            <View style={[styles.chipBox, { borderColor: theme.borderStrong01Color }]}>
              <View style={styles.purpleDot} />
              <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
                3 Labels
              </CustomText>
            </View>
            <View style={[styles.chipBox, { borderColor: theme.borderStrong01Color }]}>
              <Calendar size={13} color={theme.textErrorColor} />
              <CustomText variant="XSmall" color={theme.tertiaryTextColor} style={styles.ml4}>
                21 Jun
              </CustomText>
            </View>
          </View>
        </View>
      );
    }

    if (idx === 1) {
      return (
        <View
          style={[
            styles.card,
            Shadows.onboardingSm,
            {
              backgroundColor: theme.onboardingBackground200,
              borderColor: theme.onboardingBorder200,
            },
          ]}>
          <View style={styles.rowStart}>
            <View style={[styles.greenIconBox, { backgroundColor: theme.successBackgroundColor }]}>
              <SvgAssets.cyclesIcon width={20} height={20} color={theme.textSuccessColor} />
            </View>
            <View>
              <CustomText
                variant="Small"
                weight="Bold"
                color={theme.primaryTextColor}>
                Release 0.9
              </CustomText>
              <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                Current
              </CustomText>
            </View>
          </View>
          <View style={[styles.rowBetween, styles.mt12]}>
            <View style={[styles.datePill, { backgroundColor: theme.secondaryBackgroundDefaultColor }]}>
              <CustomText variant="XSmall" weight="Medium" color={theme.tertiaryTextColor}>
                24 Jul → 12 Aug
              </CustomText>
            </View>
            <View style={styles.avatarRow}>
              <Image source={ImageAssets.avatar2} style={[styles.miniAvatarSm, { borderColor: theme.borderStrong01Color }]} />
              <Image
                source={ImageAssets.avatar1}
                style={[styles.miniAvatarSm, styles.overlapAvatar, { borderColor: theme.borderStrong01Color }]}
              />
              <View
                style={[
                  styles.miniAvatarSm,
                  styles.overlapAvatar,
                  styles.plusBadge,
                  { backgroundColor: theme.secondaryBackgroundDefaultColor, borderColor: theme.borderStrong01Color },
                ]}>
                <CustomText fontSize={10} weight="Medium" color={theme.tertiaryTextColor}>
                  +2
                </CustomText>
              </View>
            </View>
          </View>
          <View style={[styles.rowBetween, styles.mt12]}>
            <CustomText variant="Small" weight="Medium" color={theme.tertiaryTextColor}>
              5 days left
            </CustomText>
            <View style={styles.rowStart}>
              <Star size={16} color={theme.tertiaryTextColor} />
              <MoreHorizontal size={16} color={theme.tertiaryTextColor} style={styles.ml12} />
            </View>
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.card,
          Shadows.onboardingSm,
          {
            backgroundColor: theme.onboardingBackground200,
            borderColor: theme.onboardingBorder200,
          },
        ]}>
        <View style={styles.rowStart}>
          <View style={[styles.greenIconBox, { backgroundColor: theme.successBackgroundColor }]}>
            <SvgAssets.cyclesIcon width={20} height={20} color={theme.textSuccessColor} />
          </View>
          <View>
            <CustomText
              variant="Medium"
              weight="Semibold"
              color={theme.primaryTextColor}>
              Module Title
            </CustomText>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              In Progress
            </CustomText>
          </View>
        </View>
        <View style={[styles.rowBetween, styles.mt12]}>
          <CustomText variant="XSmall" weight="Medium" color={theme.secondaryTextColor}>
            30% complete
          </CustomText>
          <CustomText variant="XSmall" weight="Medium" color={theme.secondaryTextColor}>
            6 days left
          </CustomText>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.borderSubtle01Color }]}>
          <View style={[styles.progressFill, { backgroundColor: theme.textSuccessColor }]} />
        </View>
        <View style={styles.rowBetween}>
          <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
            Start Jun 21 · End Jul 16
          </CustomText>
          <View style={styles.rowStart}>
            <Star size={16} color={theme.tertiaryTextColor} />
            <MoreHorizontal size={16} color={theme.tertiaryTextColor} style={styles.ml12} />
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[
        styles.root,
        {
          backgroundColor: theme.isDark
            ? theme.canvasBackgroundColor
            : theme.onboardingBackground100,
        },
      ]}>
      <View style={styles.topSpacer} />
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={e => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          setCurrentIndex(idx);
        }}
        style={styles.pager}>
        {SLIDES.map((slide, idx) => (
          <View key={slide.title} style={[styles.slide, { width: SCREEN_WIDTH }]}>
            {renderPreviewCard(idx)}
            <CustomText
              variant="H4"
              weight="Semibold"
              color={theme.primaryTextColor}
              textAlign="center"
              style={styles.slideTitle}>
              {slide.title}
            </CustomText>
            <CustomText
              variant="Medium"
              color={theme.tertiaryTextColor}
              textAlign="center"
              style={styles.slideDesc}>
              {slide.description}
            </CustomText>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {SLIDES.map((_, idx) => (
          <View
            key={idx}
            style={[
              styles.dot,
              {
                backgroundColor:
                  currentIndex === idx
                    ? theme.primaryColour
                    : theme.placeholderTextColor,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.footer}>
        <CustomButton text="Get Started" onPress={handleGetStarted} />
        <View style={styles.altRow}>
          <CustomButton
            text="Sign In"
            filled={false}
            removeStroke
            textColor={theme.primaryColour}
            onPress={() => navigation.navigate('SignInSelfHosted')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topSpacer: {
    flex: 0.25,
  },
  pager: {
    flex: 1,
  },
  slide: {
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.hairline,
    padding: 16,
  },
  cardTitle: {
    marginTop: 8,
    marginBottom: 14,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212, 212, 212, 1)',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#D4D4D4',
  },
  miniAvatarSm: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D4D4D4',
  },
  overlapAvatar: {
    marginLeft: -8,
  },
  plusBadge: {
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  purpleDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(151, 71, 255, 1)',
    marginRight: 6,
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mt12: {
    marginTop: 12,
  },
  ml4: {
    marginLeft: 4,
  },
  ml12: {
    marginLeft: 12,
  },
  greenIconBox: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: 'rgba(240, 253, 244, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  datePill: {
    backgroundColor: '#F5F5F5',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  progressTrack: {
    height: 4,
    backgroundColor: '#E5E5E5',
    borderRadius: 2,
    marginVertical: 10,
    overflow: 'hidden',
  },
  progressFill: {
    width: '33%',
    height: 4,
  },
  slideTitle: {
    marginTop: 28,
  },
  slideDesc: {
    marginTop: 14,
    maxWidth: 300,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  altRow: {
    marginTop: 4,
  },
});
