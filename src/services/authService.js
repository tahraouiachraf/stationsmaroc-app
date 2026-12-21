import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_ENDPOINT } from '../constants';
import { clearAuthToken, getAuthToken, setAuthToken } from './tokenStorage';
import { logError } from './logger';

const AUTH_TIMEOUT = 15000;
export const SESSION_DURATION = 30 * 60 * 1000;
export const LOGIN_TIMESTAMP_KEY = 'loginTimestamp';
let authRequestVersion = 0;
let sessionExpiredHandler = null;
let sessionExpiryPromise = null;

const apiClient = axios.create({
  baseURL: API_ENDPOINT,
  timeout: AUTH_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

// Intercepteur pour ajouter le token
apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const registerSessionExpiredHandler = handler => {
  sessionExpiredHandler = handler;
  return () => {
    if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
  };
};

apiClient.interceptors.response.use(
  response => response,
  async error => {
    const requestPath = String(error.config?.url || '').split('?')[0].replace(/\/+$/, '');
    const isLoginRequest = requestPath.endsWith('/login');

    if (error.response?.status === 401 && !isLoginRequest) {
      if (!sessionExpiryPromise) {
        sessionExpiryPromise = (async () => {
          if (sessionExpiredHandler) await sessionExpiredHandler();
          else await logoutUser();
        })().finally(() => {
          sessionExpiryPromise = null;
        });
      }
      await sessionExpiryPromise;
    }

    return Promise.reject(error);
  },
);

export const loginUser = async (email, password) => {
  const requestVersion = ++authRequestVersion;
  try {
    if (!email || !password) {
      throw new Error('Email et mot de passe sont requis');
    }

    const trimmedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      throw new Error('Veuillez entrer un email valide');
    }

    const response = await apiClient.post('/login', { email: trimmedEmail, password });

    if (!response.data || !response.data.token || !response.data.user) {
      throw new Error('Réponse serveur invalide - données manquantes');
    }

    const { token, user } = response.data;
    if (requestVersion !== authRequestVersion) {
      throw new Error('Cette tentative de connexion a été annulée.');
    }

    try {
      await setAuthToken(token);
      await AsyncStorage.setItem(LOGIN_TIMESTAMP_KEY, Date.now().toString());
      await clearLegacyUserCache();
    } catch (storageError) {
      await logoutUser();
      throw storageError;
    }
    return { token, user };

  } catch (error) {
    let errorMessage = 'Erreur lors de la connexion';
    
    if (axios.isAxiosError(error)) {
      if (error.response) {
        errorMessage = error.response.data?.message || 
                       error.response.data?.error || 
                       `Erreur serveur (${error.response.status})`;
      } else if (error.code === 'ECONNABORTED') {
        errorMessage = 'Délai de connexion dépassé';
      } else if (error.message.includes('Network Error')) {
        errorMessage = 'Erreur réseau - Vérifiez votre connexion internet';
      }
    } else {
      errorMessage = error.message || errorMessage;
    }

    throw new Error(errorMessage);
  }
};

export const isLoggedIn = async () => {
  const token = await getAuthToken();
  if (!token) {
    await clearLegacyUserCache();
    await AsyncStorage.removeItem(LOGIN_TIMESTAMP_KEY);
    return false;
  }

  const loginTimestamp = await AsyncStorage.getItem(LOGIN_TIMESTAMP_KEY);
  const timestamp = Number(loginTimestamp);
  if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > Date.now() + 60_000) {
    await logoutUser();
    return false;
  }

  const elapsed = Date.now() - timestamp;
  if (elapsed >= SESSION_DURATION) {
    await logoutUser();
    return false;
  }

  return true;
};

export const clearLegacyUserCache = async () => {
  await AsyncStorage.multiRemove(['userData', 'userId']);
};

export const logoutUser = async () => {
  authRequestVersion += 1;
  try {
    await clearAuthToken();
    await AsyncStorage.multiRemove([LOGIN_TIMESTAMP_KEY, 'userData', 'userId']);
  } catch (error) {
    logError('Logout cleanup failed', error);
    throw error;
  }
};

export { apiClient, getAuthToken };
