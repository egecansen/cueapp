import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useStore } from '../store/store';

const enabled = () => Platform.OS !== 'web' && useStore.getState().settings.haptics;

/** A light tick for selections and toggles. */
export function tick(): void {
  if (enabled()) Haptics.selectionAsync().catch(() => {});
}

/** Checking something off. */
export function success(): void {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** A soft thud for primary actions. */
export function thud(): void {
  if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
