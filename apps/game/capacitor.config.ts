import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.przemekkojs.pisuarchooser',
  appName: 'Pisuar Chooser',
  webDir: 'dist',
  // Fullscreen game: Capacitor 9 would otherwise show the status and navigation bars again.
  plugins: { SystemBars: { hidden: true } },
};

export default config;
