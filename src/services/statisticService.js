import { logError } from './logger';
import { apiClient } from './authService';

const API_URL = '/statistics';

export const getStatistics = async (borneActive = true) => {
  try {
    const response = await apiClient.get(API_URL, {
      params: { borne_active: borneActive }
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || 'Erreur serveur');
    }

    return response.data.data || {};
  } catch (error) {
    logError('Application error', error);
    throw error;
  }
};