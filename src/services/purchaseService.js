import { logError } from './logger';
import { apiClient } from './authService';

const handleApiError = (error, defaultMessage, navigation) => {
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;

    throw error; // Rethrow for the caller to handle
};

export const getPurchases = async (navigation) => {
    try {
        const response = await apiClient.get('/purchases');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Invalid server response');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des achats', navigation);
    }
};

export const getPurchaseById = async (id, navigation) => {
    try {
        const response = await apiClient.get(`/purchases/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Achat non trouvé');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération de l\'achat', navigation);
    }
};

export const createPurchase = async (purchaseData, navigation) => {
    try {
        const response = await apiClient.post('/purchases', purchaseData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création de l\'achat', navigation);
    }
};

export const updatePurchase = async (id, purchaseData, navigation) => {
    try {
        const response = await apiClient.put(`/purchases/${id}`, purchaseData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour de l\'achat', navigation);
    }
};

export const deletePurchase = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`/purchases/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression de l\'achat', navigation);
    }
};
