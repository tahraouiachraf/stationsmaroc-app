import { logError } from './logger';
import { apiClient } from './authService';

const handleApiError = (error, defaultMessage) => {
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;
    throw new Error(errorMessage);
};

export const getRoles = async () => {
    try {
        const response = await apiClient.get('/roles');
        if (!response.data?.success) throw new Error(response.data?.message || 'Réponse serveur invalide');
        return response.data.data || [];
    } catch (error) {
        return handleApiError(error, 'Erreur lors du chargement des rôles');
    }
};

export const getRole = async (id) => {
    try {
        const response = await apiClient.get(`/roles/${id}`);
        if (!response.data?.success) throw new Error(response.data?.message || 'Rôle non trouvé');
        return response.data.data || null;
    } catch (error) {
        logError('Application error', error);
        throw error;
    }
};

export const createRole = async (data) => {
    try {
        const response = await apiClient.post('/roles', data);
        if (!response.data?.success) throw new Error(response.data?.message || 'Échec de la création');
        return response.data;
    } catch (error) {
        return handleApiError(error, 'Erreur lors de la création du rôle');
    }
};

export const updateRole = async (id, data) => {
    try {
        const response = await apiClient.put(`/roles/${id}`, data);
        if (!response.data?.success) throw new Error(response.data?.message || 'Échec de la mise à jour');
        return response.data;
    } catch (error) {
        return handleApiError(error, 'Erreur lors de la mise à jour du rôle');
    }
};

export const deleteRole = async (id) => {
    try {
        const response = await apiClient.delete(`/roles/${id}`);
        if (!response.data?.success) throw new Error(response.data?.message || 'Échec de la suppression');
        return response.data;
    } catch (error) {
        return handleApiError(error, 'Erreur lors de la suppression du rôle');
    }
};
