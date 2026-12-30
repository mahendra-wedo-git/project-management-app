import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImagePlus, Trash2, X } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  PRESET_COVER_IMAGES,
  type PresetCoverImage,
} from '../../assets/cover_images';
import { resolveAssetUrl } from '../../api/endpoints';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchUnsplashImages,
  type UnsplashImage,
} from '../../store/slices/profileSlice';
import { CustomButton } from '../CustomButton';
import { CustomText } from '../CustomText';
import { ShimmerBox } from '../ShimmerLoader';

export type CoverPickerTab = 'unsplash' | 'images' | 'upload';

export interface SelectedUploadAsset {
  uri: string;
  name: string;
  type: string;
}

interface CoverImagePickerModalProps {
  visible: boolean;
  currentCoverUrl?: string | null;
  busy?: boolean;
  onClose: () => void;
  onSelectUnsplash: (url: string) => Promise<void>;
  onSelectPreset: (preset: PresetCoverImage) => Promise<void>;
  onUploadFile: (asset: SelectedUploadAsset) => Promise<void>;
  onRemoveCover: () => Promise<void>;
}

/**
 * Three-tab cover image picker mirroring timely-fronted's ImagePickerPopover:
 * - Unsplash (live search via /api/unsplash/)
 * - Images (bundled preset cover images)
 * - Upload (device gallery upload with preview & remove)
 */
