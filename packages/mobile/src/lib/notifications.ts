import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api } from './api';
import { Platform } from 'react-native';

// Ensure push notifications also show a banner/alert while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPush() {
  // Request permission from user
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    console.log('Push notification permission not granted');
    return null;
  }

  // Get the Expo push token
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    console.warn(
      'Push notifications need an EAS project ID in the Expo app config.',
    );
    return null;
  }

  const info = await Notifications.getExpoPushTokenAsync({ projectId });

  // Register token with backend
  const response = await api.post('/push-tokens', {
    token: info.data,
    platform: Platform.OS,
  });

  console.log('Push token registered:', response.data);
  return info.data;
}

// Android only: set notification channel importance
if (Platform.OS === 'android') {
  void Notifications.setNotificationChannelAsync('default', {
    name: 'Default',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  });
}
