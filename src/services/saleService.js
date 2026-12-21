import { logError } from './logger';
import { apiClient } from './authService';

const getFieldLabel = (field) => {
    if (!field) return 'Champ';

    const productMatch = field.match(/^products\.(\d+)\.id$/);
    if (productMatch) return `Produit #${Number(productMatch[1]) + 1}`;

    const productQtyMatch = field.match(/^products\.(\d+)\.quantity$/);
    if (productQtyMatch) return `Quantité du produit #${Number(productQtyMatch[1]) + 1}`;

    const borneMatch = field.match(/^products\.(\d+)\.bornes\.(\d+)\.id$/);
    if (borneMatch) return `Borne #${Number(borneMatch[2]) + 1} du produit #${Number(borneMatch[1]) + 1}`;

    const borneQtyMatch = field.match(/^products\.(\d+)\.bornes\.(\d+)\.quantity$/);
    if (borneQtyMatch) return `Quantité de la borne #${Number(borneQtyMatch[2]) + 1} du produit #${Number(borneQtyMatch[1]) + 1}`;

    const creditClientMatch = field.match(/^credits\.(\d+)\.client$/);
    if (creditClientMatch) return `Client du crédit #${Number(creditClientMatch[1]) + 1}`;

    const creditAmountMatch = field.match(/^credits\.(\d+)\.montant$/);
    if (creditAmountMatch) return `Montant du crédit #${Number(creditAmountMatch[1]) + 1}`;

    const labels = {
        dateDebut: 'Date de début',
        dateFin: 'Date de fin',
        user: 'Pompiste',
        nbVentesTPE: 'Nombre de ventes TPE',
        total: 'Total TPE',
        nbCredits: 'Nombre de crédits',
        products: 'Produits',
        credits: 'Crédits',
    };

    return labels[field] || field;
};

const translateValidationMessage = (field, message) => {
    const label = getFieldLabel(field);
    const raw = String(message || '').toLowerCase();

    if (raw.includes('selected') && raw.includes('invalid')) {
        return `${label}: valeur introuvable ou non liée à votre station. Veuillez actualiser la liste puis sélectionner une valeur valide.`;
    }
    if (raw.includes('required')) return `${label}: champ obligatoire.`;
    if (raw.includes('must be a number') || raw.includes('numeric')) return `${label}: valeur numérique invalide.`;
    if (raw.includes('must be an integer') || raw.includes('integer')) return `${label}: nombre entier invalide.`;
    if (raw.includes('must be a date') || raw.includes('date')) return `${label}: date invalide.`;
    if (raw.includes('file') || raw.includes('mimes')) return `${label}: fichier invalide. Formats acceptés: PDF, JPG, JPEG ou PNG.`;
    if (raw.includes('may not be greater') || raw.includes('max')) return `${label}: fichier trop volumineux.`;

    return `${label}: ${message}`;
};

const formatValidationErrors = (errors) => {
    if (!errors || typeof errors !== 'object') return null;

    const messages = Object.entries(errors)
        .flatMap(([field, value]) => {
            const list = Array.isArray(value) ? value : [value];
            return list.map(message => translateValidationMessage(field, message));
        })
        .filter(Boolean);

    if (messages.length === 0) return null;

    return ['Veuillez corriger les champs suivants:', ...messages.map(message => `- ${message}`)].join('\n');
};

const handleApiError = (error, defaultMessage, navigation) => {
    const responseData = error.response?.data;
    logError('Application error', error);

    const validationMessage = formatValidationErrors(responseData?.errors);
    const errorMessage = validationMessage || responseData?.message || error.message || defaultMessage;

    const formattedError = new Error(errorMessage);
    formattedError.validationErrors = responseData?.errors || null;
    formattedError.status = error.response?.status;
    formattedError.source = responseData?.message || defaultMessage;
    throw formattedError;
};

const getFileExtension = (file) => {
    const source = file?.name || file?.fileName || file?.uri || '';
    const clean = String(source).split('?')[0].split('#')[0];
    const match = clean.match(/\.([a-zA-Z0-9]+)$/);
    return match ? match[1].toLowerCase() : 'jpg';
};

const getMimeType = (extension, providedType) => {
    const normalizedType = String(providedType || '').toLowerCase();
    if (normalizedType === 'image/jpg') return 'image/jpeg';
    if (['image/jpeg', 'image/png', 'application/pdf'].includes(normalizedType)) return normalizedType;
    if (extension === 'png') return 'image/png';
    if (extension === 'pdf') return 'application/pdf';
    return 'image/jpeg';
};

