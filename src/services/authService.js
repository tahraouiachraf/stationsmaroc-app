import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_ENDPOINT } from '../constants';
import { clearAuthToken, getAuthToken, setAuthToken } from './tokenStorage';

const AUTH_TIMEOUT = 15000;
const SESSION_DURATION = 30 * 60 * 1000; // 30 min en ms
const LOGIN_TIMESTAMP_KEY = 'loginTimestamp';
let authRequestVersion = 0;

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

// --- Gestion globale de la session -------------------------------------------
// AuthContext enregistre ces callbacks : un 401 déconnecte l'utilisateur partout,
// et chaque réponse réussie prolonge la session (expiration après inactivité).
let onUnauthorized = null;
let onActivity = null;
let lastActivityWrite = 0;
const AUTH_ROUTES = ['/login', '/logout'];

export const setSessionHandlers = ({ unauthorized, activity } = {}) => {
  onUnauthorized = unauthorized || null;
  onActivity = activity || null;
};

export const touchSession = async () => {
  const now = Date.now();
  if (now - lastActivityWrite < 60 * 1000) return;
  lastActivityWrite = now;
  await AsyncStorage.setItem(LOGIN_TIMESTAMP_KEY, now.toString()).catch(() => undefined);
  onActivity?.();
};

apiClient.interceptors.response.use(
  (response) => {
    const url = response.config?.url || '';
    const authenticated = !!response.config?.headers?.Authorization;
    if (authenticated && !AUTH_ROUTES.some(r => url.endsWith(r))) touchSession();
    return response;
  },
  async (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !AUTH_ROUTES.some(r => url.endsWith(r))) {
      onUnauthorized?.();
    }
    return Promise.reject(error);
  }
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

    const now = Date.now().toString();
    await AsyncStorage.multiSet([
      ['userData', JSON.stringify(user)],
      ['userId', String(user.id ?? '')],
      [LOGIN_TIMESTAMP_KEY, now]
    ]);

    if (requestVersion !== authRequestVersion) {
      throw new Error('Cette tentative de connexion a été annulée.');
    }
    await setAuthToken(token);
    lastActivityWrite = Date.now();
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
  if (!token) return false;

  const loginTimestamp = await AsyncStorage.getItem(LOGIN_TIMESTAMP_KEY);
  if (!loginTimestamp) return false;

  const elapsed = Date.now() - parseInt(loginTimestamp, 10);
  if (elapsed >= SESSION_DURATION) {
    await logoutUser();
    return false;
  }

  return true;
};

export const getCurrentUser = async () => {
  try {
    const userData = await AsyncStorage.getItem('userData');
    return userData ? JSON.parse(userData) : null;
  } catch (error) {
    console.error('Error getting current user:', error?.message);
    return null;
  }
};

export const logoutUser = async () => {
  authRequestVersion += 1;
  try {
    // Révoque le jeton côté serveur (au mieux) avant d'effacer les données locales.
    const token = await getAuthToken();
    if (token) {
      await apiClient.post('/logout', null, { timeout: 5000 }).catch(() => undefined);
    }
    await clearAuthToken();
    await AsyncStorage.multiRemove(['userData', 'userId', LOGIN_TIMESTAMP_KEY]);
  } catch (error) {
    console.error('Logout error:', error?.message);
    throw error;
  }
};

export { apiClient, getAuthToken };
