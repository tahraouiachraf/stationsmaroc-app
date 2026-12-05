import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert, Switch, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImagePicker } from '../../services/imagePicker';
import Header from '../../components/Header';
import AuthenticatedImage from '../../components/AuthenticatedImage';
import FormSection from '../../components/FormSection';
import FormLabel from '../../components/FormLabel';
import ReadOnlyField from '../../components/ReadOnlyField';
import ImagePickerModal from '../../components/ImagePickerModal';
import { createProduct, updateProduct, getProductById } from '../../services/productService';
import { getSubCategories } from '../../services/subCategoryService';
import { getBornes } from '../../services/borneService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import FormSkeleton from '../../components/FormSkeleton';
import { BASE_URL } from '../../constants';
import { getPartners } from '../../services/partnerService';

// Fonction utilitaire pour convertir les valeurs en booléen
const toBoolean = (value) => {
    if (value === null || value === undefined) return true;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value === 1;
    if (typeof value === 'string') {
        return value === '1' || value === 'true' || value === 'on';
    }
    return Boolean(value);
};

// Fonction pour nettoyer le nom du fichier
const sanitizeFileName = (fileName) => {
    if (!fileName) return `image_${Date.now()}.jpg`;
    // Remplacer les caractères spéciaux et les espaces
    return fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
};

const ProductFormScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { colors, isTablet } = useAppTheme();
    const { hasPermission } = useAuth();

    const { mode = 'create' } = route.params || {};
    const existing = route.params?.product || null;
    const isView = mode === 'view';
    const isEdit = mode === 'edit';
    const canViewAll = hasPermission('all');

    // Initialisation du formulaire
    const [form, setForm] = useState({
        sub_category_id: existing?.sub_category_id?.toString() || '',
        name: existing?.name || '',
        description: existing?.description || '',
        purchase_price: existing?.purchase_price?.toString() || '',
        sale_price: existing?.sale_price?.toString() || '',
        image: existing?.image
            ? { uri: `${BASE_URL}${existing.image.startsWith('/') ? '' : '/'}${existing.image}`, name: existing.image.split('/').pop(), type: 'image/jpeg', isFromServer: true }
            : undefined,
        active: toBoolean(existing?.active),
        borne_active: toBoolean(existing?.borne_active),
        bornes: existing?.bornes ? (Array.isArray(existing.bornes) ? existing.bornes.map(b => b.id) : []) : [],
        partner_id: existing?.partner_id || '',
    });

    const [subCategories, setSubCategories] = useState([]);
    const [allBornes, setAllBornes] = useState([]);
    const [partners, setPartners] = useState([]);
    const [loading, setLoading] = useState(!!existing?.id && !existing?.name);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState({});
    const [modalVisible, setModalVisible] = useState(false);
    const [showSubCatPicker, setShowSubCatPicker] = useState(false);
    const [showBornePicker, setShowBornePicker] = useState(false);
    const [borneSearch, setBorneSearch] = useState('');
    const [showPartnerPicker, setShowPartnerPicker] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const [sc, br] = await Promise.all([
                    getSubCategories().catch(() => []),
                    getBornes().catch(() => []),
                ]);
                const subs = Array.isArray(sc) ? sc : (sc?.subCategories || []);
                setSubCategories(subs);
                setAllBornes(Array.isArray(br) ? br : []);
            } catch (_) { }
        })();
    }, []);

    useEffect(() => {
        if (!canViewAll) return;
        (async () => {
            try {
                const p = await getPartners();
                setPartners(Array.isArray(p) ? p : []);
            } catch (_) { }
        })();
    }, [canViewAll]);

    const filteredSubCategories = canViewAll && form.partner_id
        ? subCategories.filter(sc => sc.partner_id === form.partner_id)
        : subCategories;

    const filteredBornes = (canViewAll && form.partner_id
        ? allBornes.filter(b => String(b.partner_id) === String(form.partner_id))
        : allBornes)
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true }));

    useEffect(() => {
        if (!existing?.id || (existing?.name && existing?.sub_category_id)) return;
        (async () => {
            setLoading(true);
            try {
                const data = await getProductById(existing.id, navigation);
                const p = data?.product || data;
                setSubCategories(prev => data?.subCategories || prev);
                setAllBornes(prev => data?.bornes || prev);
                setForm(f => ({
                    ...f,
                    sub_category_id: p.sub_category_id?.toString() || '',
                    name: p.name || '',
                    description: p.description || '',
                    purchase_price: p.purchase_price?.toString() || '',
                    sale_price: p.sale_price?.toString() || '',
                    image: p.image
                        ? { uri: `${BASE_URL}${p.image.startsWith('/') ? '' : '/'}${p.image}`, name: p.image.split('/').pop(), type: 'image/jpeg', isFromServer: true }
                        : undefined,
                    active: toBoolean(p.active),
                    borne_active: toBoolean(p.borne_active),
                    bornes: p.bornes ? (Array.isArray(p.bornes) ? p.bornes.map(b => b.id) : []) : [],
                }));
            } catch (e) {
                Alert.alert('Erreur', e.message);
            } finally {
                setLoading(false);
            }
        })();
    }, [existing?.id]);

    const setField = (field, value) => {
        setForm(p => ({ ...p, [field]: value }));
        if (errors[field]) setErrors(p => ({ ...p, [field]: null }));
    };

    const toggleBorne = (id) => {
        setForm(p => ({
            ...p,
            bornes: p.bornes.includes(id) ? p.bornes.filter(x => x !== id) : [...p.bornes, id],
        }));
    };

    const pickImage = async (source) => {
        setModalVisible(false);
        try {
            const result = await launchImagePicker(source, { allowsEditing: true, aspect: [4, 3], quality: 0.8 });
            if (!result) return;
            if (!result.canceled && result.assets?.[0]) {
                const asset = result.assets[0];
                // Nettoyer le nom du fichier pour éviter les caractères spéciaux
                const fileName = sanitizeFileName(asset.fileName);

                setField('image', {
                    uri: asset.uri,
                    name: fileName,
                    type: asset.mimeType || 'image/jpeg',
                });
            }
        } catch (e) {
            Alert.alert('Erreur', "Impossible d'accéder à la source d'image");
        }
    };

    const removeImage = () => {
        setField('image', form.image?.isFromServer ? null : undefined);
    };

    const validate = () => {
        const e = {};
        if (!form.name.trim()) e.name = 'Nom requis';
        if (!form.sub_category_id) e.sub_category_id = 'Sous-catégorie requise';
        if (!form.purchase_price || isNaN(form.purchase_price)) e.purchase_price = 'Prix d\'achat invalide';
        if (!form.sale_price || isNaN(form.sale_price)) e.sale_price = 'Prix de vente invalide';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        setSubmitting(true);
        try {
            const payload = {
                sub_category_id: form.sub_category_id,
                name: form.name.trim(),
                description: form.description,
                purchase_price: parseFloat(form.purchase_price),
                sale_price: parseFloat(form.sale_price),
                active: toBoolean(form.active),
                borne_active: toBoolean(form.borne_active),
                bornes: form.bornes || [],
                partner_id: form.partner_id || null,
            };

            // Gérer l'image
            if (form.image === null) {
                payload.remove_image = true;
            } else if (form.image && !form.image.isFromServer) {
                payload.image = {
                    uri: form.image.uri,
                    name: form.image.name || 'photo.jpg',
                    type: form.image.type || 'image/jpeg',
                };
            }

            if (isEdit) {
                await updateProduct(existing.id, payload, navigation);
            } else {
                await createProduct(payload, navigation);
            }
            navigation.goBack();
        } catch (e) {
            Alert.alert('Erreur', e.message || 'Une erreur est survenue');
        } finally {
            setSubmitting(false);
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet);

    const selectedSub = subCategories.find(c => c.id?.toString() === form.sub_category_id?.toString());
    const selectedBornes = allBornes.filter(b => form.bornes.some(id => String(id) === String(b.id)))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true }));
    const visibleBornes = filteredBornes.filter(b => String(b.name || '').toLocaleLowerCase().includes(borneSearch.trim().toLocaleLowerCase()));

    // Valeurs booléennes pour l'affichage
    const isActive = toBoolean(form.active);
    const isBorneActive = toBoolean(form.borne_active);

    if (loading) return (
        <SafeAreaView style={s.container}>
            <Header title="" showBackButton />
            <FormSkeleton />
        </SafeAreaView>
    );

    return (
        <SafeAreaView style={s.container}>
            <Header
                title={isView ? 'Détail produit' : isEdit ? 'Modifier produit' : 'Nouveau produit'}
                showBackButton
            />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ padding: scaleSize(16), paddingBottom: scaleSize(60) }}
                >
                    <FormSection title="INFORMATIONS" icon="cube-outline">

                        {canViewAll && !isView && (
                            <>
                                <FormLabel label="Partenaire" />
                                <TouchableOpacity
                                    style={[s.pickerBtn, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                    onPress={() => setShowPartnerPicker(!showPartnerPicker)}
                                >
                                    <Ionicons name="business-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                    <Text style={[s.pickerBtnText, { color: form.partner_id ? colors.text : colors.textMuted, flex: 1 }]}>
                                        {form.partner_id
                                            ? partners.find(p => p.id === form.partner_id)?.name || 'Partenaire inconnu'
                                            : '— Global —'}
                                    </Text>
                                    <Ionicons name={showPartnerPicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                </TouchableOpacity>
                                {showPartnerPicker && (
                                    <View style={[s.dropdown2, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <TouchableOpacity
                                            style={[s.dropdownItem2, !form.partner_id && { backgroundColor: colors.primary + '12' }]}
                                            onPress={() => { setField('partner_id', ''); setShowPartnerPicker(false); }}
                                        >
                                            <View style={s.radioRow}>
                                                <View style={[s.radio, !form.partner_id && s.radioSelected]}>
                                                    {!form.partner_id && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                </View>
                                                <Text style={[s.dropdownText, { color: !form.partner_id ? colors.primary : colors.text }]}>— Global —</Text>
                                            </View>
                                        </TouchableOpacity>
                                        {partners.map(p => (
                                            <TouchableOpacity
                                                key={p.id}
                                                style={[s.dropdownItem2, form.partner_id === p.id && { backgroundColor: colors.primary + '12' }]}
                                                onPress={() => { setField('partner_id', p.id); setShowPartnerPicker(false); }}
                                            >
                                                <View style={s.radioRow}>
                                                    <View style={[s.radio, form.partner_id === p.id && s.radioSelected]}>
                                                        {form.partner_id === p.id && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                    </View>
                                                    <Text style={[s.dropdownText, { color: form.partner_id === p.id ? colors.primary : colors.text }]}>{p.name}</Text>
                                                </View>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </>
                        )}

                        {/* Sous-catégorie */}
                        <FormLabel label="Sous-catégorie *" error={errors.sub_category_id} />
                        {isView ? (
                            <ReadOnlyField icon="layers-outline" value={selectedSub?.name || 'Non définie'} />
                        ) : (
                            <>
                                <TouchableOpacity
                                    style={[s.pickerBtn, errors.sub_category_id && { borderColor: colors.danger }]}
                                    onPress={() => setShowSubCatPicker(!showSubCatPicker)}
                                >
                                    <Ionicons name="layers-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                    <Text style={[s.pickerBtnText, { color: selectedSub ? colors.text : colors.textMuted }]}>
                                        {selectedSub ? selectedSub.name : 'Sélectionner une sous-catégorie'}
                                    </Text>
                                    <Ionicons name={showSubCatPicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                </TouchableOpacity>
                                {showSubCatPicker && (
                                    <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <ScrollView style={{ maxHeight: scaleSize(200) }} nestedScrollEnabled>
                                            {(filteredSubCategories.length > 0 ? filteredSubCategories : subCategories).map(sc => {
                                                const active = sc.id?.toString() === form.sub_category_id?.toString();
                                                return (
                                                    <TouchableOpacity
                                                        key={sc.id}
                                                        style={[s.dropdownItem, active && { backgroundColor: colors.primary + '12' }]}
                                                        onPress={() => { setField('sub_category_id', sc.id?.toString()); setShowSubCatPicker(false); }}
                                                    >
                                                        <Text style={[s.dropdownText, { color: active ? colors.primary : colors.text }]}>
                                                            {sc.name}
                                                            {canViewAll && sc.partner && (
                                                                <Text style={{ fontSize: scaleFont(10), opacity: 0.7 }}> ({sc.partner.name})</Text>
                                                            )}
                                                        </Text>
                                                        {active && <Ionicons name="checkmark" size={scaleSize(16)} color={colors.primary} />}
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </ScrollView>
                                    </View>
                                )}
                            </>
                        )}

                        {/* Nom */}
                        <FormLabel label="Nom *" error={errors.name} />
                        {isView ? (
                            <ReadOnlyField icon="text-outline" value={form.name} />
                        ) : (
                            <View style={[s.inputRow, errors.name && s.inputError]}>
                                <Ionicons name="text-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                <TextInput
                                    style={[s.input, { color: colors.text }]}
                                    value={form.name}
                                    onChangeText={v => setField('name', v)}
                                    placeholder="Nom du produit"
                                    placeholderTextColor={colors.textMuted}
                                />
                            </View>
                        )}

                        {/* Description */}
                        <FormLabel label="Description" />
                        {isView ? (
                            <ReadOnlyField icon="document-text-outline" value={form.description || 'Aucune description'} multiline />
                        ) : (
                            <View style={[s.inputRow, { alignItems: 'flex-start', paddingVertical: scaleSize(10) }]}>
                                <TextInput
                                    style={[s.input, { color: colors.text, height: scaleSize(80), textAlignVertical: 'top' }]}
                                    value={form.description}
                                    onChangeText={v => setField('description', v)}
                                    placeholder="Description du produit..."
                                    placeholderTextColor={colors.textMuted}
                                    multiline
                                />
                            </View>
                        )}

                        {/* Purchase Price */}
                        <FormLabel label="Prix d'achat *" error={errors.purchase_price} />
                        {isView ? (
                            <ReadOnlyField icon="cart-outline" value={`${form.purchase_price || '0'} MAD`} />
                        ) : (
                            <View style={[s.inputRow, errors.purchase_price && s.inputError]}>
                                <Ionicons name="cart-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                <TextInput
                                    style={[s.input, { color: colors.text }]}
                                    value={form.purchase_price}
                                    onChangeText={v => setField('purchase_price', v)}
                                    placeholder="0.00"
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType="decimal-pad"
                                />
                                <Text style={[s.currencyLabel, { color: colors.textMuted }]}>MAD</Text>
                            </View>
                        )}

                        {/* Sale Price */}
                        <FormLabel label="Prix de vente *" error={errors.sale_price} />
                        {isView ? (
                            <ReadOnlyField icon="pricetag-outline" value={`${form.sale_price || '0'} MAD`} />
                        ) : (
                            <View style={[s.inputRow, errors.sale_price && s.inputError]}>
                                <Ionicons name="pricetag-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                <TextInput
                                    style={[s.input, { color: colors.text }]}
                                    value={form.sale_price}
                                    onChangeText={v => setField('sale_price', v)}
                                    placeholder="0.00"
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType="decimal-pad"
                                />
                                <Text style={[s.currencyLabel, { color: colors.textMuted }]}>MAD</Text>
                            </View>
                        )}

                        {/* Image */}
                        <FormLabel label="Image" />
                        {form.image ? (
                            <View style={s.imagePreviewWrap}>
                                <AuthenticatedImage source={{ uri: form.image.uri }} style={s.imagePreview} resizeMode="cover" />
                                {!isView && (
                                    <TouchableOpacity style={s.imageRemoveBtn} onPress={removeImage}>
                                        <Ionicons name="close-circle" size={scaleSize(22)} color={colors.danger} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            !isView && (
                                <TouchableOpacity
                                    style={[s.imagePicker, { borderColor: colors.border }]}
                                    onPress={() => setModalVisible(true)}
                                >
                                    <View style={[s.imagePickerIcon, { backgroundColor: colors.primarySoft }]}>
                                        <Ionicons name="image-outline" size={scaleSize(22)} color={colors.primary} />
                                    </View>
                                    <Text style={[s.imagePickerTxt, { color: colors.textMuted }]}>
                                        Ajouter une image
                                    </Text>
                                </TouchableOpacity>
                            )
                        )}
                        {isView && !form.image && (
                            <ReadOnlyField icon="image-outline" value="Aucune image" />
                        )}

                        {/* Active - Utilisation de isActive */}
                        <FormLabel label="Statut" />
                        <View style={s.switchRow}>
                            {isView ? (
                                <View style={[s.statusBadge, { backgroundColor: isActive ? colors.successSoft : colors.dangerSoft }]}>
                                    <View style={[s.statusDot, { backgroundColor: isActive ? colors.success : colors.danger }]} />
                                    <Text style={[s.statusTxt, { color: isActive ? colors.success : colors.danger }]}>
                                        {isActive ? 'Actif' : 'Inactif'}
                                    </Text>
                                </View>
                            ) : (
                                <>
                                    <Text style={{ fontSize: scaleFont(14), color: colors.text }}>Produit actif</Text>
                                    <Switch
                                        value={isActive}
                                        onValueChange={v => setField('active', v)}
                                        trackColor={{ false: colors.border, true: colors.primary + '60' }}
                                        thumbColor={isActive ? colors.primary : colors.textMuted}
                                    />
                                </>
                            )}
                        </View>
                    </FormSection>

                    {/* Bornes */}
                    <FormSection title="CONFIGURATION" icon="cog-outline">
                        {/* borne_active - Utilisation de isBorneActive */}
                        <FormLabel label="Configurable" />
                        {isView ? (
                            <ReadOnlyField icon="settings-outline" value={isBorneActive ? 'Actif' : 'Inactif'} />
                        ) : (
                            <View style={s.switchRow}>
                                <Text style={{ fontSize: scaleFont(14), color: colors.text }}>Produit configurable actif</Text>
                                <Switch
                                    value={isBorneActive}
                                    onValueChange={v => setField('borne_active', v)}
                                    trackColor={{ false: colors.border, true: colors.primary + '60' }}
                                    thumbColor={isBorneActive ? colors.primary : colors.textMuted}
                                />
                            </View>
                        )}

                        {/* Bornes multi-select (only when borne_active) */}
                        {isBorneActive && (
                            <>
                                <FormLabel label="Borne(s)" />
                                {isView ? (
                                    <View style={s.borneChips}>
                                        {selectedBornes.length > 0 ? selectedBornes.map(b => (
                                            <View key={b.id} style={[s.borneChip, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
                                                <Text style={[s.borneChipText, { color: colors.primary }]}>{b.name}</Text>
                                            </View>
                                        )) : (
                                            <ReadOnlyField icon="hardware-chip-outline" value="Aucune borne sélectionnée" />
                                        )}
                                    </View>
                                ) : (
                                    <>
                                        <TouchableOpacity
                                            style={s.pickerBtn}
                                            onPress={() => setShowBornePicker(!showBornePicker)}
                                        >
                                            <Ionicons name="hardware-chip-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                            <Text style={[s.pickerBtnText, { color: selectedBornes.length ? colors.text : colors.textMuted }]}>
                                                {selectedBornes.length ? `${selectedBornes.length} borne(s) sélectionnée(s)` : 'Sélectionner des bornes'}
                                            </Text>
                                            <Ionicons name={showBornePicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                        </TouchableOpacity>
                                        {showBornePicker && (
                                            <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                                <View style={s.borneSearchWrap}>
                                                    <Ionicons name="search-outline" size={scaleSize(17)} color={colors.textMuted} />
                                                    <TextInput
                                                        value={borneSearch}
                                                        onChangeText={setBorneSearch}
                                                        placeholder="Rechercher une borne"
                                                        placeholderTextColor={colors.textMuted}
                                                        style={[s.borneSearchInput, { color: colors.text }]}
                                                        autoCapitalize="none"
                                                    />
                                                    {borneSearch ? <TouchableOpacity onPress={() => setBorneSearch('')}><Ionicons name="close-circle" size={scaleSize(17)} color={colors.textMuted} /></TouchableOpacity> : null}
                                                </View>
                                                {selectedBornes.length > 0 ? (
                                                    <TouchableOpacity style={s.clearBornesBtn} onPress={() => setField('bornes', [])}>
                                                        <Ionicons name="close-circle-outline" size={scaleSize(15)} color={colors.danger} />
                                                        <Text style={[s.clearBornesText, { color: colors.danger }]}>Tout désélectionner</Text>
                                                    </TouchableOpacity>
                                                ) : null}
                                                <ScrollView style={{ maxHeight: scaleSize(200) }} nestedScrollEnabled>
                                                    {visibleBornes.map(b => {
                                                        const selected = form.bornes.some(id => String(id) === String(b.id));
                                                        return (
                                                            <TouchableOpacity
                                                                key={b.id}
                                                                style={[s.dropdownItem, selected && { backgroundColor: colors.primary + '12' }]}
                                                                onPress={() => toggleBorne(b.id)}
                                                            >
                                                                <Ionicons
                                                                    name={selected ? 'checkbox' : 'square-outline'}
                                                                    size={scaleSize(16)}
                                                                    color={selected ? colors.primary : colors.textMuted}
                                                                    style={{ marginRight: scaleSize(8) }}
                                                                />
                                                                <Text style={[s.dropdownText, { color: selected ? colors.primary : colors.text, flex: 1 }]}>
                                                                    {b.name}
                                                                    {canViewAll && b.partner && (
                                                                        <Text style={{ fontSize: scaleFont(10), opacity: 0.7 }}> ({b.partner.name})</Text>
                                                                    )}
                                                                </Text>
                                                            </TouchableOpacity>
                                                        );
                                                    })}
                                                    {visibleBornes.length === 0 ? <Text style={[s.emptyBornesText, { color: colors.textMuted }]}>{filteredBornes.length ? 'Aucune borne trouvée' : 'Aucune borne disponible pour ce partenaire'}</Text> : null}
                                                </ScrollView>
                                            </View>
                                        )}
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(6), marginTop: scaleSize(8) }}>
                                            {selectedBornes.map(b => (
                                                <View key={b.id} style={[s.borneChip, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
                                                    <Text style={[s.borneChipText, { color: colors.primary }]}>{b.name}</Text>
                                                    <TouchableOpacity onPress={() => toggleBorne(b.id)} style={{ marginLeft: scaleSize(4) }}>
                                                        <Ionicons name="close-circle" size={scaleSize(14)} color={colors.primary} />
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </View>
                                    </>
                                )}
                            </>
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
                                    <Text style={s.submitText}>{isEdit ? 'Enregistrer' : 'Créer le produit'}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
            <ImagePickerModal visible={modalVisible} onClose={() => setModalVisible(false)} onSelect={pickImage} />
        </SafeAreaView>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    inputRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(12),
        marginBottom: scaleSize(14),
    },
    inputError: { borderColor: colors.danger },
    input: { flex: 1, fontSize: scaleFont(14) },
    currencyLabel: { fontSize: scaleFont(13), fontWeight: '600', marginLeft: scaleSize(8) },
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
        marginBottom: scaleSize(14), overflow: 'hidden',
    },
    borneSearchWrap: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8), paddingHorizontal: scaleSize(12), borderBottomWidth: 1, borderBottomColor: colors.border },
    borneSearchInput: { flex: 1, minHeight: scaleSize(44), fontSize: scaleFont(13), paddingVertical: 0 },
    clearBornesBtn: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), alignSelf: 'flex-start', paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(8) },
    clearBornesText: { fontSize: scaleFont(12), fontWeight: '700' },
    emptyBornesText: { textAlign: 'center', padding: scaleSize(14), fontSize: scaleFont(12) },
    dropdownItem: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: scaleSize(16), paddingVertical: scaleSize(12),
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    dropdown2: {
        borderRadius: scaleSize(12), borderWidth: 1,
        marginBottom: scaleSize(14), overflow: 'hidden',
    },
    dropdownItem2: {
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(12),
        borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(0,0,0,0.05)',
    },
    dropdownText: { fontSize: scaleFont(14) },
    radioRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(10) },
    radio: {
        width: scaleSize(20), height: scaleSize(20), borderRadius: scaleSize(10),
        borderWidth: 2, borderColor: '#ccc',
        justifyContent: 'center', alignItems: 'center',
    },
    radioSelected: { borderColor: colors.primary },
    radioInner: {
        width: scaleSize(10), height: scaleSize(10), borderRadius: scaleSize(5),
    },
    imagePicker: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(12),
        borderWidth: 1, borderStyle: 'dashed', borderRadius: scaleSize(12),
        padding: scaleSize(14), marginBottom: scaleSize(14),
    },
    imagePickerIcon: {
        width: scaleSize(40), height: scaleSize(40), borderRadius: scaleSize(10),
        justifyContent: 'center', alignItems: 'center',
    },
    imagePickerTxt: { fontSize: scaleFont(14) },
    imagePreviewWrap: { borderRadius: scaleSize(12), overflow: 'hidden', position: 'relative', marginBottom: scaleSize(14) },
    imagePreview: { width: '100%', height: scaleSize(180), borderRadius: scaleSize(12) },
    imageRemoveBtn: { position: 'absolute', top: scaleSize(8), right: scaleSize(8) },
    switchRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(10),
        marginBottom: scaleSize(14),
    },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(5), borderRadius: scaleSize(8), paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(5) },
    statusDot: { width: scaleSize(7), height: scaleSize(7), borderRadius: scaleSize(4) },
    statusTxt: { fontSize: scaleFont(13), fontWeight: '600' },
    borneChips: { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(6), marginBottom: scaleSize(14) },
    borneChip: { borderRadius: scaleSize(8), borderWidth: 1, paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(5), flexDirection: 'row', alignItems: 'center' },
    borneChipText: { fontSize: scaleFont(12), fontWeight: '600' },
    submitBtn: {
        borderRadius: scaleSize(14), paddingVertical: scaleSize(16),
        alignItems: 'center', marginTop: scaleSize(6),
        shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
    },
    submitText: { color: '#fff', fontSize: scaleFont(16), fontWeight: '700' },
});

export default ProductFormScreen;
