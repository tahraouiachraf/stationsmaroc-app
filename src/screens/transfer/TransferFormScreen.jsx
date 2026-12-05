import AuthenticatedImage from '../../components/AuthenticatedImage';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, TextInput, Alert } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImagePicker } from '../../services/imagePicker';
import { getTransferById, createTransfer, updateTransfer } from '../../services/transferService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import FormScreenLayout from '../../components/layout/FormScreenLayout';
import ImagePickerModal from '../../components/ImagePickerModal';
import { PAYMENT_MODES, BASE_URL } from '../../constants';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import FormLabel from '../../components/FormLabel';
import ReadOnlyField from '../../components/ReadOnlyField';
import DatePickerField from '../../components/DatePickerField';

const TransferFormScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { transferId, mode = 'create' } = route.params || {};
    const isView = mode === 'view';
    const isEdit = mode === 'edit';
    const { colors, isTablet } = useAppTheme();

    const [form, setForm] = useState({
        amount: '',
        date: new Date().toISOString().split('T')[0],
        note: '',
        payment_mode: 'espece',
    });
    const [attachment, setAttachment] = useState(null);
    const [existingAttachment, setExistingAttachment] = useState(null);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [showPicker, setShowPicker] = useState(false);

    useEffect(() => {
        const init = async () => {
            try {
                if (transferId) {
                    const result = await getTransferById(transferId);
                    if (result.success) {
                        const p = result.data;
                        setForm({
                            amount: (p.amount || '').toString(),
                            date: p.date || new Date().toISOString().split('T')[0],
                            note: p.note || p.notes || '',
                            payment_mode: p.payment_mode || 'espece',
                        });
                        if (p.piece_jointe) {
                            setExistingAttachment(
                                p.piece_jointe.startsWith('http')
                                    ? p.piece_jointe
                                    : `${BASE_URL}${p.piece_jointe.startsWith('/') ? '' : '/'}${p.piece_jointe}`
                            );
                        }
                    } else {
                        Alert.alert('Erreur', result.message || 'Transfert introuvable');
                    }
                }
            } catch (e) {
                Alert.alert('Erreur', e.message);
            } finally {
                setLoading(false);
            }
        };
        init();
    }, [transferId]);

    const setField = (key, val) => {
        setForm(p => ({ ...p, [key]: val }));
        if (errors[key]) setErrors(p => ({ ...p, [key]: null }));
    };

    const handleImageSelect = async (source) => {
        setShowPicker(false);
        try {
            const result = await launchImagePicker(source, { quality: 0.8 });
            if (!result) return;
            if (!result.canceled && result.assets?.[0]) {
                setAttachment(result.assets[0]);
                setExistingAttachment(null);
            }
        } catch (e) {
            Alert.alert('Erreur', "Impossible d'accéder à la source d'image");
        }
    };

    const removeAttachment = () => {
        setAttachment(null);
        setExistingAttachment(null);
    };

    const validate = () => {
        const e = {};
        if (!form.amount || parseFloat(form.amount) <= 0) e.amount = 'Montant requis';
        if (!form.date) e.date = 'Date requise';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        setSubmitting(true);
        try {
            const payload = {
                amount: form.amount,
                date: form.date,
                note: form.note,
                payment_mode: form.payment_mode,
            };

            if (attachment) {
                payload.piece_jointe = {
                    uri: attachment.uri,
                    name: attachment.fileName || attachment.uri.split('/').pop(),
                    type: attachment.mimeType || 'image/jpeg',
                };
            } else if (isEdit && !existingAttachment) {
                payload.piece_jointe = null;
            }

            let result;
            if (isEdit) {
                result = await updateTransfer(transferId, payload);
            } else {
                result = await createTransfer(payload);
            }

            if (result.success) {
                navigation.goBack();
            } else {
                Alert.alert('Erreur', result.message || 'Une erreur est survenue');
            }
        } catch (e) {
            Alert.alert('Erreur', e.message);
        } finally {
            setSubmitting(false);
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet);
    const title = isView ? 'Détail transfert' : isEdit ? 'Modifier transfert' : 'Nouveau transfert';
    const formFooter = !isView ? (
        <FormFooter>
            <TouchableOpacity
                style={[s.submitBtn, { backgroundColor: colors.primary }, submitting && { opacity: 0.75 }]}
                onPress={handleSubmit}
                disabled={submitting}
                accessibilityRole="button"
            >
                {submitting ? <ActivityIndicator color="#fff" size="small" /> : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleSize(8) }}>
                        <Ionicons name={isEdit ? 'save-outline' : 'checkmark-circle-outline'} size={scaleSize(19)} color="#fff" />
                        <Text style={s.submitText}>{isEdit ? 'Enregistrer les modifications' : 'Créer le transfert'}</Text>
                    </View>
                )}
            </TouchableOpacity>
        </FormFooter>
    ) : null;

    return (
        <FormScreenLayout
            title={title}
            loading={loading}
            contentContainerStyle={{ paddingBottom: scaleSize(24) }}
            footer={formFooter}
            overlays={<ImagePickerModal visible={showPicker} onClose={() => setShowPicker(false)} onSelect={handleImageSelect} />}
        >

                    {/* ── Informations ── */}
                    <FormSection title="Informations générales">

                        <FormLabel label="Montant *" error={errors.amount} />
                        {isView ? (
                            <ReadOnlyField icon="cash-outline" value={`${form.amount} MAD`} />
                        ) : (
                            <View style={[s.inputRow]}>
                                <Text style={[s.currencyPrefix, { color: colors.primary }]}>MAD</Text>
                                <TextInput
                                    style={[s.input, { color: colors.text }]}
                                    value={form.amount}
                                    onChangeText={v => setField('amount', v)}
                                    placeholder="0.00"
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType="decimal-pad"
                                />
                            </View>
                        )}

                        <FormLabel label="Date *" error={errors.date} />
                        <DatePickerField value={form.date} onChange={v => setField('date', v)} readOnly={isView} />

                        <FormLabel label="Notes" />
                        {isView ? (
                            <ReadOnlyField icon="document-text-outline" value={form.note || 'Aucune note'} multiline />
                        ) : (
                            <View style={[s.inputRow, { alignItems: 'flex-start', paddingVertical: scaleSize(10) }]}>
                                <TextInput
                                    style={[s.input, { color: colors.text, height: scaleSize(80), textAlignVertical: 'top' }]}
                                    value={form.note}
                                    onChangeText={v => setField('note', v)}
                                    placeholder="Notes optionnelles..."
                                    placeholderTextColor={colors.textMuted}
                                    multiline
                                />
                            </View>
                        )}

                        {/* Mode de paiement */}
                        <FormLabel label="Mode de paiement" />
                        {isView ? (
                            <ReadOnlyField icon="card-outline" value={PAYMENT_MODES.find(pm => pm.value === form.payment_mode)?.label || form.payment_mode} />
                        ) : (
                            <View style={s.statusRow}>
                                {PAYMENT_MODES.map(pm => (
                                    <TouchableOpacity
                                        key={pm.value}
                                        style={[
                                            s.statusChip,
                                            {
                                                borderColor: form.payment_mode === pm.value ? colors.primary : colors.border,
                                                backgroundColor: form.payment_mode === pm.value ? colors.primarySoft : colors.surface2,
                                            },
                                        ]}
                                        onPress={() => setField('payment_mode', pm.value)}
                                        activeOpacity={0.8}
                                    >
                                        <Ionicons
                                            name={pm.value === 'espece' ? 'cash-outline' : pm.value === 'cheque' ? 'document-text-outline' : 'card-outline'}
                                            size={scaleSize(18)}
                                            color={form.payment_mode === pm.value ? colors.primary : colors.textSecondary}
                                        />
                                        <Text style={[
                                            s.statusChipText,
                                            { color: form.payment_mode === pm.value ? colors.primary : colors.text }
                                        ]}>
                                            {pm.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </FormSection>

                    {/* ── Pièce jointe ── */}
                    <FormSection title="Pièces jointes">
                        {existingAttachment ? (
                            <View style={s.attachPreview}>
                                <AuthenticatedImage source={{ uri: existingAttachment }} style={s.attachImage} />
                                {!isView && (
                                    <TouchableOpacity style={s.removeAttachBtn} onPress={removeAttachment}>
                                        <Ionicons name="close-circle" size={scaleSize(22)} color={colors.danger} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : attachment ? (
                            <View style={s.attachPreview}>
                                <AuthenticatedImage source={{ uri: attachment.uri }} style={s.attachImage} />
                                {!isView && (
                                    <TouchableOpacity style={s.removeAttachBtn} onPress={removeAttachment}>
                                        <Ionicons name="close-circle" size={scaleSize(22)} color={colors.danger} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            !isView && (
                                <TouchableOpacity style={s.attachBtn} onPress={() => setShowPicker(true)} activeOpacity={0.78}>
                                    <View style={[s.attachIcon, { backgroundColor: colors.primarySoft }]}>
                                        <Ionicons name="attach-outline" size={scaleSize(20)} color={colors.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[s.attachBtnText, { color: colors.text }]}>Ajouter une pièce jointe</Text>
                                        <Text style={s.attachSub}>Photo ou document justificatif</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={scaleSize(17)} color={colors.textMuted} />
                                </TouchableOpacity>
                            )
                        )}
                        {isView && !existingAttachment && !attachment && (
                            <ReadOnlyField icon="attach-outline" value="Aucune pièce jointe" />
                        )}
                    </FormSection>

        </FormScreenLayout>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    inputRow: {
        minHeight: scaleSize(48), flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(8),
        marginBottom: scaleSize(12),
    },
    input: { flex: 1, minHeight: scaleSize(48), fontSize: scaleFont(14) },
    currencyPrefix: { fontSize: scaleFont(14), fontWeight: '700', marginRight: scaleSize(8) },
    statusRow: { flexDirection: 'row', gap: scaleSize(8), marginBottom: scaleSize(12) },
    statusChip: {
        flex: 1, minHeight: scaleSize(58), borderRadius: scaleSize(10), borderWidth: 1,
        paddingHorizontal: scaleSize(4), paddingVertical: scaleSize(7), alignItems: 'center', justifyContent: 'center', gap: scaleSize(4),
    },
    statusChipText: { fontSize: scaleFont(11), fontWeight: '500', textAlign: 'center' },
    attachBtn: {
        minHeight: scaleSize(64), flexDirection: 'row', alignItems: 'center',
        borderRadius: scaleSize(12), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
        backgroundColor: colors.surface2, paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(8), gap: scaleSize(10),
    },
    attachIcon: { width: scaleSize(40), height: scaleSize(40), borderRadius: scaleSize(10), alignItems: 'center', justifyContent: 'center' },
    attachBtnText: { fontSize: scaleFont(14), fontWeight: '500' },
    attachSub: { fontSize: scaleFont(11), color: colors.textMuted, marginTop: scaleSize(2) },
    attachPreview: {
        borderRadius: scaleSize(12), overflow: 'hidden',
        position: 'relative',
    },
    attachImage: {
        width: '100%', height: scaleSize(180),
        borderRadius: scaleSize(12),
    },
    removeAttachBtn: {
        position: 'absolute', top: scaleSize(8), right: scaleSize(8),
        backgroundColor: colors.card, borderRadius: scaleSize(14),
    },
    submitBtn: { minHeight: scaleSize(50), borderRadius: scaleSize(12), alignItems: 'center', justifyContent: 'center' },
    submitText: { color: '#fff', fontSize: scaleFont(15), fontWeight: '600' },
});

export default TransferFormScreen;
