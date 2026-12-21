import { apiClient } from './authService';
import { logError } from './logger';

const namesOf = values => Array.isArray(values)
    ? values.map(value => typeof value === 'string' ? value : value?.name || value?.slug || value?.key).filter(Boolean)
    : [];

const handleApiError = (error, defaultMessage) => {
    logError('Profile request failed', error);
    const errorMessage = error.response?.data?.message || error.message || defaultMessage;
    throw new Error(errorMessage);
};

export const getProfile = async () => {
    try {
        const response = await apiClient.get('/profile');

        const data = response.data;

        if (!data || typeof data !== 'object' || !Number.isFinite(Number(data.id)) ||
            typeof data.name !== 'string' || typeof data.email !== 'string') {
            throw new Error('Profil invalide ou introuvable');
        }

        const roles = Array.isArray(data.roles) ? data.roles : [];
        const rolePermissions = roles.flatMap(role => Array.isArray(role?.permissions) ? role.permissions : []);

        return {
            id: Number(data.id),
            name: data.name,
            email: data.email,
            roles: namesOf(roles),
            permissions: namesOf(data.permissions ?? rolePermissions),
            language: data.language,
            preferred_language: data.preferred_language,
            locale: data.locale,
        };
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération du profil');
    }
};
