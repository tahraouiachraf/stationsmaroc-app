export const API_ENDPOINT = 'https://stationsmaroc.com/api/v2';

export const BASE_URL = API_ENDPOINT.replace('/api/v2', '');

// Politique de confidentialité publiée sur le site vitrine.
export const PRIVACY_POLICY_URL = 'https://stationmaroc.com/politique-confidentialite';

export const TRANSACTION_NATURES = [
    { value: 'achat', label: 'Achat' },
    { value: 'vente', label: 'Vente' },
    { value: 'charge', label: 'Charge' },
    { value: 'transfert', label: 'Transfert' },
    { value: 'paiement', label: 'Paiement' },
    { value: 'credit', label: 'Crédit' },
    { value: 'remboursement', label: 'Remboursement' },
];

export const PAYMENT_MODES = [
    { value: 'espece',  label: 'Espèce'            },
    { value: 'cheque',  label: 'Chèque'            },
    { value: 'virement',label: 'Virement bancaire' },
];

export const img = {
    logo: require('../../assets/logo.png'),
};