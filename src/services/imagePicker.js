import { Alert, Linking, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

// iOS refuse de présenter le sélecteur tant que la modale précédente
// (ImagePickerModal) est encore en train de se fermer.
const MODAL_DISMISS_DELAY = Platform.OS === 'ios' ? 450 : 0;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const showSettingsAlert = message => {
    Alert.alert('Autorisation requise', message, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Ouvrir les réglages', onPress: () => Linking.openSettings() },
    ]);
};

/**
 * Ouvre l'appareil photo ou la galerie et renvoie le résultat d'expo-image-picker,
 * ou null si l'utilisateur a refusé l'autorisation.
 * La galerie système (PHPicker sur iOS 14+) ne demande aucune autorisation.
 */
export const launchImagePicker = async (source, options = {}) => {
    await wait(MODAL_DISMISS_DELAY);
    const pickerOptions = { mediaTypes: ['images'], ...options };

    if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            showSettingsAlert("Autorisez l'accès à l'appareil photo dans les réglages pour prendre une photo.");
            return null;
        }
        return ImagePicker.launchCameraAsync(pickerOptions);
    }

    return ImagePicker.launchImageLibraryAsync(pickerOptions);
};
