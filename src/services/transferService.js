import { logError } from './logger';
import { apiClient } from './authService';

export const getTransfers = async () => {
    try {
        const response = await apiClient.get('/transfers');

        return {
            success: true,
            data: response.data.data || response.data
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to load transfers'
        };
    }
};

export const getTransferById = async (id) => {
    try {
        const response = await apiClient.get(`/transfers/${id}`);

        return {
            success: true,
            data: response.data.data || response.data
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            message: error.response?.data?.message || 'Transfer not found'
        };
    }
};

export const createTransfer = async (transferData) => {
    try {
        const formData = new FormData();

        const amount = Number(transferData.amount);
        if (isNaN(amount)) {
            throw new Error('Montant invalide');
        }

        formData.append('amount', amount);
        formData.append('date', transferData.date);
        formData.append('note', transferData.note || '');

        if (transferData.piece_jointe) {
            const fileExtension = transferData.piece_jointe.uri.split('.').pop().toLowerCase();
            const fileName = transferData.piece_jointe.name || `transfer_${Date.now()}.${fileExtension}`;

            formData.append('piece_jointe', {
                uri: transferData.piece_jointe.uri,
                name: fileName,
                type: transferData.piece_jointe.type || `image/${fileExtension}`,
            });
        }

        const response = await apiClient.post('/transfers', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (response.data && response.data.success === false) {
            return {
                success: false,
                errors: response.data.errors || {},
                message: response.data.message || 'Solde insuffisant'
            };
        }

        return {
            success: true,
            data: response.data.data,
            message: response.data.message
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            errors: error.response?.data?.errors || {},
            message: error.response?.data?.message || 'Échec de la création du transfert'
        };
    }
};

export const updateTransfer = async (id, transferData) => {
    try {
        const formData = new FormData();

        const amount = Number(transferData.amount);
        if (isNaN(amount)) {
            throw new Error('Montant invalide');
        }

        formData.append('amount', amount);
        formData.append('date', transferData.date);
        formData.append('note', transferData.note || '');

        if (transferData.piece_jointe === null) {
            formData.append('remove_piece_jointe', '1');
        } else if (transferData.piece_jointe) {
            const fileExtension = transferData.piece_jointe.uri.split('.').pop().toLowerCase();
            const fileName = transferData.piece_jointe.name || `transfer_${Date.now()}.${fileExtension}`;

            formData.append('piece_jointe', {
                uri: transferData.piece_jointe.uri,
                name: fileName,
                type: transferData.piece_jointe.type || `image/${fileExtension}`,
            });
        }

        const response = await apiClient.post(`/transfers/${id}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (response.data && response.data.success === false) {
            return {
                success: false,
                errors: response.data.errors || {},
                message: response.data.message || 'Échec de la mise à jour'
            };
        }

        return {
            success: true,
            data: response.data.data,
            message: response.data.message
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            errors: error.response?.data?.errors || {},
            message: error.response?.data?.message || 'Échec de la mise à jour du transfert'
        };
    }
};

export const deleteTransfer = async (id) => {
    try {
        const response = await apiClient.delete(`/transfers/${id}`);

        return {
            success: true,
            message: response.data?.message || 'Transfer deleted successfully',
            data: response.data?.data || null
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to delete transfer'
        };
    }
};