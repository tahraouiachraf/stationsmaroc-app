import { apiClient } from './authService';
import { getAuthToken } from './authService';
import { API_ENDPOINT } from '../constants';

const handleApiError = (error, defaultMessage) => {
    console.error('API Error:', error.response?.data || error.message);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;
    throw new Error(errorMessage);
};

export const getCustomers = async () => {
    try {
        const response = await apiClient.get('/customers');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Invalid server response');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des clients');
    }
};

export const getCustomerById = async (id) => {
    try {
        const response = await apiClient.get(`/customers/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Client non trouvé');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération du client');
    }
};

export const createCustomer = async (customerData) => {
    try {
        const response = await apiClient.post('/customers', customerData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création du client');
    }
};

export const updateCustomer = async (id, customerData) => {
    try {
        const response = await apiClient.put(`/customers/${id}`, customerData);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour du client');
    }
};

export const deleteCustomer = async (id) => {
    try {
        const response = await apiClient.delete(`/customers/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression du client');
    }
};

const extractInvoiceError = async (response) => {
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
        const errorData = await response.json();
        if (errorData.message && errorData.message.includes('Aucune transaction')) {
            return 'Aucune transaction trouvée pour la période sélectionnée. Veuillez choisir une autre période.';
        }
        return errorData.message || errorData.error || 'Erreur lors de la génération de la facture';
    }

    return `Erreur lors de la génération de la facture (HTTP ${response.status})`;
};

export const generateInvoice = async (customerId, month, year) => {
    try {
        const token = await getAuthToken();
        if (!token) throw new Error("Session expirée. Veuillez vous reconnecter.");
        const url = `${API_ENDPOINT}/customers/${customerId}/invoice?month=${month}&year=${year}`;

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/pdf, application/json',
            },
        });

        const contentType = response.headers.get('content-type') || '';

        if (!response.ok || contentType.includes('application/json')) {
            throw new Error(await extractInvoiceError(response));
        }

        if (!contentType.includes('application/pdf') && !contentType.includes('application/octet-stream')) {
            throw new Error(await extractInvoiceError(response));
        }

        const blob = await response.blob();

        if (!blob || blob.size === 0) {
            throw new Error('Le PDF généré est vide');
        }

        return blob;
    } catch (error) {
        console.error('Erreur génération facture:', error?.message);
        throw error;
    }
};