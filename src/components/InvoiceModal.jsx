import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, scaleSize, scaleFont } from '../theme/theme';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { generateInvoice } from '../services/customerService';

const InvoiceModal = ({ visible, onClose, customerId, customerName }) => {
    const { colors } = useAppTheme();
    const [loading, setLoading] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    const MONTHS = [
        { value: 1, label: 'Janvier' },
        { value: 2, label: 'Février' },
        { value: 3, label: 'Mars' },
        { value: 4, label: 'Avril' },
        { value: 5, label: 'Mai' },
        { value: 6, label: 'Juin' },
        { value: 7, label: 'Juillet' },
        { value: 8, label: 'Août' },
        { value: 9, label: 'Septembre' },
        { value: 10, label: 'Octobre' },
        { value: 11, label: 'Novembre' },
        { value: 12, label: 'Décembre' },
    ];

    const YEARS = [];
    const currentYear = new Date().getFullYear();
    for (let i = currentYear; i >= currentYear - 3; i--) {
        YEARS.push(i);
    }

    const readBlobAsBase64 = (blob) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    };

    const handleGenerateInvoice = async () => {
        if (!customerId) {
            Alert.alert('Erreur', 'ID client manquant');
            return;
        }

        setLoading(true);
        try {
            // Générer le PDF
            const pdfBlob = await generateInvoice(customerId, selectedMonth, selectedYear);
            
            // Vérifier que le blob n'est pas vide
            if (!pdfBlob || pdfBlob.size === 0) {
                throw new Error('Le PDF généré est vide');
            }

            // Créer un nom de fichier
            const fileName = `facture_${customerId}_${selectedYear}-${selectedMonth.toString().padStart(2, '0')}.pdf`;
            const fileUri = FileSystem.cacheDirectory + fileName;

            // Lire le blob comme base64
            const base64Data = await readBlobAsBase64(pdfBlob);
            
            // Extraire la partie base64 pure
            const base64String = base64Data.includes('base64,') 
                ? base64Data.split('base64,')[1] 
                : base64Data;

            // Écrire le fichier
            await FileSystem.writeAsStringAsync(fileUri, base64String, {
                encoding: FileSystem.EncodingType.Base64,
            });
            
            // Vérifier si le partage est disponible
            const isAvailable = await Sharing.isAvailableAsync();
            if (!isAvailable) {
                Alert.alert('Info', 'Le partage n\'est pas disponible sur cet appareil');
                return;
            }
            
            // Partager le fichier
            await Sharing.shareAsync(fileUri, {
                mimeType: 'application/pdf',
                dialogTitle: 'Télécharger la facture',
                UTI: 'com.adobe.pdf',
            });
            // Ne pas conserver les factures (données clients) sur l'appareil.
            FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => undefined);
            
        } catch (error) {
            console.error('Erreur génération facture:', error);
            Alert.alert('Erreur', error.message || 'Impossible de générer la facture');
        } finally {
            setLoading(false);
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont);

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={s.overlay}>
                <View style={[s.modalContainer, { backgroundColor: colors.card }]}>
                    <View style={s.header}>
                        <Text style={[s.title, { color: colors.text }]}>Générer une facture</Text>
                        <TouchableOpacity onPress={onClose} style={s.closeBtn}>
                            <Ionicons name="close" size={scaleSize(24)} color={colors.text} />
                        </TouchableOpacity>
                    </View>

                    <View style={s.body}>
                        <Text style={[s.subtitle, { color: colors.textMuted }]}>
                            Client : {customerName || 'Sélectionné'}
                        </Text>

                        <View style={s.formGroup}>
                            <Text style={[s.label, { color: colors.text }]}>Mois</Text>
                            <View style={s.pickerContainer}>
                                {MONTHS.map(month => (
                                    <TouchableOpacity
                                        key={month.value}
                                        style={[
                                            s.pickerItem,
                                            selectedMonth === month.value && { backgroundColor: colors.primary }
                                        ]}
                                        onPress={() => setSelectedMonth(month.value)}
                                    >
                                        <Text style={[
                                            s.pickerItemText,
                                            { color: selectedMonth === month.value ? '#fff' : colors.text }
                                        ]}>
                                            {month.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        <View style={s.formGroup}>
                            <Text style={[s.label, { color: colors.text }]}>Année</Text>
                            <View style={s.pickerContainer}>
                                {YEARS.map(year => (
                                    <TouchableOpacity
                                        key={year}
                                        style={[
                                            s.pickerItem,
                                            selectedYear === year && { backgroundColor: colors.primary }
                                        ]}
                                        onPress={() => setSelectedYear(year)}
                                    >
                                        <Text style={[
                                            s.pickerItemText,
                                            { color: selectedYear === year ? '#fff' : colors.text }
                                        ]}>
                                            {year}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                        
                        {/* Message d'information sur les données nécessaires */}
                        <View style={[s.infoBox, { backgroundColor: colors.primarySoft }]}>
                            <Ionicons name="information-circle-outline" size={scaleSize(16)} color={colors.primary} />
                            <Text style={[s.infoText, { color: colors.primary }]}>
                                La facture sera générée à partir des transactions du client
                            </Text>
                        </View>
                    </View>

                    <View style={s.footer}>
                        <TouchableOpacity
                            style={[s.btn, s.btnCancel]}
                            onPress={onClose}
                            disabled={loading}
                        >
                            <Text style={s.btnCancelText}>Annuler</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[s.btn, s.btnPrimary, { backgroundColor: colors.primary }]}
                            onPress={handleGenerateInvoice}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" size="small" />
                            ) : (
                                <>
                                    <Ionicons name="download-outline" size={scaleSize(18)} color="#fff" />
                                    <Text style={s.btnPrimaryText}>Générer PDF</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const makeStyles = (colors, scaleSize, scaleFont) => StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.48)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: scaleSize(16),
    },
    modalContainer: {
        width: '100%',
        maxWidth: 400,
        borderRadius: scaleSize(16),
        padding: scaleSize(20),
        maxHeight: '80%',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: scaleSize(16),
    },
    title: {
        fontSize: scaleFont(18),
        fontWeight: '700',
    },
    closeBtn: {
        padding: scaleSize(4),
    },
    body: {
        marginBottom: scaleSize(20),
    },
    subtitle: {
        fontSize: scaleFont(14),
        marginBottom: scaleSize(16),
    },
    formGroup: {
        marginBottom: scaleSize(16),
    },
    label: {
        fontSize: scaleFont(14),
        fontWeight: '600',
        marginBottom: scaleSize(8),
    },
    pickerContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: scaleSize(8),
    },
    pickerItem: {
        paddingHorizontal: scaleSize(12),
        paddingVertical: scaleSize(6),
        borderRadius: scaleSize(8),
        borderWidth: 1,
        borderColor: colors.border,
    },
    pickerItemText: {
        fontSize: scaleFont(12),
        fontWeight: '500',
    },
    infoBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(8),
        padding: scaleSize(10),
        borderRadius: scaleSize(8),
        marginTop: scaleSize(8),
    },
    infoText: {
        fontSize: scaleFont(12),
        flex: 1,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: scaleSize(10),
    },
    btn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: scaleSize(16),
        paddingVertical: scaleSize(10),
        borderRadius: scaleSize(8),
        gap: scaleSize(8),
    },
    btnCancel: {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: colors.border,
    },
    btnCancelText: {
        color: colors.textMuted,
        fontSize: scaleFont(14),
        fontWeight: '600',
    },
    btnPrimary: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
    },
    btnPrimaryText: {
        color: '#fff',
        fontSize: scaleFont(14),
        fontWeight: '600',
    },
});

export default InvoiceModal;
