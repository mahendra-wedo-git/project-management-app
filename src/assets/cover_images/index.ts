import type { ImageSourcePropType } from 'react-native';

export interface PresetCoverImage {
  id: string;
  fileName: string;
  source: ImageSourcePropType;
}

export const PRESET_COVER_IMAGES: PresetCoverImage[] = [
  { id: 'cover-3', fileName: 'cover_3.jpg', source: require('./image_3.jpg') },
  { id: 'cover-6', fileName: 'cover_6.jpg', source: require('./image_6.jpg') },
  { id: 'cover-7', fileName: 'cover_7.jpg', source: require('./image_7.jpg') },
  { id: 'cover-8', fileName: 'cover_8.jpg', source: require('./image_8.jpg') },
  { id: 'cover-10', fileName: 'cover_10.jpg', source: require('./image_10.jpg') },
  { id: 'cover-12', fileName: 'cover_12.jpg', source: require('./image_12.jpg') },
  { id: 'cover-13', fileName: 'cover_13.jpg', source: require('./image_13.jpg') },
  { id: 'cover-15', fileName: 'cover_15.jpg', source: require('./image_15.jpg') },
  { id: 'cover-17', fileName: 'cover_17.jpg', source: require('./image_17.jpg') },
  { id: 'cover-21', fileName: 'cover_21.jpg', source: require('./image_21.jpg') },
  { id: 'cover-23', fileName: 'cover_23.jpg', source: require('./image_23.jpg') },
  { id: 'cover-28', fileName: 'cover_28.jpg', source: require('./image_28.jpg') },
];
