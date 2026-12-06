import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ykath.onestrokesmash',
  appName: '一笔造物',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#E6DDD1',
    allowsLinkPreview: false,
    scrollEnabled: false,
    preferredContentMode: 'mobile',
  },
  plugins: {
    StatusBar: {
      style: 'LIGHT',
      overlaysWebView: true,
    },
  },
};

export default config;