const normalizeUploadFile = (file, fallbackBaseName) => {
    if (!file?.uri) return null;
    const extension = getFileExtension(file);
    const safeExtension = extension === 'jpeg' ? 'jpg' : ['jpg', 'png', 'pdf'].includes(extension) ? extension : 'jpg';
    const currentName = file.name || file.fileName || '';
    const name = /\.(jpg|jpeg|png|pdf)$/i.test(currentName) ? currentName : fallbackBaseName + '.' + safeExtension;

    return {
        uri: file.uri,
        name,
        type: getMimeType(safeExtension, file.type || file.mimeType),
    };
};

const createSaleFormData = (data) => {
    const formData = new FormData();

    formData.append('dateDebut', data.dateDebut);
    formData.append('dateFin', data.dateFin);

    data.userIds.forEach(id => formData.append('user[]', id));

    formData.append('nbVentesTPE', String(data.nbVentesTPE));
    formData.append('total', String(data.total));
    formData.append('carte_station', String(data.carteStation ?? 0));
    formData.append('paiement_tpe', String(data.paiementTPE ?? 0));
    formData.append('carte_taqati', String(data.carteTaqati ?? 0));
    formData.append('nbCredits', String(data.nbCredits));

    if (Array.isArray(data.tpeAttachments)) {
        data.tpeAttachments.forEach((file, index) => {
            if (file.existingImage) {
                formData.append(`tpe_payments[${index}][existing_image]`, file.existingImage);
                return;
            }
            if (file.uri) {
                const upload = normalizeUploadFile(file, `tpe_${index}`);
                if (!upload) return;
                formData.append(`piece_jointe[${index}]`, upload);
                formData.append(`tpe_payments[${index}][piece_jointe]`, upload);
            }
        });
    }
    if (Array.isArray(data.products)) {
        data.products.forEach((product, pIdx) => {
            formData.append(`products[${pIdx}][id]`, product.id);
            if (product.quantity) {
                formData.append(`products[${pIdx}][quantity]`, String(product.quantity));
            }
            if (Array.isArray(product.bornes)) {
                product.bornes.forEach((borne, bIdx) => {
                    formData.append(`products[${pIdx}][bornes][${bIdx}][id]`, borne.id);
                    formData.append(`products[${pIdx}][bornes][${bIdx}][quantity]`, String(borne.quantity));
                    if (borne.image?.uri) {
                        const upload = normalizeUploadFile(borne.image, `borne_${pIdx}_${bIdx}`);
                        if (upload) formData.append(`products[${pIdx}][bornes][${bIdx}][images]`, upload);
                    }
                });
            }
        });
    }

    if (Array.isArray(data.credits)) {
        data.credits.forEach((credit, cIdx) => {
            if (credit.id) {
                formData.append(`credits[${cIdx}][id]`, credit.id);
            }
            formData.append(`credits[${cIdx}][client]`, credit.client);
            formData.append(`credits[${cIdx}][montant]`, String(credit.montant));
            if (credit.attachment?.uri) {
                const upload = normalizeUploadFile(credit.attachment, `credit_${cIdx}`);
                if (upload) formData.append(`credits[${cIdx}][piece_jointe]`, upload);
            }
        });
    }

    return formData;
};

export const getSales = async (navigation) => {
    try {
        const response = await apiClient.get('/sales');
        if (!response.data?.success) throw new Error(response.data?.message);
        return response.data.data || [];
    } catch (error) {
        handleApiError(error, 'Erreur lors du chargement des ventes', navigation);
    }
};

export const getSaleById = async (id, navigation) => {
    try {
        const response = await apiClient.get(`/sales/${id}`);
        if (!response.data?.success) throw new Error(response.data?.message);
        return response.data.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la récupération de la vente', navigation);
    }
};

export const createSale = async (saleData, navigation, onUploadProgress) => {
    try {
        const formData = createSaleFormData(saleData);
        const response = await apiClient.post('/sales', formData, {
            onUploadProgress,
            timeout: 120000,
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (!response.data?.success) throw new Error(response.data?.message);
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la création de la vente', navigation);
    }
};

export const updateSale = async (id, saleData, navigation, onUploadProgress) => {
    try {
        const formData = createSaleFormData(saleData);
        const response = await apiClient.post(`/sales/${id}`, formData, {
            onUploadProgress,
            timeout: 120000,
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (!response.data?.success) throw new Error(response.data?.message);
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la mise à jour de la vente', navigation);
    }
};

export const deleteSale = async (id, navigation) => {
    try {
        const response = await apiClient.delete(`/sales/${id}`);
        if (!response.data?.success) throw new Error(response.data?.message);
        return response.data;
    } catch (error) {
        handleApiError(error, 'Erreur lors de la suppression de la vente', navigation);
    }
};
