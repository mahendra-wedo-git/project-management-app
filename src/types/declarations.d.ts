declare module '*.svg' {
  import type { FC } from 'react';
  import type { SvgProps } from 'react-native-svg';
  const content: FC<SvgProps>;
  export default content;
}

declare module '*.png' {
  const value: number;
  export default value;
}

declare module '*.jpg' {
  const value: number;
  export default value;
}

declare module '*.jpeg' {
  const value: number;
  export default value;
}

declare module '*.gif' {
  const value: number;
  export default value;
}

declare module 'react-native-config' {
  export interface NativeConfig {
    BASE_API?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_SERVER_CLIENT_ID?: string;
    GOOGLE_IOS_CLIENT_ID?: string;
    REVERSED_GOOGLE_IOS_CLIENT_ID?: string;
    UNSPLASH_API?: string;
    WEB_URL?: string;
    SENTRY_DSN?: string;
    ENABLE_O_AUTH?: string;
  }
  export const Config: NativeConfig;
  export default Config;
}
