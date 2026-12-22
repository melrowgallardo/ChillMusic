import { Capacitor } from '@capacitor/core';
import { detectPlatform } from './platform';

export const platform = detectPlatform(navigator);
export const native = Capacitor.isNativePlatform() || Boolean(window.AndroidBridge);
export const standalone = window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)');
export const mobile = ['Android', 'iPhone', 'iPad'].includes(platform);
