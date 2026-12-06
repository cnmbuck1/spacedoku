import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cnmbuckstudios.crystalien',
  appName: 'Crystalien',
  webDir: 'dist',
  backgroundColor: '#0A1019',
  ios: {
    contentInset: 'never',
    scrollEnabled: false,
    backgroundColor: '#0A1019',
  },
  // Firebase Analytics through Swift Package Manager. The AnalyticsWithoutAdIdSupport trait links Firebase
  // without the advertising identifier (no IDFA, no App Tracking Transparency prompt).
  experimental: {
    ios: {
      spm: {
        swiftToolsVersion: '6.1',
        packageTraits: { '@capacitor-firebase/analytics': ['AnalyticsWithoutAdIdSupport'] },
        packageOptions: { '@capacitor-firebase/analytics': { symlink: true } },
      },
    },
  },
};

export default config;
