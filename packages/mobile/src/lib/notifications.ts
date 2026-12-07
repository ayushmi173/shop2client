import * as Notifications from 'expo-notifications';
import * as Permissions from 'expo-permissions';
import api from './api';
import { Platform } from 'react-native';

export async function registerForPush() {
  // Request permission from user
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    console.log('Push notification permission not granted');
    return null;
  }

  // Get the Expo push token
  const info = await Notifications.getExpoPushTokenAsync({
    experiment: {
      isAlertOnlyPush: true,
    },
  });

  // Register token with backend
  const response = await api.post('/api/v1/push-tokens', {
    token: info.data,
    platform: Platform.OS,
  });

  console.log('Push token registered:', response.data);
  return info.data;
}

// Android only: set notification channel importance
if (__DEV__) {
  Notifications.setNotificationChannelAsync('default', {
    importance: Notifications.AndroidImportance.HIGH,
    sound: true,
  });
}