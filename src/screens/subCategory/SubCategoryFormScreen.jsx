import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Alert, Switch, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImagePicker } from '../../services/imagePicker';
import { getSubCategoryById, createSubCategory, updateSubCategory } from '../../services/subCategoryService';
import { getCategories } from '../../services/categorieService';
import { getPartners } from '../../services/partnerService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import FormSkeleton from '../../components/FormSkeleton'
import Header from '../../components/Header';
import FormSection from '../../components/FormSection';
import FormLabel from '../../components/FormLabel';
import ReadOnlyField from '../../components/ReadOnlyField';
import ImagePickerModal from '../../components/ImagePickerModal';
import AuthenticatedImage from '../../components/AuthenticatedImage';
import { BASE_URL } from '../../constants';

const SubCategoryFormScreen = () => {
    const navigation = useNavigation();
    const route      = useRoute();
    const { id, mode = 'create', subCategoryData } = route.params || {};
    const isView = mode === 'view';
    const isEdit = mode === 'edit';
    const { colors, isTablet } = useAppTheme();
    const { hasPermission } = useAuth();

    const [name,          setName]          = useState('');
    const [active,        setActive]        = useState(true);
    const [categoryId,    setCategoryId]    = useState(route.params?.categoryId || subCategoryData?.category_id || '');
    const [categories,    setCategories]    = useState([]);
    const [errors,        setErrors]        = useState({});
    const [loading,       setLoading]       = useState(false);
    const [submitting,    setSubmitting]    = useState(false);
    const [image,         setImage]         = useState(null);
    const [removeImage,   setRemoveImage]   = useState(false);
    const [modalVisible,  setModalVisible]  = useState(false);
    const [products,      setProducts]      = useState([]);

    const [partners,          setPartners]          = useState([]);
    const [partnerId,         setPartnerId]         = useState(subCategoryData?.partner_id || '');
    const [showPartnerPicker, setShowPartnerPicker] = useState(false);
    const [showCategoryPicker, setShowCategoryPicker] = useState(false);

    const canViewAll = hasPermission('all');

    useEffect(() => {
        (async () => {
            try {
                const cats = await getCategories();
                setCategories(Array.isArray(cats) ? cats : []);
            } catch (_) {}
        })();
    }, []);

    useEffect(() => {
        if (!canViewAll) return;
        (async () => {
            try {
                const p = await getPartners();
                setPartners(Array.isArray(p) ? p : []);
            } catch (_) {}
        })();
    }, [canViewAll]);

    const filteredCategories = canViewAll && partnerId
        ? categories.filter(c => c.partner_id === partnerId)
        : categories;

    useEffect(() => {
        const init = async () => {
            if (!id) return;
            setLoading(true);
            try {
                if (mode === 'view') {
                    const result = await getSubCategoryById(id);
                    if (result.success) {
                        const p = result.data?.subCategory || result.data;
                        setName(p.name || '');
                        setCategoryId(p.category_id || '');
                        setActive(p.active === true || p.active === 1);
                        if (p.image) {
                            setImage({
                                uri: `${BASE_URL}${p.image.startsWith('/') ? '' : '/'}${p.image}`,
                                name: p.image.split('/').pop(),
                                type: 'image/jpeg',
                                isFromServer: true,
                            });
                        }
                        if (result.data?.products) {
                            setProducts(result.data.products);
                        }
                    } else {
                        Alert.alert('Erreur', result.message || 'Sous-catégorie introuvable');
                    }
                } else if (subCategoryData && mode === 'edit') {
                    setName(subCategoryData.name || '');
                    setCategoryId(subCategoryData.category_id || '');
                    setActive(subCategoryData.active === true || subCategoryData.active === 1);
                    if (subCategoryData.image) {
                        setImage({
                            uri: `${BASE_URL}${subCategoryData.image.startsWith('/') ? '' : '/'}${subCategoryData.image}`,
                            name: subCategoryData.image.split('/').pop(),
                            type: 'image/jpeg',
                            isFromServer: true,
                        });
                    }
                }
            } catch (e) {
                Alert.alert('Erreur', e.message);
            } finally {
                setLoading(false);
            }
        };
        init();
    }, [id, subCategoryData, mode]);

    const pickImage = async (source) => {
        setModalVisible(false);
        try {
            const result = await launchImagePicker(source, { allowsEditing: true, aspect: [4, 3], quality: 0.8 });
            if (!result) return;
            if (!result.canceled && result.assets?.[0]) {
                const asset = result.assets[0];
                setImage({
                    uri:  asset.uri,
                    name: asset.fileName || `image_${Date.now()}.jpg`,
                    type: asset.mimeType || 'image/jpeg',
                });
                setRemoveImage(false);
            }
        } catch (e) { Alert.alert('Erreur', "Impossible d'accéder à la source d'image"); }
    };

    const handleRemoveImage = () => {
        setImage(null);
        setRemoveImage(!!image?.isFromServer);
    };

    const validate = () => {
        const e = {};
        if (!name || !name.trim()) e.name = 'Nom requis';
        if (!categoryId) e.category = 'Catégorie parente requise';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('name', name.trim());
            formData.append('category_id', categoryId);
            formData.append('active', active ? '1' : '0');
            if (partnerId) formData.append('partner_id', partnerId);
            if (image && !image.isFromServer) {
                formData.append('image', { uri: image.uri, name: image.name, type: image.type });
            }
            if (removeImage) {
                formData.append('remove_image', '1');
            }

            let result;
            if (isEdit || id) {
                result = await updateSubCategory(id, formData);
            } else {
                result = await createSubCategory(formData);
            }

            if (result && result.success === false) {
                Alert.alert('Erreur', result.message || 'Une erreur est survenue');
                return;
            }

            navigation.goBack();
        } catch (e) {
            Alert.alert('Erreur', e.message || 'Une erreur est survenue');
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

    return (
        <SafeAreaView style={s.container}>
            <Header
                title={isView ? 'Détail sous-catégorie' : isEdit ? 'Modifier sous-catégorie' : 'Nouvelle sous-catégorie'}
                showBackButton
            />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ padding: scaleSize(16), paddingBottom: scaleSize(60) }}
                >

                    <FormSection title="INFORMATIONS" icon="layers-outline">

                        {canViewAll && (
                            <>
                                <FormLabel label="Partenaire" />
                                {isView ? (
                                    <ReadOnlyField icon="business-outline" value={
                                        partners.find(p => p.id === partnerId)?.name || '— Global —'
                                    } />
                                ) : (
                                    <>
                                        <TouchableOpacity
                                            style={[s.pickerBtn, { marginBottom: scaleSize(14) }]}
                                            onPress={() => setShowPartnerPicker(!showPartnerPicker)}
                                        >
                                            <Ionicons name="business-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                            <Text style={[s.pickerBtnText, { color: partnerId ? colors.text : colors.textMuted }]}>
                                                {partnerId ? partners.find(p => p.id === partnerId)?.name : '— Global —'}
                                            </Text>
                                            <Ionicons name={showPartnerPicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                        </TouchableOpacity>
                                        {showPartnerPicker && (
                                            <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                                <TouchableOpacity
                                                    style={[s.dropdownItem, !partnerId && { backgroundColor: colors.primary + '12' }]}
                                                    onPress={() => { setPartnerId(''); setShowPartnerPicker(false); setCategoryId(''); }}
                                                >
                                                    <View style={s.radioRow}>
                                                        <View style={[s.radioOuter, !partnerId && { borderColor: colors.primary }]}>
                                                            {!partnerId && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                        </View>
                                                        <Text style={[s.dropdownText, { color: !partnerId ? colors.primary : colors.text }]}>— Global —</Text>
                                                    </View>
                                                </TouchableOpacity>
                                                {partners.map(p => (
                                                    <TouchableOpacity
                                                        key={p.id}
                                                        style={[s.dropdownItem, partnerId === p.id && { backgroundColor: colors.primary + '12' }]}
                                                        onPress={() => { setPartnerId(p.id); setShowPartnerPicker(false); setCategoryId(''); }}
                                                    >
                                                        <View style={s.radioRow}>
                                                            <View style={[s.radioOuter, partnerId === p.id && { borderColor: colors.primary }]}>
                                                                {partnerId === p.id && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                            </View>
                                                            <Text style={[s.dropdownText, { color: partnerId === p.id ? colors.primary : colors.text }]}>{p.name}</Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        )}
                                    </>
                                )}
                            </>
                        )}

                        <FormLabel label="Catégorie *" error={errors.category} />
                        {isView ? (
                            <ReadOnlyField icon="pricetag-outline" value={categories.find(c => c.id === categoryId)?.name || 'Non définie'} />
                        ) : (
                            <>
                                <TouchableOpacity
                                    style={[s.pickerBtn, { marginBottom: scaleSize(14) }]}
                                    onPress={() => setShowCategoryPicker(!showCategoryPicker)}
                                >
                                    <Ionicons name="pricetag-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                    <Text style={[s.pickerBtnText, { color: categoryId ? colors.text : colors.textMuted }]}>
                                        {categoryId
                                            ? categories.find(c => c.id === categoryId)?.name || 'Catégorie inconnue'
                                            : 'Sélectionnez une catégorie'}
                                    </Text>
                                    <Ionicons name={showCategoryPicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                </TouchableOpacity>
                                {showCategoryPicker && (
                                    <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        {(filteredCategories.length > 0 ? filteredCategories : categories).map(cat => (
                                            <TouchableOpacity
                                                key={cat.id}
                                                style={[s.dropdownItem, categoryId === cat.id && { backgroundColor: colors.primary + '12' }]}
                                                onPress={() => { setCategoryId(cat.id); setShowCategoryPicker(false); if (errors.category) setErrors(p => ({ ...p, category: null })); }}
                                            >
                                                <View style={s.radioRow}>
                                                    <View style={[s.radioOuter, categoryId === cat.id && { borderColor: colors.primary }]}>
                                                        {categoryId === cat.id && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                    </View>
                                                    <Text style={[s.dropdownText, { color: categoryId === cat.id ? colors.primary : colors.text }]}>
                                                        {cat.name}
                                                        {canViewAll && cat.partner && (
                                                            <Text style={{ fontSize: scaleFont(10), opacity: 0.7 }}> ({cat.partner.name})</Text>
                                                        )}
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </>
                        )}

                        <FormLabel label="Nom *" error={errors.name} />
                        {isView ? (
                            <ReadOnlyField icon="layers-outline" value={name} />
                        ) : (
                            <>
                                <View style={[s.inputRow, errors.name && s.inputErr]}>
                                    <View style={s.inputIcon}>
                                        <Ionicons name="layers-outline" size={scaleSize(17)}
                                            color={errors.name ? colors.danger : colors.primary} />
                                    </View>
                                    <TextInput
                                        style={[s.input, { color: colors.text }]}
                                        value={name}
                                        onChangeText={v => { setName(v); if (errors.name) setErrors(p => ({ ...p, name: null })); }}
                                        placeholder="Nom de la sous-catégorie"
                                        placeholderTextColor={colors.textMuted}
                                    />
                                </View>
                                {errors.name ? (
                                    <View style={s.errRow}>
                                        <Ionicons name="alert-circle-outline" size={scaleSize(13)} color={colors.danger} />
                                        <Text style={s.errTxt}>{errors.name}</Text>
                                    </View>
                                ) : null}
                            </>
                        )}

                        <FormLabel label="Actif" />
                        <View style={s.switchRow}>
                            {isView ? (
                                <View style={[s.statusBadge, { backgroundColor: active ? colors.successSoft : colors.dangerSoft }]}>
                                    <View style={[s.statusDot, { backgroundColor: active ? colors.success : colors.danger }]} />
                                    <Text style={[s.statusTxt, { color: active ? colors.success : colors.danger }]}>
                                        {active ? 'Activée' : 'Désactivée'}
                                    </Text>
                                </View>
                            ) : (
                                <>
                                    <Text style={[s.switchLabel, { color: colors.text }]}>
                                        {active ? 'Activée' : 'Désactivée'}
                                    </Text>
                                    <Switch
                                        value={active}
                                        onValueChange={setActive}
                                        trackColor={{ false: colors.border, true: colors.primary + '66' }}
                                        thumbColor={active ? colors.primary : colors.textMuted}
                                    />
                                </>
                            )}
                        </View>
                    </FormSection>

                    <FormSection title="IMAGE" icon="image-outline">
                        {image ? (
                            <View style={s.attachPreview}>
                                <AuthenticatedImage source={{ uri: image.uri }} style={s.attachImage} resizeMode="cover" />
                                {!isView && (
                                    <TouchableOpacity style={s.removeAttachBtn} onPress={handleRemoveImage}>
                                        <Ionicons name="close-circle" size={scaleSize(22)} color={colors.danger} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : (
                            !isView && (
                                <TouchableOpacity
                                    style={[s.attachBtn, { borderColor: colors.primary }]}
                                    onPress={() => setModalVisible(true)}
                                >
                                    <Ionicons name="camera-outline" size={scaleSize(22)} color={colors.primary} />
                                    <Text style={[s.attachBtnText, { color: colors.primary }]}>Ajouter une image</Text>
                                </TouchableOpacity>
                            )
                        )}
                        {isView && !image && (
                            <ReadOnlyField icon="image-outline" value="Aucune image" />
                        )}
                    </FormSection>

                    {isView && products.length > 0 && (
                        <FormSection title="PRODUITS LIÉS" icon="cube-outline">
                            <View style={s.productsList}>
                                {products.map(prod => (
                                    <View key={prod.id} style={[s.productItem, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                                        <View style={s.productLeft}>
                                            {prod.image ? (
                                                <AuthenticatedImage source={{ uri: `${BASE_URL}${prod.image.startsWith('/') ? '' : '/'}${prod.image}` }} style={s.productImg} resizeMode="cover" />
                                            ) : (
                                                <View style={[s.productImgPlaceholder, { backgroundColor: colors.primarySoft }]}>
                                                    <Ionicons name="cube-outline" size={scaleSize(16)} color={colors.primary} />
                                                </View>
                                            )}
                                            <View>
                                                <Text style={[s.productName, { color: colors.text }]}>{prod.name}</Text>
                                                <Text style={[s.productPrice, { color: colors.textMuted }]}>
                                                    {prod.sale_price ? `${Number(prod.sale_price).toFixed(2)} MAD` : '-'}
                                                </Text>
                                            </View>
                                        </View>
                                        <View style={[s.statusBadge, { backgroundColor: prod.active ? colors.successSoft : colors.dangerSoft }]}>
                                            <View style={[s.statusDot, { backgroundColor: prod.active ? colors.success : colors.danger }]} />
                                            <Text style={[s.statusTxt, { color: prod.active ? colors.success : colors.danger }]}>
                                                {prod.active ? 'Actif' : 'Inactif'}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        </FormSection>
                    )}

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
                                    <Text style={s.submitText}>{isEdit ? 'Enregistrer' : 'Créer'}</Text>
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
    container:     { flex: 1, backgroundColor: colors.background },
    loader:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
    inputRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg,
        borderRadius: scaleSize(12), borderWidth: 1, borderColor: colors.border,
        overflow: 'hidden',
    },
    inputErr:  { borderColor: colors.danger },
    inputIcon: {
        width: scaleSize(46), height: scaleSize(50),
        justifyContent: 'center', alignItems: 'center',
        borderRightWidth: 1, borderRightColor: colors.border,
        backgroundColor: colors.primarySoft,
    },
    input:  { flex: 1, fontSize: scaleFont(14), paddingHorizontal: scaleSize(13), paddingVertical: scaleSize(14) },
    errRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(4), marginTop: scaleSize(4), marginBottom: scaleSize(8) },
    errTxt: { fontSize: scaleFont(12), color: colors.danger, flex: 1 },
    pickerBtn: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(13),
    },
    pickerBtnText:  { flex: 1, fontSize: scaleFont(14) },
    dropdown: {
        borderRadius: scaleSize(12), borderWidth: 1,
        marginBottom: scaleSize(14), overflow: 'hidden', maxHeight: scaleSize(200),
    },
    dropdownItem: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: scaleSize(16), paddingVertical: scaleSize(12),
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    dropdownText:   { fontSize: scaleFont(14) },
    radioRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(10) },
    radioOuter: {
        width: scaleSize(20), height: scaleSize(20), borderRadius: scaleSize(10),
        borderWidth: 2, borderColor: colors.border,
        justifyContent: 'center', alignItems: 'center',
    },
    radioInner:  { width: scaleSize(10), height: scaleSize(10), borderRadius: scaleSize(5) },

    switchRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(10),
        marginBottom: scaleSize(14),
    },
    switchLabel:    { fontSize: scaleFont(14), fontWeight: '500' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(5), borderRadius: scaleSize(8), paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(5) },
    statusDot:   { width: scaleSize(7), height: scaleSize(7), borderRadius: scaleSize(4) },
    statusTxt:   { fontSize: scaleFont(13), fontWeight: '600' },
    attachBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        borderRadius: scaleSize(12), borderWidth: 1.5, borderStyle: 'dashed',
        paddingVertical: scaleSize(14), gap: scaleSize(8),
    },
    attachBtnText: { fontSize: scaleFont(14), fontWeight: '600' },
    attachPreview: { borderRadius: scaleSize(12), overflow: 'hidden', position: 'relative' },
    attachImage:   { width: '100%', height: scaleSize(180), borderRadius: scaleSize(12) },
    removeAttachBtn: {
        position: 'absolute', top: scaleSize(8), right: scaleSize(8),
        backgroundColor: colors.card, borderRadius: scaleSize(14),
    },
    productsList: { gap: scaleSize(8) },
    productItem: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderRadius: scaleSize(10), borderWidth: 1,
        paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(10),
    },
    productLeft:  { flexDirection: 'row', alignItems: 'center', gap: scaleSize(10), flex: 1 },
    productImg:   { width: scaleSize(36), height: scaleSize(36), borderRadius: scaleSize(8) },
    productImgPlaceholder: { width: scaleSize(36), height: scaleSize(36), borderRadius: scaleSize(8), justifyContent: 'center', alignItems: 'center' },
    productName:  { fontSize: scaleFont(14), fontWeight: '600' },
    productPrice: { fontSize: scaleFont(12), marginTop: scaleSize(2) },
    submitBtn: {
        borderRadius: scaleSize(14), paddingVertical: scaleSize(16),
        alignItems: 'center', marginTop: scaleSize(6),
        shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
    },
    submitText: { color: '#fff', fontSize: scaleFont(16), fontWeight: '700' },
});

export default SubCategoryFormScreen;
