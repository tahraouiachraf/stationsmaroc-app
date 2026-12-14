import { apiClient } from './authService';
import { API_ENDPOINT } from '../constants';

const API_URL = `${API_ENDPOINT}/users`;

// Fonction de gestion des erreurs API
const handleApiError = (error, defaultMessage, navigation) => {
    console.error('API Error:', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;


    throw new Error(errorMessage);
};

// Fonction pour obtenir les utilisateurs
export const getUsers = async (navigation) => {
    try {
        const response = await apiClient.get(API_URL);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Réponse serveur invalide');
        }

        // Retourner les utilisateurs et les rôles accessibles
        return {
            users: response.data.data || [],
            accessibleRoles: response.data.accessible_roles || []
        };
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des utilisateurs', navigation);
    }
};

// Fonction pour obtenir un utilisateur spécifique
export const getUser = async (id, navigation) => {
    try {
        const response = await apiClient.get(`${API_URL}/${id}`);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Utilisateur non trouvé');
        }

        return {
            user: response.data.data || null,
            accessibleRoles: response.data.accessible_roles || []
        };
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement de l\'utilisateur', navigation);
    }
};

// Fonction pour créer un utilisateur
export const createUser = async (data, navigation) => {
    try {
        const cleanData = { ...data };
        if (cleanData.phone === '') delete cleanData.phone;
        if (!cleanData.roles || !Array.isArray(cleanData.roles)) {
            cleanData.roles = [];
        }
        if (!cleanData.password) {
            throw new Error('Le mot de passe est requis');
        }

        const response = await apiClient.post(API_URL, cleanData);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la création');
        }

        return response.data;
    } catch (error) {
        console.error('User creation failed:', error.response?.data || error.message);

        if (error.response?.status === 422) {
            const validationErrors = {};
            Object.entries(error.response.data.errors || {}).forEach(([key, value]) => {
                validationErrors[key] = Array.isArray(value) ? value[0] : value;
            });
            throw {
                message: 'Veuillez corriger les erreurs du formulaire',
                errors: validationErrors
            };
        }

        throw new Error(error.response?.data?.message || error.message || 'Erreur inconnue');
    }
};

// Fonction pour mettre à jour un utilisateur
export const updateUser = async (id, data, navigation) => {
    try {
        const cleanData = { ...data };

        if (cleanData.phone === '') delete cleanData.phone;
        if (cleanData.password === '' || cleanData.password === undefined) {
            delete cleanData.password;
            delete cleanData.password_confirmation;
        }

        if (!cleanData.roles || !Array.isArray(cleanData.roles)) {
            cleanData.roles = [];
        }

        // Filtrer les rôles pour n'envoyer que ceux accessibles
        // (le backend fera la validation, mais on peut pré-filtrer)

        const response = await apiClient.put(`${API_URL}/${id}`, cleanData);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la mise à jour');
        }

        return response.data;
    } catch (error) {
        console.error('User update failed:', error.response?.data || error.message);

        if (error.response?.status === 422) {
            const validationErrors = {};
            Object.entries(error.response.data.errors || {}).forEach(([key, value]) => {
                validationErrors[key] = Array.isArray(value) ? value[0] : value;
            });
            throw {
                message: 'Veuillez corriger les erreurs du formulaire',
                errors: validationErrors
            };
        }

        throw new Error(error.response?.data?.message || error.message || 'Erreur inconnue');
    }
};

// Fonction pour supprimer un utilisateur
export const deleteUser = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`${API_URL}/${id}`);

        if (!response.data?.success) {
            throw new Error(response.data?.message || 'Échec de la suppression de l\'utilisateur');
        }

        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression de l\'utilisateur', navigation);
    }
};