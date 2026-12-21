import { logError } from './logger';
import { apiClient } from './authService';

export const getStocks = async () => {
    try {
        const response = await apiClient.get('/stocks');

        return response.data;
    } catch (error) {
        logError('Application error', error);
        return [];
    }
};