export const CoverImagePickerModal: React.FC<CoverImagePickerModalProps> = ({
  visible,
  currentCoverUrl,
  busy = false,
  onClose,
  onSelectUnsplash,
  onSelectPreset,
  onUploadFile,
  onRemoveCover,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { width: windowWidth } = useWindowDimensions();
  const hasUnsplashConfigured = useAppSelector(
    s => s.config.data.hasUnsplashConfigured,
  );

  const [activeTab, setActiveTab] = useState<CoverPickerTab>('unsplash');
  const [searchText, setSearchText] = useState('');
  const [unsplashImages, setUnsplashImages] = useState<UnsplashImage[]>([]);
  const [unsplashLoading, setUnsplashLoading] = useState(false);
  const [unsplashError, setUnsplashError] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [pickedAsset, setPickedAsset] = useState<SelectedUploadAsset | null>(
    null,
  );

  const loadUnsplash = useCallback(
    async (query: string) => {
      setUnsplashLoading(true);
      setUnsplashError(null);
      const res = await dispatch(fetchUnsplashImages(query));
      setUnsplashLoading(false);
      if (fetchUnsplashImages.fulfilled.match(res)) {
        setUnsplashImages(res.payload);
      } else {
        setUnsplashImages([]);
        setUnsplashError(
          (res.payload as string) || 'Unable to load Unsplash images.',
        );
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (!visible) {
      setSelectingId(null);
      setPickedAsset(null);
      return;
    }
    const defaultTab: CoverPickerTab = hasUnsplashConfigured
      ? 'unsplash'
      : 'images';
    setActiveTab(defaultTab);
    if (defaultTab === 'unsplash') {
      loadUnsplash(searchText);
    }
    // Load initial Unsplash images only when opening modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, hasUnsplashConfigured]);

  const handleTabPress = (tab: CoverPickerTab) => {
    Keyboard.dismiss();
    setActiveTab(tab);
    if (
      tab === 'unsplash' &&
      unsplashImages.length === 0 &&
      !unsplashLoading
    ) {
      loadUnsplash(searchText);
    }
  };

  const handlePickFromLibrary = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.8,
    });
    const asset = result.assets?.[0];
    if (!asset?.uri) {
      return;
    }
    setPickedAsset({
      uri: asset.uri,
      name: asset.fileName || `cover_${Date.now()}.jpg`,
      type: asset.type || 'image/jpeg',
    });
  };

  const handleUnsplashTap = async (item: UnsplashImage) => {
    if (busy || selectingId) {
      return;
    }
    setSelectingId(item.id);
    try {
      await onSelectUnsplash(item.urls.regular);
      onClose();
    } finally {
      setSelectingId(null);
    }
  };

  const handlePresetTap = async (preset: PresetCoverImage) => {
    if (busy || selectingId) {
      return;
    }
    setSelectingId(preset.id);
    try {
      await onSelectPreset(preset);
      onClose();
    } finally {
      setSelectingId(null);
    }
  };

  const handleUploadSubmit = async () => {
    if (!pickedAsset || busy) {
      return;
    }
    await onUploadFile(pickedAsset);
    setPickedAsset(null);
    onClose();
  };

  const handleRemove = async () => {
    if (busy) {
      return;
    }
    await onRemoveCover();
    onClose();
  };

  const numCols = windowWidth >= 640 ? 4 : 2;
  const gridGap = 10;
  const horizontalPad = 16;
  const cardWidth = Math.floor(
    (windowWidth - horizontalPad * 2 - gridGap * (numCols - 1)) / numCols,
  );
  const cardHeight = Math.round(cardWidth * 0.58);

  const previewUri = pickedAsset?.uri || resolveAssetUrl(currentCoverUrl);
  const tabs: Array<{ key: CoverPickerTab; label: string }> = [
    { key: 'unsplash', label: 'Unsplash' },
    { key: 'images', label: 'Images' },
    { key: 'upload', label: 'Upload' },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}>
          {/* Handle + Header */}
          <View style={styles.handleWrap}>
            <View
              style={[
                styles.handle,
                { backgroundColor: theme.borderStrong01Color },
              ]}
            />
          </View>

          <View style={styles.headerRow}>
            <CustomText variant="H6" weight="Semibold">
              Change cover
            </CustomText>
            <TouchableOpacity
              hitSlop={10}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close">
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>

          {/* Segmented Tabs (Unsplash | Images | Upload) */}
          <View
            style={[
              styles.tabTrack,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            {tabs.map(tab => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  activeOpacity={0.8}
                  onPress={() => handleTabPress(tab.key)}
                  style={[
                    styles.tabItem,
                    isActive && [
                      styles.tabItemActive,
                      {
                        backgroundColor: theme.primaryBackgroundDefaultColor,
                      },
                    ],
                  ]}>
                  <CustomText
                    variant="Small"
                    weight={isActive ? 'Semibold' : 'Medium'}
                    color={
                      isActive
                        ? theme.primaryTextColor
                        : theme.secondaryTextColor
                    }>
                    {tab.label}
                  </CustomText>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Tab Body */}
          <View style={styles.bodyWrap}>
            {activeTab === 'unsplash' ? (
              <View style={styles.tabContent}>
                <View style={styles.searchRow}>
                  <TextInput
                    value={searchText}
                    onChangeText={setSearchText}
                    returnKeyType="search"
                    onSubmitEditing={() => {
                      Keyboard.dismiss();
                      loadUnsplash(searchText);
                    }}
                    placeholder="Search for images"
                    placeholderTextColor={theme.placeholderTextColor}
                    style={[
                      styles.searchInput,
                      {
                        color: theme.primaryTextColor,
                        borderColor: theme.borderSubtle01Color,
                        backgroundColor: theme.primaryBackgroundDefaultColor,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={unsplashLoading}
                    onPress={() => {
                      Keyboard.dismiss();
                      loadUnsplash(searchText);
                    }}
                    style={[
                      styles.searchBtn,
                      { backgroundColor: theme.primaryColour },
                    ]}>
                    <CustomText
                      variant="Small"
                      weight="Semibold"
                      overrideColor
                      color="#FFFFFF">
                      Search
                    </CustomText>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.gridScroll}>
                  {unsplashLoading ? (
                    <View style={[styles.grid, { gap: gridGap }]}>
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <ShimmerBox
                          key={`unsplash-sk-${idx}`}
                          width={cardWidth}
                          height={cardHeight}
                          borderRadius={6}
                        />
                      ))}
                    </View>
                  ) : unsplashError ? (
                    <View style={styles.emptyWrap}>
                      <CustomText
                        variant="Small"
                        color={theme.secondaryTextColor}
                        textAlign="center">
                        {unsplashError}
                      </CustomText>
                      <TouchableOpacity
                        onPress={() => {
                      Keyboard.dismiss();
                      loadUnsplash(searchText);
                    }}
                        style={[
                          styles.retryBtn,
                          { borderColor: theme.borderSubtle01Color },
                        ]}>
                        <CustomText variant="Small" weight="Medium">
                          Retry
                        </CustomText>
                      </TouchableOpacity>
                    </View>
                  ) : unsplashImages.length === 0 ? (
                    <View style={styles.emptyWrap}>
                      <CustomText
                        variant="Small"
                        color={theme.placeholderTextColor}>
                        No images found.
                      </CustomText>
                    </View>
                  ) : (
                    <View style={[styles.grid, { gap: gridGap }]}>
                      {unsplashImages.map(item => {
                        const isItemBusy = selectingId === item.id;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            activeOpacity={0.82}
                            disabled={busy || Boolean(selectingId)}
                            onPress={() => handleUnsplashTap(item)}
                            style={[
                              styles.gridTile,
                              {
                                width: cardWidth,
                                height: cardHeight,
                                backgroundColor:
                                  theme.tertiaryBackgroundDefaultColor,
                              },
                            ]}>
                            <Image
                              source={{ uri: item.urls.small }}
                              style={styles.gridImg}
                              resizeMode="cover"
                            />
                            {isItemBusy ? (
                              <View style={styles.tileSpinnerOverlay}>
                                <ActivityIndicator color="#FFFFFF" />
                              </View>
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </ScrollView>
              </View>
            ) : activeTab === 'images' ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.gridScroll}>
                <View style={[styles.grid, { gap: gridGap }]}>
                  {PRESET_COVER_IMAGES.map(preset => {
                    const isItemBusy = selectingId === preset.id;
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        activeOpacity={0.82}
                        disabled={busy || Boolean(selectingId)}
                        onPress={() => handlePresetTap(preset)}
                        style={[
                          styles.gridTile,
                          {
                            width: cardWidth,
                            height: cardHeight,
                            backgroundColor:
                              theme.tertiaryBackgroundDefaultColor,
                          },
                        ]}>
                        <Image
                          source={preset.source}
                          style={styles.gridImg}
                          resizeMode="cover"
                        />
                        {isItemBusy ? (
                          <View style={styles.tileSpinnerOverlay}>
                            <ActivityIndicator color="#FFFFFF" />
                          </View>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            ) : (
              <View style={styles.uploadContent}>
                <TouchableOpacity
                  activeOpacity={0.82}
                  disabled={busy}
                  onPress={handlePickFromLibrary}
                  style={[
                    styles.uploadDropzone,
                    {
                      borderColor: theme.borderSubtle01Color,
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                    },
                  ]}>
                  {previewUri ? (
                    <>
                      <Image
                        source={{ uri: previewUri }}
                        style={styles.uploadPreviewImg}
                        resizeMode="cover"
                      />
                      <View style={styles.uploadEditPill}>
                        <CustomText
                          variant="XSmall"
                          weight="Medium"
                          overrideColor
                          color="#1F2937">
                          Tap to change
                        </CustomText>
                      </View>
                    </>
                  ) : (
                    <View style={styles.uploadEmptyInner}>
                      <ImagePlus
                        size={30}
                        color={theme.placeholderTextColor}
                      />
                      <CustomText
                        variant="Small"
                        weight="Medium"
                        color={theme.secondaryTextColor}>
                        Tap to select an image from your gallery
                      </CustomText>
                    </View>
                  )}
                </TouchableOpacity>

                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}>
                  File formats supported - .jpeg, .jpg, .png, .webp (max 5 MB)
                </CustomText>

                {currentCoverUrl ? (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={busy}
                    onPress={handleRemove}
                    style={[
                      styles.removeBtn,
                      { borderColor: theme.textErrorColor },
                    ]}>
                    <Trash2 size={15} color={theme.textErrorColor} />
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      overrideColor
                      color={theme.textErrorColor}>
                      Remove current cover
                    </CustomText>
                  </TouchableOpacity>
                ) : null}

                <View style={styles.uploadFooter}>
                  <CustomButton
                    text="Cancel"
                    filled={false}
                    disabled={busy}
                    onPress={onClose}
                    style={styles.uploadFooterBtn}
                  />
                  <CustomButton
                    text={busy ? 'Uploading...' : 'Upload & Save'}
                    disabled={!pickedAsset || busy}
                    loading={busy}
                    color={theme.primaryColour}
                    textColor="#FFFFFF"
                    onPress={handleUploadSubmit}
                    style={
                      !pickedAsset || busy
                        ? styles.uploadFooterBtnDisabled
                        : styles.uploadFooterBtn
                    }
                  />
                </View>
              </View>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    height: '78%',
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tabTrack: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemActive: {
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  bodyWrap: {
    flex: 1,
    minHeight: 0,
  },
  tabContent: {
    flex: 1,
    gap: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 14,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  searchBtn: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridScroll: {
    paddingBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridTile: {
    borderRadius: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  gridImg: {
    width: '100%',
    height: '100%',
  },
  tileSpinnerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 12,
  },
  retryBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  uploadContent: {
    flex: 1,
    gap: 12,
  },
  uploadDropzone: {
    flex: 1,
    minHeight: 180,
    maxHeight: 260,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  uploadPreviewImg: {
    width: '100%',
    height: '100%',
  },
  uploadEditPill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  uploadEmptyInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 9,
  },
  uploadFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 'auto',
    paddingTop: 8,
  },
  uploadFooterBtn: {
    flex: 1,
    height: 44,
    borderRadius: 8,
  },
  uploadFooterBtnDisabled: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    opacity: 0.5,
  },
});
