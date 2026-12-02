import { Platform } from 'react-native';

export const APP_NAME = 'Cue';
export const APP_VERSION = '1.1.0';

/**
 * The web build exists to show the app, not to replace it: browsers cannot
 * schedule these reminders or watch places in the background.
 */
export const IS_PREVIEW = Platform.OS === 'web';
