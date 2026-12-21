import { logError } from './logger';
import { apiClient } from './authService';

export const getSubCategories = async () => {
    try {
        const response = await apiClient.get('/subcategories');
        const d = response.data.data || {};
        return {
            success: true,
            subCategories: Array.isArray(d.subCategories) ? d.subCategories : [],
            categories: Array.isArray(d.categories) ? d.categories : [],
        };
    } catch (error) {
        return {
            success: false,
            subCategories: [],
            categories: [],
            message: error.response?.data?.message || 'Erreur de chargement des sous-catégories'
        };
    }
};

export const getSubCategoryById = async (id) => {
    try {
        const response = await apiClient.get(`/subcategories/${id}`);
        return {
            success: true,
            data: response.data.data
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            message: error.response?.data?.message || 'Sous-catégorie introuvable'
        };
    }
};

export const createSubCategory = async (formData) => {
    try {
        const response = await apiClient.post('/subcategories', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
        });

        if (!response.data?.success) {
            return {
                success: false,
                message: response.data?.message || 'Échec de la création',
            };
        }

        return { success: true, data: response.data.data };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            errors: error.response?.data?.errors || {},
            message: error.response?.data?.message || 'Erreur lors de la création'
        };
    }
};

export const updateSubCategory = async (id, formData) => {
    try {
        const response = await apiClient.post(`/subcategories/${id}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
        });

        if (!response.data?.success) {
            return {
                success: false,
                message: response.data?.message || 'Échec de la mise à jour',
            };
        }

        return { success: true, data: response.data.data };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            errors: error.response?.data?.errors || {},
            message: error.response?.data?.message || 'Erreur lors de la mise à jour'
        };
    }
};

export const deleteSubCategory = async (id) => {
    try {
        const response = await apiClient.delete(`/subcategories/${id}`);

        return {
            success: true,
            message: response.data?.message || 'Sous-catégorie supprimée avec succès',
            data: response.data?.data || null
        };
    } catch (error) {
        logError('Application error', error);
        return {
            success: false,
            message: error.response?.data?.message || 'Erreur lors de la suppression'
        };
    }
};