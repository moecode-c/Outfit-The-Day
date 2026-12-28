import Constants from 'expo-constants';

const trim = (s: string | undefined) => (s ?? '').trim().replace(/\/+$/, '');

/** In development the API runs on the computer that serves the app (Metro), on port 4000. */
const devHost = () => {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:4000` : 'http://localhost:4000';
};

export const API_URL = trim(process.env.EXPO_PUBLIC_API_URL) || devHost();
/** The website, for links people share. */
export const WEB_URL = trim(process.env.EXPO_PUBLIC_WEB_URL) || API_URL.replace(/:4000$/, ':3000');
const UPLOADS = trim(process.env.EXPO_PUBLIC_UPLOADS_URL) || `${API_URL}/uploads`;
export const UPLOADS_URL = UPLOADS;
