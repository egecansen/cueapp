import { Platform } from 'react-native';

import appConfig from '../app.json';

export const APP_NAME = 'Cue';

/**
 * The version this build is. Read from app.json, which the release workflow
 * stamps with the tag (v1.3.0 → 1.3.0) before the app is bundled. Between
 * releases app.json holds the next version number.
 */
export const APP_VERSION: string = appConfig.expo.version;

/**
 * The web build exists to show the app, not to replace it: browsers cannot
 * schedule these reminders or watch places in the background.
 */
export const IS_PREVIEW = Platform.OS === 'web';
