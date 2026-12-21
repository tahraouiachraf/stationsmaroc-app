import { logError } from './logger';
import { apiClient } from './authService';

const handleApiError = (error, defaultMessage) => {
    // The apiClient interceptor will handle 401s if navigation is configured
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;
    throw new Error(errorMessage);
};

export const getBornes = async () => {
    try {
        const response = await apiClient.get('/bornes');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des bornes');
    }
};

export const Bornes = async () => {
    try {
        const response = await apiClient.get('/bornes');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }
        return response.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des bornes');
    }
};

export const getBorne = async (id) => {
    try {
        const response = await apiClient.get(`/bornes/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Borne non trouvée');
        }
        return response.data.data || null;
    } catch (error) {
        logError('Application error', error);
        throw error;
    }
};

export const createBorne = async (data) => {
    try {
        const response = await apiClient.post('/bornes', data);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création');
    }
};

export const updateBorne = async (id, data) => {
    try {
        const response = await apiClient.put(`/bornes/${id}`, data);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour');
    }
};

export const deleteBorne = async (id) => {
    try {
        const response = await apiClient.delete(`/bornes/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression');
    }
};
