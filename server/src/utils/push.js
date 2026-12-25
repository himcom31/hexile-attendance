const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

// Sends one push notification through Expo. Failures are logged and never break the request.
export async function sendPush(token, title, body) {
  if (!token || !token.startsWith('ExponentPushToken')) return;
  try {
    await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ to: token, title, body, sound: 'default' }),
    });
  } catch (err) {
    console.error('Push failed:', err.message);
  }
}