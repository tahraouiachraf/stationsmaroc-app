import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { BASE_URL } from '../constants';
import { getAuthToken } from './tokenStorage';

export const isOwnMediaUrl = uri => {
    try {
        const url = new URL(uri);
        return url.origin === new URL(BASE_URL).origin && url.pathname.startsWith('/storage/');
    } catch { return false; }
};

export const openProtectedAttachment = async uri => {
    if (!isOwnMediaUrl(uri)) throw new Error('Adresse de pièce jointe non autorisée.');
    const token = await getAuthToken();
    if (!token) throw new Error('Veuillez vous reconnecter.');
    const headers = { Authorization: `Bearer ${token}` };
    if (Platform.OS === 'web') {
        const response = await fetch(uri, { headers, cache: 'no-store' });
        if (!response.ok) throw new Error('Pièce jointe indisponible ou accès refusé.');
        const url = URL.createObjectURL(await response.blob());
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = new URL(uri).pathname.split('/').pop() || 'piece-jointe';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return;
    }
    const extension = new URL(uri).pathname.split('.').pop()?.toLowerCase();
    if (!['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension)) throw new Error('Format non pris en charge.');
    const local = `${FileSystem.cacheDirectory}attachment-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    try {
        const result = await FileSystem.downloadAsync(uri, local, { headers });
        if (result.status !== 200) throw new Error('Pièce jointe indisponible ou accès refusé.');
        if (!await Sharing.isAvailableAsync()) throw new Error('Ouverture des fichiers indisponible.');
        await Sharing.shareAsync(local);
    } finally {
        await FileSystem.deleteAsync(local, { idempotent: true });
    }
};
