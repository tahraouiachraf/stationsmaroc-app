import { logError } from './logger';
import { apiClient } from './authService';

// Fonction de gestion des erreurs API
const handleApiError = (error, defaultMessage, navigation) => {
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;

    throw new Error(errorMessage);
};

// Récupérer toutes les charges
export const getCharges = async (navigation) => {
    try {
        const response = await apiClient.get('/charges');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des charges', navigation);
    }
};

// Récupérer une charge par son ID
export const getChargeById = async (id, navigation) => {
    try {
        const response = await apiClient.get(`/charges/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Charge non trouvée');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération de la charge', navigation);
    }
};

// Créer une nouvelle charge
export const createCharge = async (chargeData, navigation) => {
    try {
        const response = await apiClient.post('/charges', chargeData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création de la charge', navigation);
    }
};

// Mettre à jour une charge
export const updateCharge = async (id, chargeData, navigation) => {
    try {
        const response = await apiClient.put(`/charges/${id}`, chargeData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour de la charge', navigation);
    }
};

// Supprimer une charge
export const deleteCharge = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`/charges/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression de la charge', navigation);
    }
};
