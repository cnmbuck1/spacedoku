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
};

export default config;
