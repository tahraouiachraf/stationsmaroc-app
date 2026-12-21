import { logError } from './logger';
import { apiClient } from './authService';

const handleApiError = (error, defaultMessage, navigation) => {
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;

    throw error;
};

export const getTransactions = async (navigation) => {
    try {
        const response = await apiClient.get('/transactions');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse du serveur invalide.');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des transactions.', navigation);
    }
};

export const getTransactionById = async (id, navigation) => {
    try {
        const response = await apiClient.get(`/transactions/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Transaction non trouvée.');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération de la transaction.', navigation);
    }
};

export const createTransaction = async (transactionData, navigation) => {
    try {
        const response = await apiClient.post('/transactions', transactionData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création.');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création de la transaction.', navigation);
    }
};

export const updateTransaction = async (id, transactionData, navigation) => {
    try {
        const response = await apiClient.put(`/transactions/${id}`, transactionData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour.');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour de la transaction.', navigation);
    }
};

export const deleteTransaction = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`/transactions/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression.');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression de la transaction.', navigation);
    }
};
