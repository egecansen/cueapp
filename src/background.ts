import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { defineGeofenceTask } from './lib/geofencing';
import { configureNotifications, installNotificationHandler } from './lib/notifications';
import { handleResponse } from './lib/responses';
import { whenHydrated } from './store/store';

/**
 * Everything that must exist before React renders, because the OS can start the
 * app with no screen at all: arriving at a place, or a notification button
 * pressed while the app is closed. index.ts imports this file first.
 */

const NOTIFICATION_TASK = 'cue-notification-actions';

defineGeofenceTask();

if (!TaskManager.isTaskDefined(NOTIFICATION_TASK)) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(NOTIFICATION_TASK, async ({ data }) => {
    if (data && 'actionIdentifier' in data) await handleResponse(data);
  });
}

if (Platform.OS === 'android') {
  // Lets "Done", "Snooze" and "Add a task" work without opening the app.
  Notifications.registerTaskAsync(NOTIFICATION_TASK).catch(() => {});
}

installNotificationHandler();

// Channel names and button labels are in the app's language, which is part of the saved settings.
void whenHydrated().then(configureNotifications);

// Taps and button presses while JavaScript is running.
Notifications.addNotificationResponseReceivedListener((response) => {
  void handleResponse(response);
});

// A tap that launched the app arrives before any listener exists.
try {
  const launch = Notifications.getLastNotificationResponse();
  if (launch) void handleResponse(launch);
} catch {
  // No launch response.
}
