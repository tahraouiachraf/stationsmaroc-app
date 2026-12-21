import { logError } from './logger';
import { apiClient } from './authService';
import { API_ENDPOINT } from '../constants';

const API_URL = `${API_ENDPOINT}/suppliers`;

// Fonction de gestion des erreurs API
const handleApiError = (error, defaultMessage, navigation) => {
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;

    throw new Error(errorMessage);
};

// Fonction pour obtenir les fournisseurs
export const getSuppliers = async (navigation) => {
    try {
        const response = await apiClient.get(API_URL);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }

        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des fournisseurs', navigation);
    }
};

// Fonction pour obtenir un fournisseur spécifique
export const getSupplier = async (id, navigation) => {
    try {
        const response = await apiClient.get(`${API_URL}/${id}`);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Fournisseur non trouvé');
        }

        return response.data.data || null;
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement du fournisseur', navigation);
    }
};

// Fonction pour créer un fournisseur
export const createSupplier = async (data, navigation) => {
    try {
        const response = await apiClient.post(API_URL, data);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }

        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création', navigation);
    }
};

// Fonction pour mettre à jour un fournisseur
export const updateSupplier = async (id, data, navigation) => {
    try {
        const response = await apiClient.put(`${API_URL}/${id}`, data);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }

        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour', navigation);
    }
};

// Fonction pour supprimer un fournisseur
export const deleteSupplier = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`${API_URL}/${id}`);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression');
        }

        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression', navigation);
    }
};
