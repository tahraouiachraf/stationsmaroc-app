import { apiClient } from './authService';

const handleApiError = (error, defaultMessage, navigation) => {
    console.error('API Error:', error.response?.data || error.message);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;


    throw error;
};

export const getPayments = async (navigation) => {
    try {
        const response = await apiClient.get('/purchase-payments');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération des paiements', navigation);
    }
};

// Fonction pour récupérer les achats en attente de paiement
export const getPendingPurchases = async (navigation) => {
    try {
        const response = await apiClient.get('/purchase-payments/pending');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }
        return response.data.data || [];
    } catch (error) {
        console.error('Erreur getPendingPurchases:', error);
        handleApiError(error, 'Erreur lors de la récupération des achats en attente', navigation);
    }
};

export const getPaymentById = async (id, navigation) => {
    try {
        const response = await apiClient.get(`/purchase-payments/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Paiement non trouvé');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération du paiement', navigation);
    }
};

export const createPayment = async (paymentData, navigation) => {
    try {
        const response = await apiClient.post('/purchase-payments', paymentData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création du paiement');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création du paiement', navigation);
    }
};

export const updatePayment = async (id, paymentData, navigation) => {
    try {
        const response = await apiClient.put(`/purchase-payments/${id}`, paymentData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour du paiement');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour du paiement', navigation);
    }
};

export const deletePayment = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`/purchase-payments/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression du paiement');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression du paiement', navigation);
    }
};