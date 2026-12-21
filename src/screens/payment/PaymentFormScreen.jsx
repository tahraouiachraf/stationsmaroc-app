import { logError } from '../../services/logger';
import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DatePickerField from '../../components/DatePickerField';
import { useNavigation, useRoute } from '@react-navigation/native';
import { getPaymentById, createPayment, updatePayment, getPendingPurchases } from '../../services/paymentService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import FormSkeleton from '../../components/FormSkeleton';
import Header from '../../components/Header';
import FormSection from '../../components/FormSection';
import FormLabel from '../../components/FormLabel';
import ReadOnlyField from '../../components/ReadOnlyField';

const PAYMENT_MODES = [
    { label: 'Espèce', value: 'espece', icon: 'cash-outline' },
    { label: 'Chèque', value: 'cheque', icon: 'document-text-outline' },
    { label: 'Virement', value: 'virement', icon: 'swap-horizontal-outline' },
];

// Fonction utilitaire pour formater les nombres
const formatNumber = (value) => {
    if (value === undefined || value === null) return '0.00';
    const num = parseFloat(value);
    if (isNaN(num)) return '0.00';
    return num.toFixed(2);
};

// 🔥 Fonction pour formater la date en JJ/MM/AAAA
const formatDateDisplay = (dateStr) => {
    if (!dateStr) return 'Non définie';
    try {
        // Si la date est au format YYYY-MM-DD
        if (dateStr.includes('-') && dateStr.length === 10) {
            const parts = dateStr.split('-');
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        // Si la date a un format ISO complet (avec T)
        if (dateStr.includes('T')) {
            const date = new Date(dateStr);
            if (!isNaN(date.getTime())) {
                const day = date.getDate().toString().padStart(2, '0');
                const month = (date.getMonth() + 1).toString().padStart(2, '0');
                const year = date.getFullYear();
                return `${day}/${month}/${year}`;
            }
        }
        return dateStr;
    } catch (e) {
        return dateStr || 'Non définie';
    }
};

const PaymentFormScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { paymentId, mode = 'create' } = route.params || {};
    const isView = mode === 'view';
    const isEdit = mode === 'edit';
    const { colors, isTablet } = useAppTheme();

    const [form, setForm] = useState({
        purchase_id: null,
        amount: '',
        payment_mode: 'espece',
        payment_date: new Date().toISOString().split('T')[0],
    });
    const [purchases, setPurchases] = useState([]);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [showPurchasePicker, setShowPurchasePicker] = useState(false);
    const [editPaymentData, setEditPaymentData] = useState(null);

    useEffect(() => {
        const init = async () => {
            try {
                const [pendingPurchases, paymentData] = await Promise.all([
                    getPendingPurchases(navigation),
                    paymentId ? getPaymentById(paymentId, navigation) : Promise.resolve(null),
                ]);

                setPurchases(pendingPurchases || []);

                if (paymentData) {
                    setEditPaymentData(paymentData);
                    // 🔥 Extraire uniquement la date YYYY-MM-DD
                    let paymentDate = paymentData.date || paymentData.payment_date || new Date().toISOString().split('T')[0];
                    // Si la date contient 'T', on extrait la partie date
                    if (paymentDate && paymentDate.includes('T')) {
                        paymentDate = paymentDate.split('T')[0];
                    }
                    setForm({
                        purchase_id: paymentData.purchase_id,
                        amount: paymentData.amount ? paymentData.amount.toString() : '',
                        payment_mode: paymentData.payment_mode || 'espece',
                        payment_date: paymentDate,
                    });
                }
            } catch (e) {
                logError('Payment form load failed', e);
                Alert.alert('Erreur', e.message || 'Erreur lors du chargement des données');
            } finally {
                setLoading(false);
            }
        };
        init();
    }, [paymentId]);

    const setField = (key, val) => {
        setForm(p => ({ ...p, [key]: val }));
        if (errors[key]) setErrors(p => ({ ...p, [key]: null }));
    };

    const selectedPurchase = purchases.find(p => p.id === form.purchase_id) || editPaymentData?.purchase;

    // Calcul du reste à payer avec gestion des valeurs undefined
    const totalPaid = selectedPurchase?.payments?.reduce((sum, p) => {
        if (isEdit && paymentId && p.id === paymentId) return sum;
        const amount = parseFloat(p.amount) || 0;
        return sum + amount;
    }, 0) || 0;

    const totalPrice = parseFloat(selectedPurchase?.total_price) || 0;
    const remainingAmount = totalPrice - totalPaid;

    const validate = () => {
        const e = {};
        if (!form.purchase_id) e.purchase_id = 'Achat requis';
        if (!form.amount || parseFloat(form.amount) <= 0) e.amount = 'Montant invalide';
        if (!form.payment_date) e.payment_date = 'Date requise';

        // Validation : le montant ne doit pas dépasser le reste à payer
        if (form.amount && selectedPurchase) {
            const amountValue = parseFloat(form.amount);
            if (amountValue > remainingAmount) {
                e.amount = `Le montant (${formatNumber(amountValue)} MAD) ne peut pas dépasser le reste à payer (${formatNumber(remainingAmount)} MAD)`;
            }
        }

        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        setSubmitting(true);
        try {
            const payload = {
                purchase_id: form.purchase_id,
                amount: parseFloat(form.amount),
                payment_mode: form.payment_mode,
                payment_date: form.payment_date,
            };

            // Vérification supplémentaire avant envoi
            if (payload.amount > remainingAmount) {
                Alert.alert(
                    'Erreur',
                    `Le montant (${formatNumber(payload.amount)} MAD) ne peut pas dépasser le reste à payer (${formatNumber(remainingAmount)} MAD)`
                );
                setSubmitting(false);
                return;
            }

            if (isEdit) {
                await updatePayment(paymentId, payload, navigation);
            } else {
                await createPayment(payload, navigation);
            }
            navigation.goBack();
        } catch (e) {
            Alert.alert('Erreur', e.message);
        } finally {
            setSubmitting(false);
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet);

    if (loading) return (
        <SafeAreaView style={s.container}>
            <Header title="" showBackButton />
            <FormSkeleton />
        </SafeAreaView>
    );

    const title = isView ? "Détail paiement" : isEdit ? "Modifier paiement" : "Nouveau paiement";
    const supplierName = selectedPurchase?.supplier?.name || editPaymentData?.supplier?.name || '';

    return (
        <SafeAreaView style={s.container}>
            <Header title={title} showBackButton />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ padding: scaleSize(16), paddingBottom: scaleSize(60) }}
                >
                    <FormSection title="INFORMATIONS" icon="information-outline">

                        <FormLabel label="Achat *" error={errors.purchase_id} />
                        {isView ? (
                            <ReadOnlyField icon="cart-outline" value={supplierName || 'Non défini'} />
                        ) : (
                            <>
                                <TouchableOpacity
                                    style={[s.pickerBtn, errors.purchase_id && { borderColor: colors.danger }]}
                                    onPress={() => setShowPurchasePicker(!showPurchasePicker)}
                                >
                                    <Ionicons name="cart-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                    <Text style={[s.pickerBtnText, { color: selectedPurchase ? colors.text : colors.textMuted }]}>
                                        {selectedPurchase
                                            ? `${supplierName} - ${formatNumber(selectedPurchase.total_price)} MAD`
                                            : 'Sélectionner un achat'}
                                    </Text>
                                    <Ionicons name={showPurchasePicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                </TouchableOpacity>
                                {showPurchasePicker && (
                                    <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        {purchases.map(p => {
                                            const paid = p.payments?.reduce((sum, pmt) => {
                                                const amount = parseFloat(pmt.amount) || 0;
                                                return sum + amount;
                                            }, 0) || 0;
                                            const total = parseFloat(p.total_price) || 0;
                                            const reste = total - paid;
                                            return (
                                                <TouchableOpacity
                                                    key={p.id}
                                                    style={[s.dropdownItem, form.purchase_id === p.id && { backgroundColor: colors.primary + '12' }]}
                                                    onPress={() => { setField('purchase_id', p.id); setShowPurchasePicker(false); }}
                                                >
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={[s.dropdownText, { color: form.purchase_id === p.id ? colors.primary : colors.text }]}>
                                                            {p.supplier?.name || 'Inconnu'}
                                                        </Text>
                                                        <Text style={[s.dropdownSub, { color: colors.textMuted }]}>
                                                            Total: {formatNumber(total)} MAD | Reste: {formatNumber(reste)} MAD
                                                        </Text>
                                                    </View>
                                                    {form.purchase_id === p.id && (
                                                        <Ionicons name="checkmark" size={scaleSize(16)} color={colors.primary} />
                                                    )}
                                                </TouchableOpacity>
                                            );
                                        })}
                                        {purchases.length === 0 && (
                                            <View style={[s.dropdownItem, { justifyContent: 'center' }]}>
                                                <Text style={[s.dropdownText, { color: colors.textMuted }]}>
                                                    Aucun achat en attente de paiement
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                )}
                            </>
                        )}

                        {selectedPurchase && (
                            <View style={s.infoBox}>
                                <Text style={s.infoBoxTitle}>Détails achat</Text>
                                <View style={s.infoBoxRow}>
                                    <Text style={s.infoBoxLabel}>Total TTC</Text>
                                    <Text style={s.infoBoxValue}>{formatNumber(totalPrice)} MAD</Text>
                                </View>
                                <View style={s.infoBoxRow}>
                                    <Text style={s.infoBoxLabel}>Déjà payé</Text>
                                    <Text style={s.infoBoxValue}>{formatNumber(totalPaid)} MAD</Text>
                                </View>
                                <View style={[s.infoBoxRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: scaleSize(6) }]}>
                                    <Text style={[s.infoBoxLabel, { fontWeight: '700' }]}>Reste à payer</Text>
                                    <Text style={[s.infoBoxValue, { color: colors.danger, fontWeight: '700' }]}>
                                        {formatNumber(remainingAmount)} MAD
                                    </Text>
                                </View>
                            </View>
                        )}

                        <FormLabel label="Montant *" error={errors.amount} />
                        {isView ? (
                            <ReadOnlyField icon="wallet-outline" value={`${form.amount} MAD`} />
                        ) : (
                            <View style={[s.inputRow, errors.amount && { borderColor: colors.danger }]}>
                                <Ionicons name="wallet-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                <TextInput
                                    style={[s.input, { color: colors.text }]}
                                    value={form.amount}
                                    onChangeText={v => setField('amount', v)}
                                    placeholder={selectedPurchase ? `Reste: ${formatNumber(remainingAmount)} MAD` : "0.00"}
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType="decimal-pad"
                                />
                                <Text style={[s.currencyLabel, { color: colors.textMuted }]}>MAD</Text>
                            </View>
                        )}
                        {errors.amount ? <Text style={s.errorText}>{errors.amount}</Text> : null}

                        <FormLabel label="Date de paiement *" error={errors.payment_date} />
                        {isView ? (
                            // 🔥 En mode view, afficher la date formatée en JJ/MM/AAAA
                            <ReadOnlyField icon="calendar-outline" value={formatDateDisplay(form.payment_date)} />
                        ) : (
                            <DatePickerField value={form.payment_date} onChange={v => setField('payment_date', v)} readOnly={isView} />
                        )}
                    </FormSection>

                    <FormSection title="PAIEMENT" icon="card-outline">
                        <FormLabel label="Mode de paiement" />
                        {isView ? (
                            <ReadOnlyField icon="card-outline" value={PAYMENT_MODES.find(pm => pm.value === form.payment_mode)?.label || form.payment_mode} />
                        ) : (
                            <View style={s.chipRow}>
                                {PAYMENT_MODES.map(pm => {
                                    const isActive = form.payment_mode === pm.value;
                                    return (
                                        <TouchableOpacity
                                            key={pm.value}
                                            style={[
                                                s.chip,
                                                { borderColor: colors.primary },
                                                isActive && { backgroundColor: colors.primary },
                                            ]}
                                            onPress={() => setField('payment_mode', pm.value)}
                                        >
                                            <Ionicons name={pm.icon} size={scaleSize(14)} color={isActive ? '#fff' : colors.primary} style={{ marginRight: scaleSize(4) }} />
                                            <Text style={[s.chipText, { color: isActive ? '#fff' : colors.primary }]}>
                                                {pm.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        )}
                    </FormSection>

                    {!isView && (
                        <TouchableOpacity
                            style={[s.submitBtn, { backgroundColor: colors.primary }, submitting && { opacity: 0.75 }]}
                            onPress={handleSubmit}
                            disabled={submitting}
                        >
                            {submitting ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleSize(8) }}>
                                    <Ionicons name={isEdit ? 'save-outline' : 'checkmark-circle-outline'} size={scaleSize(20)} color="#fff" />
                                    <Text style={s.submitText}>{isEdit ? 'Enregistrer les modifications' : 'Créer le paiement'}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    pickerBtn: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(13),
        marginBottom: scaleSize(14),
    },
    pickerBtnText: { flex: 1, fontSize: scaleFont(14) },
    dropdown: {
        borderRadius: scaleSize(12), borderWidth: 1,
        marginBottom: scaleSize(14), overflow: 'hidden', maxHeight: scaleSize(200),
    },
    dropdownItem: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: scaleSize(16), paddingVertical: scaleSize(12),
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    dropdownText: { fontSize: scaleFont(14) },
    dropdownSub: { fontSize: scaleFont(12), marginTop: scaleSize(2) },
    inputRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(12),
        marginBottom: scaleSize(14),
    },
    input: { flex: 1, fontSize: scaleFont(14) },
    errorText: { fontSize: scaleFont(12), color: colors.danger, marginTop: scaleSize(4), marginBottom: scaleSize(8) },
    currencyLabel: { fontSize: scaleFont(13), fontWeight: '600', marginLeft: scaleSize(8) },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(8), marginBottom: scaleSize(14) },
    chip: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: scaleSize(10), borderWidth: 1.5,
        paddingVertical: scaleSize(10), paddingHorizontal: scaleSize(16),
    },
    chipText: { fontSize: scaleFont(12), fontWeight: '700' },
    infoBox: {
        backgroundColor: colors.primary + '0D', borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.primary + '30',
        padding: scaleSize(14), marginBottom: scaleSize(14),
    },
    infoBoxTitle: { fontSize: scaleFont(13), fontWeight: '700', color: colors.primary, marginBottom: scaleSize(8) },
    infoBoxRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: scaleSize(4) },
    infoBoxLabel: { fontSize: scaleFont(13), color: colors.textMuted },
    infoBoxValue: { fontSize: scaleFont(13), fontWeight: '600', color: colors.text },
    submitBtn: {
        borderRadius: scaleSize(14), paddingVertical: scaleSize(16),
        alignItems: 'center', marginTop: scaleSize(6),
        shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
    },
    submitText: { color: '#fff', fontSize: scaleFont(16), fontWeight: '700' },
});

export default PaymentFormScreen;