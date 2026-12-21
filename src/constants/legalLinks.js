import { logError } from '../services/logger';
import { Linking } from 'react-native';

export const PRIVACY_POLICY_URL = 'https://stationmaroc.com/politique-confidentialite';
export const TERMS_URL = 'https://stationmaroc.com/terms';

export const openLegalLink = async url => {
    try {
        await Linking.openURL(url);
    } catch (error) {
        logError('Unable to open legal page', error);
    }
};
