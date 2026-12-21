import { logError } from './logger';
import { apiClient } from './authService';

const handleApiError = (error, defaultMessage, navigation) => {
    logError('Application error', error);

    const errorMessage = error?.response?.data?.message || error.message || defaultMessage;

    throw new Error(errorMessage);
};

// Obtenir balance
export const getBalance = async (navigation) => {
    try {
        const response = await apiClient.get('/balances');

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Balance non trouvée');
        }

        return response.data?.data;
    } catch (error) {
        return handleApiError(error, 'Erreur lors du chargement de la balance', navigation);
    }
};
