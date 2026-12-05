import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert, Switch, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImagePicker } from '../../services/imagePicker';
import Header from '../../components/Header';
import FormLabel from '../../components/FormLabel';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import FormScreenLayout from '../../components/layout/FormScreenLayout';
import DetailScreenLayout from '../../components/layout/DetailScreenLayout';
import ImagePickerModal from '../../components/ImagePickerModal';
import AuthenticatedImage from '../../components/AuthenticatedImage';
import { createCategory, updateCategory, getCategoryById } from '../../services/categorieService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import { getPartners } from '../../services/partnerService';
import FormSkeleton from '../../components/FormSkeleton';
import { BASE_URL } from '../../constants';

const CategoryFormScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { colors } = useAppTheme();
    const { hasPermission } = useAuth();

    const { categoryId, mode = 'create' } = route.params || {};
    const isEdit = mode === 'edit';
    const isViewMode = mode === 'view';

    const [form, setForm] = useState({
        name: '',
        partner_id: null,
        active: true,
        // image: undefined -> inchangée | objet {uri,name,type,isFromServer?} -> fichier | null -> supprimée
        image: undefined,
    });
    const [partners, setPartners] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [productsBySubCat, setProductsBySubCat] = useState({});
    const [expandedSubCat, setExpandedSubCat] = useState(null);
    const [loading, setLoading] = useState(!!categoryId);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState({});
    const [modalVisible, setModalVisible] = useState(false);
    const [showPartnerPicker, setShowPartnerPicker] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);
    const canEdit = hasPermission('categories.edit') || hasPermission('all');

    useEffect(() => {
        (async () => {
            try {
                if (hasPermission('all')) {
                    const p = await getPartners();
                    setPartners(p || []);
                }
            } catch (_) { }
        })();
    }, []);

    useEffect(() => {
        if (!categoryId) return;
        (async () => {
            try {
                const data = await getCategoryById(categoryId);
                const cat = data?.category || data;
                setSubCategories(data?.subCategories || []);
                setProductsBySubCat(data?.products || {});
                setForm({
                    name: cat.name || '',
                    partner_id: cat.partner_id || null,
                    active: cat.active === true || cat.active === 1,
                    image: cat.image
                        ? {
                            uri: `${BASE_URL}${cat.image.startsWith('/') ? '' : '/'}${cat.image}`,
                            name: cat.image.split('/').pop(),
                            type: 'image/jpeg',
                            isFromServer: true,
                        }
                        : undefined,
                });
            } catch (e) {
                Alert.alert('Erreur', e.message);
                navigation.goBack();
            } finally {
                setLoading(false);
            }
        })();
    }, [categoryId]);

    const setField = (field, value) => {
        setForm(p => ({ ...p, [field]: value }));
        if (errors[field]) setErrors(p => ({ ...p, [field]: null }));
    };

    const pickImage = async (source) => {
        setModalVisible(false);
        try {
            const result = await launchImagePicker(source, { allowsEditing: true, aspect: [4, 3], quality: 0.8 });
            if (!result) return;
            if (!result.canceled && result.assets?.[0]) {
                const asset = result.assets[0];
                setField('image', {
                    uri: asset.uri,
                    name: asset.fileName || `image_${Date.now()}.jpg`,
                    type: asset.mimeType || 'image/jpeg',
                });
            }
        } catch (e) {
            Alert.alert('Erreur', "Impossible d'accéder à la source d'image");
        }
    };

    const removeImage = () => {
        // null = suppression explicite (sera traduit en remove_image=1 si l'image venait du serveur)
        setField('image', form.image?.isFromServer ? null : undefined);
    };

    const validate = () => {
        const e = {};
        if (!form.name.trim()) e.name = 'Le nom de la catégorie est requis';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async () => {
        if (isViewMode || !validate()) return;
        setSubmitting(true);
        try {
            const payload = {
                name: form.name.trim(),
                active: form.active,
                partner_id: form.partner_id,
                // undefined -> inchangée, null -> supprimée, objet -> nouveau fichier
                image: form.image?.isFromServer
                    ? undefined
                    : form.image === null
                        ? null
                        : form.image,
            };

            if (isEdit) {
                await updateCategory(categoryId, payload);
            } else {
                await createCategory(payload);
            }
            navigation.goBack();
        } catch (e) {
            Alert.alert('Erreur', e.message);
        } finally {
            setSubmitting(false);
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont);

    const title = isViewMode ? 'Détails catégorie' : isEdit ? 'Modifier catégorie' : 'Nouvelle catégorie';

    if (loading) {
        return (
            <SafeAreaView style={s.container}>
                <Header title={title} showBackButton />
                <FormSkeleton />
            </SafeAreaView>
        );
    }

    if (isViewMode) {
        const statusActive = form.active;
        return (
            <DetailScreenLayout
                title="Détails catégorie"
                contentContainerStyle={s.detailsContent}
                overlays={(
                    <Modal visible={!!previewImage} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
                        <View style={s.imagePreviewOverlay}>
                            <TouchableOpacity style={s.imagePreviewClose} onPress={() => setPreviewImage(null)} accessibilityRole="button" accessibilityLabel="Fermer l’image">
                                <Ionicons name="close" size={scaleSize(24)} color="#fff" />
                            </TouchableOpacity>
                            {previewImage ? <AuthenticatedImage source={{ uri: previewImage }} style={s.imagePreview} resizeMode="contain" /> : null}
                        </View>
                    </Modal>
                )}
            >
                    <View style={s.detailsHero}>
                        {form.image?.uri ? (
                            <TouchableOpacity onPress={() => setPreviewImage(form.image.uri)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Agrandir l’image de la catégorie">
                                <AuthenticatedImage source={{ uri: form.image.uri }} style={s.detailsImage} resizeMode="cover" />
                            </TouchableOpacity>
                        ) : (
                            <View style={[s.detailsImagePlaceholder, { backgroundColor: colors.primarySoft }]}>
                                <Ionicons name="pricetag-outline" size={scaleSize(24)} color={colors.primary} />
                            </View>
                        )}
                        <View style={s.detailsMainInfo}>
                            <Text style={s.detailsName}>{form.name || 'Catégorie'}</Text>
                            <View style={s.detailStatusLine}>
                                <View style={[s.statusDot, { backgroundColor: statusActive ? colors.success : colors.textMuted }]} />
                                <Text style={[s.detailStatusText, { color: statusActive ? colors.success : colors.textSecondary }]}>{statusActive ? 'Active' : 'Inactive'}</Text>
                            </View>
                        </View>
                        {canEdit ? (
                            <TouchableOpacity style={s.detailsEditButton} onPress={() => navigation.setParams({ mode: 'edit' })} accessibilityRole="button" accessibilityLabel="Modifier la catégorie">
                                <Ionicons name="create-outline" size={scaleSize(19)} color={colors.primary} />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    <View style={s.detailsInfoGroup}>
                        {!form.image?.uri ? <DetailInfoRow label="Image" value="Aucune image" s={s} /> : null}
                        {hasPermission('all') ? (
                            <DetailInfoRow label="Partenaire" value={partners.find(p => p.id === form.partner_id)?.name || 'Global'} s={s} />
                        ) : null}
                        <DetailInfoRow label="Sous-catégories liées" value={String(subCategories.length)} s={s} last />
                    </View>

                    {subCategories.length > 0 ? (
                        <View style={s.detailsSection}>
                            <View style={s.detailsSectionHeading}>
                                <Text style={s.detailsSectionTitle}>Sous-catégories liées</Text>
                                <Text style={s.detailsCount}>{subCategories.length}</Text>
                            </View>
                            <View style={s.subCategoryGroup}>
                                {subCategories.map((subCategory, index) => {
                                    const expanded = expandedSubCat === subCategory.id;
                                    const products = productsBySubCat[subCategory.id] || [];
                                    const active = subCategory.active !== false && subCategory.active !== 0;
                                    return (
                                        <View key={subCategory.id} style={index < subCategories.length - 1 && !expanded ? s.subCategoryDivider : null}>
                                            <TouchableOpacity style={s.subCategoryRow} onPress={() => setExpandedSubCat(expanded ? null : subCategory.id)} activeOpacity={0.7}>
                                                <View style={[s.subCategoryIcon, { backgroundColor: colors.primarySoft }]}><Ionicons name="layers-outline" size={scaleSize(17)} color={colors.primary} /></View>
                                                <View style={s.subCategoryInfo}>
                                                    <Text style={s.subCategoryName} numberOfLines={1}>{subCategory.name}</Text>
                                                    <Text style={[s.subCategoryMeta, { color: active ? colors.success : colors.textMuted }]}>{active ? 'Active' : 'Inactive'} · {products.length} produit(s)</Text>
                                                </View>
                                                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={scaleSize(17)} color={colors.textMuted} />
                                            </TouchableOpacity>
                                            {expanded ? (
                                                <View style={s.detailProducts}>
                                                    {products.length ? products.map(product => (
                                                        <View key={product.id} style={s.detailProductRow}>
                                                            {product.image ? <AuthenticatedImage source={{ uri: `${BASE_URL}${product.image.startsWith('/') ? '' : '/'}${product.image}` }} style={s.detailProductImage} resizeMode="cover" /> : <View style={[s.detailProductImage, s.detailProductPlaceholder, { backgroundColor: colors.surface2 }]}><Ionicons name="cube-outline" size={scaleSize(16)} color={colors.textMuted} /></View>}
                                                            <View style={s.detailProductInfo}>
                                                                <Text style={s.detailProductName} numberOfLines={1}>{product.name}</Text>
                                                                <Text style={s.detailProductMeta}>{product.sale_price ? `${Number(product.sale_price).toFixed(2)} MAD` : 'Prix non renseigné'}</Text>
                                                            </View>
                                                            <View style={[s.statusDot, { backgroundColor: product.active ? colors.success : colors.textMuted }]} />
                                                        </View>
                                                    )) : <Text style={s.emptyProducts}>Aucun produit associé</Text>}
                                                </View>
                                            ) : null}
                                        </View>
                                    );
                                })}
                            </View>
                        </View>
                    ) : null}
            </DetailScreenLayout>
        );
    }

    const formFooter = (
        <FormFooter>
            <TouchableOpacity
                style={[s.submitBtn, { backgroundColor: colors.primary }, submitting && { opacity: 0.75 }]}
                onPress={handleSubmit}
                disabled={submitting}
                accessibilityRole="button"
            >
                {submitting ? <ActivityIndicator color="#fff" /> : <Ionicons name={isEdit ? 'save-outline' : 'checkmark-circle-outline'} size={scaleSize(19)} color="#fff" />}
                <Text style={s.submitText}>{submitting ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Créer la catégorie'}</Text>
            </TouchableOpacity>
        </FormFooter>
    );
    const overlays = <>
        <Modal visible={!!previewImage} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
            <View style={s.imagePreviewOverlay}>
                <TouchableOpacity style={s.imagePreviewClose} onPress={() => setPreviewImage(null)} accessibilityRole="button" accessibilityLabel="Fermer l’image">
                    <Ionicons name="close" size={scaleSize(24)} color="#fff" />
                </TouchableOpacity>
                {previewImage ? <AuthenticatedImage source={{ uri: previewImage }} style={s.imagePreview} resizeMode="contain" /> : null}
            </View>
        </Modal>
        <ImagePickerModal visible={modalVisible} onClose={() => setModalVisible(false)} onSelect={pickImage} />
    </>;

    return (
        <FormScreenLayout
            title={title}
            contentContainerStyle={{ paddingBottom: scaleSize(20) }}
            footer={formFooter}
            overlays={overlays}
        >
                    <FormSection title="Informations générales">
                        {/* ── Nom ── */}
                        <FormLabel label="Nom de la catégorie *" error={errors.name} />
                        {
                            <>
                                <View style={[s.inputRow, errors.name && s.inputErr]}>
                                    <View style={s.inputIcon}>
                                        <Ionicons name="pricetag-outline" size={scaleSize(17)}
                                            color={errors.name ? colors.danger : colors.primary} />
                                    </View>
                                    <TextInput
                                        style={[s.input, { color: colors.text }]}
                                        placeholder="Ex. Carburant"
                                        placeholderTextColor={colors.textMuted}
                                        value={form.name}
                                        onChangeText={v => setField('name', v)}
                                    />
                                </View>
                                {errors.name ? (
                                    <View style={s.errRow}>
                                        <Ionicons name="alert-circle-outline" size={scaleSize(13)} color={colors.danger} />
                                        <Text style={s.errTxt}>{errors.name}</Text>
                                    </View>
                                ) : null}
                            </>
                        }

                        {hasPermission('all') && (
                            <>
                                <FormLabel label="Partenaire" />
                                {
                                    <>
                                        <TouchableOpacity
                                            style={[s.pickerBtn, { marginBottom: scaleSize(14) }]}
                                            onPress={() => setShowPartnerPicker(!showPartnerPicker)}
                                        >
                                            <Ionicons name="business-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                            <Text style={[s.pickerBtnText, { color: form.partner_id ? colors.text : colors.textMuted }]}>
                                                {form.partner_id ? partners.find(p => p.id === form.partner_id)?.name : '— Global —'}
                                            </Text>
                                            <Ionicons name={showPartnerPicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                        </TouchableOpacity>
                                        {showPartnerPicker && (
                                            <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                                <TouchableOpacity
                                                    style={[s.dropdownItem, !form.partner_id && { backgroundColor: colors.primary + '12' }]}
                                                    onPress={() => { setField('partner_id', null); setShowPartnerPicker(false); }}
                                                >
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleSize(10) }}>
                                                        <View style={[s.radioOuter, !form.partner_id && { borderColor: colors.primary }]}>
                                                            {!form.partner_id && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                        </View>
                                                        <Text style={[s.dropdownText, { color: !form.partner_id ? colors.primary : colors.text }]}>— Global —</Text>
                                                    </View>
                                                </TouchableOpacity>
                                                {partners.map(p => (
                                                    <TouchableOpacity
                                                        key={p.id}
                                                        style={[s.dropdownItem, form.partner_id === p.id && { backgroundColor: colors.primary + '12' }]}
                                                        onPress={() => { setField('partner_id', p.id); setShowPartnerPicker(false); }}
                                                    >
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleSize(10) }}>
                                                            <View style={[s.radioOuter, form.partner_id === p.id && { borderColor: colors.primary }]}>
                                                                {form.partner_id === p.id && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                            </View>
                                                            <Text style={[s.dropdownText, { color: form.partner_id === p.id ? colors.primary : colors.text }]}>{p.name}</Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        )}
                                    </>
                                }
                            </>
                        )}

                        {/* ── Statut ── */}
                        <View style={s.switchRow}>
                            <View style={s.switchLeft}>
                                <Text style={s.formFieldTitle}>Statut de la catégorie</Text>
                                <Text style={s.formFieldSub}>{form.active ? 'Active' : 'Inactive'}</Text>
                            </View>
                            <Switch
                                value={form.active}
                                onValueChange={v => setField('active', v)}
                                trackColor={{ false: colors.border, true: colors.primary + '66' }}
                                thumbColor={form.active ? colors.primary : colors.textMuted}
                            />
                        </View>
                    </FormSection>

                    {/* ── Image ── */}
                    <FormSection title="Image">
                        {form.image ? (
                            <View style={s.selectedImageRow}>
                                <TouchableOpacity onPress={() => setPreviewImage(form.image.uri)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Consulter l’image sélectionnée">
                                    <AuthenticatedImage source={{ uri: form.image.uri }} style={s.attachImage} resizeMode="cover" />
                                </TouchableOpacity>
                                <View style={s.imageActions}>
                                    <TouchableOpacity style={s.imageActionButton} onPress={() => setPreviewImage(form.image.uri)}>
                                        <Ionicons name="eye-outline" size={scaleSize(17)} color={colors.primary} /><Text style={s.imageActionText}>Consulter</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={s.imageActionButton} onPress={() => setModalVisible(true)}>
                                        <Ionicons name="camera-outline" size={scaleSize(17)} color={colors.primary} /><Text style={s.imageActionText}>Remplacer</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={s.imageActionButton} onPress={removeImage}>
                                        <Ionicons name="trash-outline" size={scaleSize(17)} color={colors.danger} /><Text style={[s.imageActionText, { color: colors.danger }]}>Supprimer</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ) : (
                            <TouchableOpacity style={s.attachBtn} onPress={() => setModalVisible(true)} activeOpacity={0.75}>
                                <View style={[s.attachIcon, { backgroundColor: colors.primarySoft }]}><Ionicons name="image-outline" size={scaleSize(20)} color={colors.primary} /></View>
                                <View style={s.attachCopy}><Text style={s.attachBtnText}>Ajouter une image</Text><Text style={s.attachSub}>Appareil photo ou galerie</Text></View>
                                <Ionicons name="chevron-forward" size={scaleSize(17)} color={colors.textMuted} />
                            </TouchableOpacity>
                        )}
                    </FormSection>
        </FormScreenLayout>
    );
};

const DetailInfoRow = ({ label, value, s, last = false }) => (
    <View style={[s.detailInfoRow, !last && s.detailInfoDivider]}>
        <Text style={s.detailInfoLabel}>{label}</Text>
        <Text style={s.detailInfoValue} numberOfLines={2}>{value}</Text>
    </View>
);

const makeStyles = (colors, scaleSize, scaleFont) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    detailsContent: { padding: scaleSize(16), paddingBottom: scaleSize(28) },
    detailsHero: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12), padding: scaleSize(14), backgroundColor: colors.card, borderRadius: scaleSize(14), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
    detailsImage: { width: scaleSize(54), height: scaleSize(54), borderRadius: scaleSize(12), backgroundColor: colors.surface2 },
    detailsImagePlaceholder: { width: scaleSize(54), height: scaleSize(54), borderRadius: scaleSize(12), alignItems: 'center', justifyContent: 'center' },
    detailsMainInfo: { flex: 1, minWidth: 0 },
    detailsName: { fontSize: scaleFont(20), fontWeight: '600', color: colors.text },
    detailStatusLine: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), marginTop: scaleSize(6) },
    detailStatusText: { fontSize: scaleFont(12), fontWeight: '500' },
    statusDot: { width: scaleSize(7), height: scaleSize(7), borderRadius: scaleSize(4) },
    detailsEditButton: { width: scaleSize(40), height: scaleSize(40), borderRadius: scaleSize(11), backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
    detailsInfoGroup: { marginTop: scaleSize(12), paddingHorizontal: scaleSize(12), backgroundColor: colors.card, borderRadius: scaleSize(12), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
    detailInfoRow: { minHeight: scaleSize(46), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: scaleSize(12), paddingVertical: scaleSize(8) },
    detailInfoDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    detailInfoLabel: { fontSize: scaleFont(13), color: colors.textSecondary, flex: 1 },
    detailInfoValue: { fontSize: scaleFont(13), color: colors.text, fontWeight: '500', textAlign: 'right', flex: 1 },
    detailsSection: { marginTop: scaleSize(18) },
    detailsSectionHeading: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8), marginBottom: scaleSize(8) },
    detailsSectionTitle: { flex: 1, color: colors.text, fontSize: scaleFont(16), fontWeight: '600' },
    detailsCount: { minWidth: scaleSize(26), textAlign: 'center', color: colors.primary, backgroundColor: colors.primarySoft, borderRadius: scaleSize(12), paddingHorizontal: scaleSize(7), paddingVertical: scaleSize(3), fontSize: scaleFont(12), fontWeight: '600', overflow: 'hidden' },
    subCategoryGroup: { backgroundColor: colors.card, borderRadius: scaleSize(12), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingHorizontal: scaleSize(12), overflow: 'hidden' },
    subCategoryDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    subCategoryRow: { minHeight: scaleSize(58), flexDirection: 'row', alignItems: 'center', gap: scaleSize(10) },
    subCategoryIcon: { width: scaleSize(36), height: scaleSize(36), borderRadius: scaleSize(10), alignItems: 'center', justifyContent: 'center' },
    subCategoryInfo: { flex: 1, minWidth: 0 },
    subCategoryName: { color: colors.text, fontSize: scaleFont(14), fontWeight: '500' },
    subCategoryMeta: { marginTop: scaleSize(3), fontSize: scaleFont(11) },
    detailProducts: { paddingLeft: scaleSize(46), paddingBottom: scaleSize(8) },
    detailProductRow: { minHeight: scaleSize(46), flexDirection: 'row', alignItems: 'center', gap: scaleSize(9), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    detailProductImage: { width: scaleSize(34), height: scaleSize(34), borderRadius: scaleSize(8) },
    detailProductPlaceholder: { alignItems: 'center', justifyContent: 'center' },
    detailProductInfo: { flex: 1 },
    detailProductName: { color: colors.text, fontSize: scaleFont(13), fontWeight: '500' },
    detailProductMeta: { color: colors.textMuted, fontSize: scaleFont(11), marginTop: scaleSize(2) },
    emptyProducts: { paddingVertical: scaleSize(12), color: colors.textMuted, fontSize: scaleFont(12) },
    imagePreviewOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
    imagePreview: { width: '100%', height: '80%' },
    imagePreviewClose: { position: 'absolute', zIndex: 1, top: scaleSize(24), right: scaleSize(18), width: scaleSize(44), height: scaleSize(44), alignItems: 'center', justifyContent: 'center' },
    formFieldTitle: { color: colors.text, fontSize: scaleFont(14), fontWeight: '500' },
    formFieldSub: { color: colors.textMuted, fontSize: scaleFont(12), marginTop: scaleSize(3) },
    inputRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg,
        minHeight: scaleSize(48), borderRadius: scaleSize(11), borderWidth: 1, borderColor: colors.border,
        overflow: 'hidden', marginBottom: scaleSize(10),
    },
    inputErr: { borderColor: colors.danger },
    inputIcon: {
        width: scaleSize(36), height: scaleSize(48),
        justifyContent: 'center', alignItems: 'center',
        backgroundColor: 'transparent',
    },
    input: { flex: 1, fontSize: scaleFont(14), paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(10) },
    errRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(4), marginTop: scaleSize(4), marginBottom: scaleSize(8) },
    errTxt: { fontSize: scaleFont(12), color: colors.danger, flex: 1 },
    attachBtn: { minHeight: scaleSize(68), flexDirection: 'row', alignItems: 'center', gap: scaleSize(11), borderRadius: scaleSize(12), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface2, paddingHorizontal: scaleSize(11), paddingVertical: scaleSize(8) },
    attachIcon: { width: scaleSize(44), height: scaleSize(44), borderRadius: scaleSize(11), alignItems: 'center', justifyContent: 'center' },
    attachCopy: { flex: 1 },
    attachBtnText: { color: colors.text, fontSize: scaleFont(14), fontWeight: '500' },
    attachSub: { color: colors.textMuted, fontSize: scaleFont(11), marginTop: scaleSize(3) },
    selectedImageRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12) },
    imageActions: { flex: 1, gap: scaleSize(5) },
    imageActionButton: { minHeight: scaleSize(34), flexDirection: 'row', alignItems: 'center', gap: scaleSize(7) },
    imageActionText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '500' },
    attachImage: { width: scaleSize(64), height: scaleSize(64), borderRadius: scaleSize(10), backgroundColor: colors.surface2 },
    switchRow: { minHeight: scaleSize(58), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: scaleSize(4), paddingTop: scaleSize(8), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    switchLeft: { flex: 1 },
    pickerBtn: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(13),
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
    radioOuter: {
        width: scaleSize(20), height: scaleSize(20), borderRadius: scaleSize(10),
        borderWidth: 2, borderColor: colors.border,
        justifyContent: 'center', alignItems: 'center',
    },
    radioInner: { width: scaleSize(10), height: scaleSize(10), borderRadius: scaleSize(5) },
    submitBtn: { minHeight: scaleSize(50), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaleSize(8), borderRadius: scaleSize(12), paddingHorizontal: scaleSize(14) },
    submitText: { color: '#fff', fontSize: scaleFont(15), fontWeight: '600' },
});

export default CategoryFormScreen;
