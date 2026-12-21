import { logError } from './logger';
import { apiClient } from './authService';

const handleApiError = (error, defaultMessage) => {
    // The apiClient interceptor will handle 401s
    logError('Application error', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;
    throw new Error(errorMessage);
};

export const getCategories = async () => {
    try {
        const response = await apiClient.get('/categories');
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Invalid server response');
        }
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des catégories');
    }
};

export const getCategoryById = async (id) => {
    try {
        const response = await apiClient.get(`/categories/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Catégorie non trouvée');
        }
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération de la catégorie');
    }
};

export const createCategory = async (categoryData) => {
    try {
        const formData = new FormData();

        formData.append('name', categoryData.name);
        formData.append('active', categoryData.active ? '1' : '0');
        if (categoryData.partner_id) formData.append('partner_id', categoryData.partner_id);

        // Nouvelle image uniquement si un objet {uri, name, type} est fourni
        if (categoryData.image) {
            const fileExtension = categoryData.image.uri.split('.').pop().toLowerCase();
            const fileName = categoryData.image.name || `category_${Date.now()}.${fileExtension}`;

            formData.append('image', {
                uri: categoryData.image.uri,
                name: fileName,
                type: categoryData.image.type || `image/${fileExtension}`,
            });
        }

        const response = await apiClient.post('/categories', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
        });

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création de la catégorie');
    }
};

export const updateCategory = async (id, categoryData) => {
    try {
        const formData = new FormData();

        formData.append('name', categoryData.name);
        formData.append('active', categoryData.active ? '1' : '0');
        if (categoryData.partner_id) formData.append('partner_id', categoryData.partner_id);

        // image === null  -> suppression explicite
        // image objet     -> nouveau fichier à uploader
        // image undefined -> inchangée, on n'envoie rien
        if (categoryData.image === null) {
            formData.append('remove_image', '1');
        } else if (categoryData.image) {
            const fileExtension = categoryData.image.uri.split('.').pop().toLowerCase();
            const fileName = categoryData.image.name || `category_${Date.now()}.${fileExtension}`;

            formData.append('image', {
                uri: categoryData.image.uri,
                name: fileName,
                type: categoryData.image.type || `image/${fileExtension}`,
            });
        }

        const response = await apiClient.post(`/categories/${id}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
        });

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour de la catégorie');
    }
};

export const deleteCategory = async (id) => {
    try {
        const response = await apiClient.delete(`/categories/${id}`);
        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression');
        }
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression de la catégorie');
    }
};