import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Platform, Image, KeyboardAvoidingView, Linking, Modal } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { createSale, updateSale, getSaleById } from '../../services/saleService';
import { getUsers } from '../../services/userService';
import { getProducts } from '../../services/productService';
import { buildSaleProductTabs } from './saleProductTabs';
import { getCustomers } from '../../services/customerService';
import { getBornes } from '../../services/borneService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import DatePickerField from '../../components/DatePickerField'
import Header from '../../components/Header';
import FormLabel from '../../components/FormLabel';
import ImagePickerModal from '../../components/ImagePickerModal';
import AuthenticatedImage from '../../components/AuthenticatedImage';
import { openProtectedAttachment } from '../../services/protectedMedia';
import FormSkeleton from '../../components/FormSkeleton';
import AppMessageModal from '../../components/AppMessageModal';
import { BASE_URL } from '../../constants';

const STEPS = [
    { key: 'shift',    label: 'Shift',    icon: 'calendar-text' },
    { key: 'products', label: 'Produits', icon: 'package-variant' },
    { key: 'tpe',      label: 'TPE',      icon: 'credit-card' },
    { key: 'credits',  label: 'Crédits',  icon: 'bank' },
    { key: 'confirm',  label: 'Confirmer', icon: 'check-circle' },
];

const SaleFormScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { colors, isTablet } = useAppTheme();
    const { mode = 'create', saleId = null } = route.params || {};
    const isEdit = mode === 'edit' && !!saleId;
    const isView = mode === 'view' && !!saleId;
    const scrollRef = useRef(null);
    const submittingRef = useRef(false);
    const historicalCounters = useRef({});
    const [uploadProgress, setUploadProgress] = useState(null);

    const [step, setStep] = useState(0);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [users, setUsers] = useState([]);
    const [allProducts, setAllProducts] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [bornes, setBornes] = useState([]);

    const [dateDebut, setDateDebut] = useState(new Date().toISOString().split('T')[0]);
    const [dateFin, setDateFin] = useState(new Date().toISOString().split('T')[0]);
    const [selectedUserIds, setSelectedUserIds] = useState([]);
    const [productData, setProductData] = useState({});
    const [nbVentesTPE, setNbVentesTPE] = useState('');
    const [carteStation, setCarteStation] = useState('');
    const [paiementTPE, setPaiementTPE] = useState('');
    const [carteTaqati, setCarteTaqati] = useState('');
    const [tpeAttachments, setTpeAttachments] = useState([]);
    const [credits, setCredits] = useState([]);
    const [errors, setErrors] = useState({});
    const [imageModal, setImageModal] = useState(null);
    const [activeProductIdx, setActiveProductIdx] = useState(0);
    const [userSearch, setUserSearch] = useState('');
    const [openClientDropdown, setOpenClientDropdown] = useState(null);
    const [attachmentPreview, setAttachmentPreview] = useState(null);
    const [messageModal, setMessageModal] = useState({ visible: false, title: '', message: '', type: 'error' });

    const showMessage = (title, message, type = 'error') => {
        setMessageModal({ visible: true, title, message: message || 'Une erreur est survenue.', type });
    };

    useEffect(() => navigation.addListener('beforeRemove', event => {
        if (submittingRef.current) event.preventDefault();
    }), [navigation]);

    useEffect(() => {
        (async () => {
            try {
                const [u, p, c, b, sale] = await Promise.all([
                    getUsers(navigation),
                    getProducts(navigation),
                    getCustomers(),
                    getBornes(),
                    saleId ? getSaleById(saleId, navigation) : Promise.resolve(null),
                ]);
                setUsers(Array.isArray(u) ? u : Array.isArray(u?.users) ? u.users : []);
                setAllProducts(Array.isArray(p) ? p : []);
                setCustomers(Array.isArray(c) ? c : []);
                setBornes(Array.isArray(b) ? b : []);
                if (sale) hydrateSale(sale);
            } catch (e) {
                showMessage('Erreur', e.message || 'Impossible de charger la vente.');
            } finally {
                setLoading(false);
            }
        })();
    }, [saleId, navigation]);

    useEffect(() => {
        if (loading || isEdit || isView || allProducts.length === 0 || bornes.length === 0) return;
        setProductData(prev => {
            let changed = false;
            const next = { ...prev };

            allProducts
                .filter(product => product?.borne_active && product.active !== false && product.active !== 0)
                .forEach(product => {
                    const currentProduct = next[product.id] || {};
                    const nextBornes = { ...(currentProduct.bornes || {}) };

                    getProductBornes(product).forEach(borne => {
                        const currentBorne = nextBornes[borne.id] || {};
                        if (currentBorne.quantity === undefined || currentBorne.quantity === null || String(currentBorne.quantity) === '') {
                            nextBornes[borne.id] = { ...currentBorne, quantity: String(getBorneBefore(borne)) };
                            changed = true;
                        }
                    });

                    next[product.id] = { ...currentProduct, bornes: nextBornes };
                });

            return changed ? next : prev;
        });
    }, [loading, isEdit, isView, allProducts, bornes]);

    const toggleUser = (id) => {
        if (isView) return;
        setSelectedUserIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const setProductQty = (productId, quantity) => {
        if (isView) return;
        setProductData(prev => ({ ...prev, [productId]: { ...prev[productId], quantity } }));
    };

    const setBorneQty = (productId, borneId, quantity) => {
        if (isView) return;
        const borne = getProductBornes(allProducts.find(p => p.id === productId)).find(b => b.id === borneId);
        const before = getBorneBefore(borne);
        const after = parseNumber(quantity);
        setErrors(prev => ({ ...prev, [`borne_${productId}_${borneId}`]:
            after === null ? 'Compteur requis et numérique' : after < before ? `La valeur Après doit être >= ${before}` : null }));
        setProductData(prev => {
            const p = prev[productId] || {};
            return { ...prev, [productId]: { ...p, bornes: { ...p.bornes, [borneId]: { ...(p.bornes?.[borneId] || {}), quantity } } } };
        });
    };

    const parseNumber = (value) => {
        const normalized = String(value ?? '').trim().replace(',', '.');
        if (!/^\d+(?:\.\d*)?$/.test(normalized)) return null;
        const n = Number(normalized);
        return Number.isFinite(n) ? n : null;
    };

    const totalTPE = (parseNumber(carteStation) || 0) + (parseNumber(paiementTPE) || 0) + (parseNumber(carteTaqati) || 0);

    const getBorneBefore = (borne) => historicalCounters.current[borne?.id] ?? parseNumber(borne?.litre) ?? 0;

    const getBorneQtyValue = (borneData, borne) => {
        if (borneData?.quantity !== undefined && borneData?.quantity !== null) {
            return String(borneData.quantity);
        }
        return String(getBorneBefore(borne));
    };

    const getProductBornes = (product) => {
        const relatedBornes = Array.isArray(product?.bornes) ? product.bornes : [];
        if (relatedBornes.length === 0) return [];
        return relatedBornes.map(rb => bornes.find(b => String(b.id) === String(rb.id)) || rb);
    };

    const normalizeBorneQty = (productId, borneId, borne) => {
        if (isView) return;
        // Preserve the entered value so the user can correct it explicitly.
        setBorneQty(productId, borneId, productData?.[productId]?.bornes?.[borneId]?.quantity ?? String(getBorneBefore(borne)));
    };

    const setBorneImage = (productId, borneId, image) => {
        if (isView) return;
        setProductData(prev => {
            const p = prev[productId] || {};
            return { ...prev, [productId]: { ...p, bornes: { ...p.bornes, [borneId]: { ...(p.bornes?.[borneId] || {}), image } } } };
        });
    };

    const pickImage = useCallback(async (source) => {
        if (!imageModal || isView) return;
        const { type, productId, borneId, creditIdx } = imageModal;
        setImageModal(null);

        try {
            let result;
            if (source === 'camera') {
                await ImagePicker.requestCameraPermissionsAsync();
                result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4, 3], quality: 0.7 });
            } else {
                await ImagePicker.requestMediaLibraryPermissionsAsync();
                result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [4, 3], quality: 0.7 });
            }
            if (result?.canceled || !result?.assets?.[0]) return;
            const asset = result.assets[0];
            const file = { uri: asset.uri, name: asset.fileName || `file_${Date.now()}.jpg`, type: asset.mimeType || 'image/jpeg' };

            if (type === 'borne' && productId && borneId) {
                setBorneImage(productId, borneId, file);
            } else if (type === 'tpe') {
                setTpeAttachments(prev => [...prev, file]);
            } else if (type === 'credit' && creditIdx !== undefined) {
                setCredits(prev => prev.map((c, i) => i === creditIdx ? { ...c, attachment: file } : c));
            }
        } catch (e) { showMessage('Erreur', "Impossible d'accéder à la source d'image"); }
    }, [imageModal]);

    const removeTpeAttachment = (index) => {
        if (isView) return;
        setTpeAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const updateCredit = (index, field, value) => {
        if (isView) return;
        setCredits(prev => prev.map((c, i) => i === index ? { ...c, [field]: value } : c));
        if (field === 'client') setOpenClientDropdown(null);
    };

    const addCredit = () => {
        if (isView) return;
        setCredits(prev => [...prev, { client: '', montant: '', attachment: null }]);
    };

    const removeCredit = (index) => {
        if (isView) return;
        setOpenClientDropdown(prev => prev === index ? null : prev);
        setCredits(prev => prev.filter((_, i) => i !== index));
    };

    const getSelectedCustomer = (customerId) => customers.find(cust => String(cust.id) === String(customerId));

    const getAttachmentUrl = (file) => {
        const raw = typeof file === 'string' ? file : (file?.uri || file?.url || file?.path || file?.existingImage || file?.image || null);
        if (!raw) return null;
        if (/^https?:\/\//i.test(raw) || raw.startsWith('file://') || raw.startsWith('content://')) return raw;
        return `${BASE_URL}${raw.startsWith('/') ? '' : '/'}${raw}`;
    };

    const getSaleProductAttachment = (saleProduct) => {
        if (!saleProduct) return null;
        return saleProduct.image
            || saleProduct.piece_jointe
            || saleProduct.pieceJointe
            || saleProduct.attachment
            || saleProduct.file
            || saleProduct.photo
            || saleProduct.media?.image
            || null;
    };

    const getAttachmentName = (file) => {
        const raw = typeof file === 'string' ? file : (file?.name || file?.fileName || file?.url || file?.path || file?.existingImage || file?.image || file?.uri || '');
        const cleaned = String(raw).split('?')[0].split('#')[0];
        return cleaned.split('/').filter(Boolean).pop() || 'Piece jointe';
    };

    const isPdfAttachment = (file, url) => {
        const type = String(file?.type || file?.mimeType || '').toLowerCase();
        return type.includes('pdf') || /\.pdf($|\?)/i.test(String(url)) || /\.pdf$/i.test(getAttachmentName(file));
    };

    const openAttachment = (file) => {
        const url = getAttachmentUrl(file);
        if (!url) {
            showMessage('Piece jointe', 'Aucun fichier a visualiser', 'info');
            return;
        }
        setAttachmentPreview({
            url,
            name: getAttachmentName(file),
            isPdf: isPdfAttachment(file, url),
        });
    };

    const openAttachmentExternal = async () => {
        if (!attachmentPreview?.url) return;
        try {
            await openProtectedAttachment(attachmentPreview.url);
        } catch (e) {
            showMessage('Erreur', "Impossible d'ouvrir la piece jointe");
        }
    };

    const hydrateSale = (sale) => {
        const shift = sale.shift || {};
        const productSales = sale.product_sales || sale.productSales || [];
        const saleCredits = sale.credits || [];
        const tpe = Array.isArray(sale.tpe) ? sale.tpe[0] : sale.tpe;

        if (shift.date_debut) setDateDebut(String(shift.date_debut).slice(0, 10));
        if (shift.date_fin) setDateFin(String(shift.date_fin).slice(0, 10));
        setSelectedUserIds((shift.users || []).map(u => u.id));

        const nextProductData = {};
        productSales.forEach(ps => {
            const productId = ps.product_id || ps.product?.id;
            if (!productId) return;
            const current = nextProductData[productId] || {};
            current.price = ps.price_per_unit ?? ps.product?.sale_price;
            if (ps.borne_id) {
                historicalCounters.current[ps.borne_id] = parseNumber(ps.litre_before) ??
                    ((parseNumber(ps.litre_after) ?? 0) - (parseNumber(ps.quantity) ?? 0));
                current.bornes = {
                    ...(current.bornes || {}),
                    [ps.borne_id]: {
                        quantity: String(ps.litre_after ?? ps.quantity ?? ''),
                        price: ps.price_per_unit,
                        existingImage: getSaleProductAttachment(ps),
                    },
                };
            } else {
                current.quantity = String(ps.quantity ?? '');
            }
            nextProductData[productId] = current;
        });
        setProductData(nextProductData);

        setNbVentesTPE(tpe?.nombre_vente_tpe != null ? String(tpe.nombre_vente_tpe) : '');
        const breakdownExists = tpe?.carte_station != null || tpe?.paiement_tpe != null || tpe?.carte_taqati != null;
        setCarteStation(String(tpe?.carte_station ?? 0));
        setPaiementTPE(String(tpe?.paiement_tpe ?? (breakdownExists ? 0 : tpe?.total ?? 0)));
        setCarteTaqati(String(tpe?.carte_taqati ?? 0));
        setTpeAttachments((tpe?.images || []).map((img, idx) => ({
            name: `Pièce TPE ${idx + 1}`,
            existingImage: img.image,
        })));

        setCredits(saleCredits.map(credit => ({
            id: credit.id,
            client: credit.customer_id || credit.customer?.id || '',
            montant: credit.montant != null ? String(credit.montant) : '',
            attachment: null,
            existingImage: credit.image || null,
        })));
    };

    const showValidationAlert = (validationErrors) => {
        const messages = Object.values(validationErrors).filter(Boolean);
        if (messages.length > 0) {
            showMessage('Champs à corriger', messages.map(message => `- ${message}`).join('\n'), 'warning');
        }
    };
    const validateStep = () => {
        const e = {};
        switch (step) {
            case 0:
                if (!dateDebut) e.dateDebut = 'Date début requise';
                if (!dateFin) e.dateFin = 'Date fin requise';
                if (dateDebut && dateFin && dateDebut > dateFin) e.dateFin = 'Doit être >= date début';
                if (selectedUserIds.length === 0) e.users = 'Sélectionner au moins un pompiste';
                break;
            case 1:
                let hasAny = false;
                allProducts.forEach(p => {
                    const pd = productData[p.id] || {};
                    const qty = parseNumber(pd.quantity) || 0;
                    let hasEntry = qty > 0;
                    if (p.borne_active) {
                        getProductBornes(p).forEach(borne => {
                            const bd = pd.bornes?.[borne.id] || {};
                            const after = parseNumber(getBorneQtyValue(bd, borne));
                            const before = getBorneBefore(borne);
                            if (after !== null && after > 0) hasEntry = true;
                            if (after === null || after < before) {
                                e[`borne_${p.id}_${borne.id}`] = `La valeur Apres doit etre >= ${before}`;
                            }
                        });
                    }
                    if (hasEntry) hasAny = true;
                });
                if (!hasAny) e.products = 'Renseigner au moins un produit ou une borne';
                break;
            case 2:
                const tpe = parseInt(nbVentesTPE) || 0;
                if (tpe < 0) e.nbVentesTPE = 'Nombre invalide';
                if ([carteStation, paiementTPE, carteTaqati].some(value => value !== '' && parseNumber(value) === null)) e.totalTPE = 'Montants invalides';
                if ([carteStation, paiementTPE, carteTaqati].some(value => (parseNumber(value) ?? 0) < 0)) e.totalTPE = 'Montant invalide';
                if (tpe > 0 && totalTPE <= 0) e.totalTPE = 'Montant TPE requis';
                break;
            case 3:
                credits.forEach((c, i) => {
                    if (!c.client) e[`credit_${i}_client`] = 'Client requis';
                    if (!c.montant || parseFloat(c.montant) <= 0) e[`credit_${i}_montant`] = 'Montant requis';
                });
                break;
        }
        setErrors(e);
        if (Object.keys(e).length > 0) {
            showValidationAlert(e);
            return false;
        }
        return true;
    };

    const buildSaleProductsPayload = () => {
        return allProducts
            .filter(product => product.active !== false && product.active !== 0 || productData[product.id])
            .map(product => {
                const pd = productData[product.id] || {};
                const bornesPayload = product?.borne_active
                    ? getProductBornes(product)
                        .map(borne => {
                            const bd = pd.bornes?.[borne.id] || {};
                            return {
                                id: borne.id,
                                quantity: parseNumber(getBorneQtyValue(bd, borne)),
                                image: bd.image,
                            };
                        })
                        .filter(borne => Number.isFinite(borne.quantity) && borne.quantity >= 0)
                    : [];

                return {
                    id: product.id,
                    quantity: pd.quantity ? parseNumber(pd.quantity) : undefined,
                    bornes: bornesPayload,
                };
            })
            .filter(product => product.quantity || product.bornes.length > 0);
    };

    const nextStep = () => {
        if (isView) { setStep(s => Math.min(s + 1, STEPS.length - 1)); return; }
        if (!validateStep()) return;
        setErrors({});
        setStep(s => Math.min(s + 1, STEPS.length - 1));
    };

    const prevStep = () => {
        setErrors({});
        setStep(s => Math.max(s - 1, 0));
    };

    const handleSubmit = async () => {
        if (isView || submittingRef.current) return;
        const productErrors = {};
        allProducts.forEach(product => {
            if (!product?.borne_active) return;
            const pd = productData[product.id] || {};
            getProductBornes(product).forEach(borne => {
                const bd = pd.bornes?.[borne.id] || {};
                const after = parseNumber(getBorneQtyValue(bd, borne));
                const before = getBorneBefore(borne);
                if (after === null || after < before) {
                    productErrors[`borne_${product.id}_${borne.id}`] = `La valeur Apres doit etre >= ${before}`;
                }
            });
        });
        if (Object.keys(productErrors).length > 0) {
            setErrors(productErrors);
            setStep(1);
            showValidationAlert(productErrors);
            return;
        }
        submittingRef.current = true;
        setSubmitting(true);
        setUploadProgress(null);
        const onUploadProgress = event => {
            setUploadProgress(event.total > 0 ? Math.min(100, Math.round(event.loaded * 100 / event.total)) : null);
        };
        try {
            const payload = {
                dateDebut, dateFin,
                userIds: selectedUserIds,
                nbVentesTPE: parseInt(nbVentesTPE) || 0,
                total: totalTPE,
                carteStation: parseNumber(carteStation) || 0,
                paiementTPE: parseNumber(paiementTPE) || 0,
                carteTaqati: parseNumber(carteTaqati) || 0,
                tpeAttachments,
                nbCredits: credits.length,
                credits: credits.map(c => ({
                    id: c.id,
                    client: c.client,
                    montant: parseNumber(c.montant),
                    attachment: c.attachment,
                })),
                products: buildSaleProductsPayload(),
            };
            if (isEdit) {
                await updateSale(saleId, payload, navigation, onUploadProgress);
            } else {
                await createSale(payload, navigation, onUploadProgress);
            }
            submittingRef.current = false;
            navigation.goBack();
        } catch (e) {
            showMessage(e.validationErrors ? 'Erreur de validation' : 'Enregistrement non confirmé',
                (e.message || 'Une erreur est survenue') + '\n\nVotre saisie et vos pièces jointes sont conservées sur cet écran.' +
                (!e.status ? '\nVérifiez la liste des ventes avant de réessayer : le serveur peut avoir reçu la demande.' : ''),
                e.validationErrors ? 'warning' : 'error');
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet);

    if (loading) {
        return (
            <SafeAreaView style={s.container}>
                <Header title={isEdit ? 'Modifier vente' : isView ? 'Détail vente' : 'Nouvelle vente'} showBackButton />
                <FormSkeleton />
            </SafeAreaView>
        );
    }

    const renderStepIndicator = () => (
        <View style={s.stepperWrap}>
            <View style={s.stepperMeta}>
                <Text style={s.stepperCurrent}>{STEPS[step]?.label}</Text>
                <Text style={s.stepperCount}>Étape {step + 1} sur {STEPS.length}</Text>
            </View>
            <View style={s.stepsBar}>
            {STEPS.map((st, i) => {
                const done = i < step;
                const active = i === step;
                return (
                    <TouchableOpacity key={st.key} style={s.stepBtn} onPress={() => { if (isView || i < step) setStep(i); }} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`${st.label}, étape ${i + 1}${active ? ', active' : done ? ', terminée' : ''}`}>
                        <View style={[s.stepDot, done && s.stepDotDone, active && s.stepDotActive]}>
                            {done ? <Ionicons name="checkmark" size={scaleSize(13)} color="#fff" /> : <Text style={[s.stepNum, active && { color: '#fff' }]}>{i + 1}</Text>}
                        </View>
                        <Text style={[s.stepLabel, (done || active) && { color: colors.primary, fontWeight: '700' }]}>{st.label}</Text>
                    </TouchableOpacity>
                );
            })}
            </View>
            <View style={s.progressBarBg}><View style={[s.progressBarFill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} /></View>
        </View>
    );

    const renderNavigation = (stepIdx) => (
            <View style={s.navRow}>
            {stepIdx > 0 ? (
                <TouchableOpacity style={s.navBtnBack} onPress={prevStep} activeOpacity={0.7}>
                    <Ionicons name="arrow-back" size={scaleSize(16)} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontWeight: '600', fontSize: scaleFont(13) }}>Retour</Text>
                </TouchableOpacity>
            ) : (
                <TouchableOpacity style={s.navBtnBack} onPress={() => navigation.goBack()} activeOpacity={0.7}>
                    <Ionicons name="arrow-back" size={scaleSize(16)} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontWeight: '600', fontSize: scaleFont(13) }}>Retour</Text>
                </TouchableOpacity>
            )}
            <View style={{ flex: 1 }} />
            {stepIdx < STEPS.length - 1 && (
                <TouchableOpacity style={s.navBtnNext} onPress={nextStep} activeOpacity={0.8}>
                    <Text style={s.navBtnNextTxt}>Suivant</Text>
                    <Ionicons name="arrow-forward" size={scaleSize(16)} color="#fff" />
                </TouchableOpacity>
            )}
            {!isView && stepIdx === STEPS.length - 1 && (
                <TouchableOpacity style={s.navBtnNext} onPress={handleSubmit} disabled={submitting} activeOpacity={0.8}>
                    {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="checkmark-circle" size={scaleSize(18)} color="#fff" />}
                    <Text style={s.navBtnNextTxt}>{submitting ? 'Enregistrement…' : isEdit ? 'Enregistrer la vente' : 'Confirmer la vente'}</Text>
                </TouchableOpacity>
            )}
        </View>
    );

    /* ── Step 0: Shift ───────────────────────────────────── */
    const renderShift = () => (
        <>
            <View style={s.card}>
                <View style={s.cardHeader}>
                    <MaterialCommunityIcons name="calendar-text" size={scaleSize(18)} color={colors.primary} />
                <Text style={s.cardTitle}>Période de vente</Text>
                </View>
                <View style={s.formRow}>
                    <View style={s.halfField}>
                        <FormLabel label="Date début *" error={errors.dateDebut} />
                        <DatePickerField value={dateDebut} onChange={isView ? undefined : v => { setDateDebut(v); if (errors.dateDebut) setErrors(p => ({ ...p, dateDebut: null })); }} readOnly={isView} />
                    </View>
                    <View style={s.halfField}>
                        <FormLabel label="Date fin *" error={errors.dateFin} />
                        <DatePickerField value={dateFin} onChange={isView ? undefined : v => { setDateFin(v); if (errors.dateFin) setErrors(p => ({ ...p, dateFin: null })); }} readOnly={isView} />
                    </View>
                </View>
            </View>

            <View style={s.card}>
                <View style={s.cardHeader}>
                    <Ionicons name="people-outline" size={scaleSize(18)} color={colors.primary} />
                    <Text style={s.cardTitle}>Pompiste(s)</Text>
                </View>
                {isView ? (
                    <View style={s.readOnlyUsersWrap}>
                        <View style={s.readOnlyHint}>
                            <Ionicons name="lock-closed-outline" size={scaleSize(13)} color={colors.primary} />
                            <Text style={s.readOnlyHintText}>Lecture seule</Text>
                        </View>

                        {users.filter(u => selectedUserIds.includes(u.id)).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base' })).map(u => (
                            <View key={u.id} style={s.readOnlyUserRow}>
                                <View style={s.readOnlyAvatar}>
                                    <Text style={s.readOnlyAvatarText}>{(u.name || 'P').charAt(0).toUpperCase()}</Text>
                                </View>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text style={s.readOnlyUserName} numberOfLines={1}>{u.name}</Text>
                                    {u.email ? <Text style={s.readOnlyUserSub} numberOfLines={1}>{u.email}</Text> : null}
                                </View>
                                <Ionicons name="checkmark-circle" size={scaleSize(18)} color={colors.success} />
                            </View>
                        ))}
                    </View>
                ) : (
                    <>
                        <FormLabel label="Sélectionner les pompistes *" error={errors.users} />
                        <View style={s.userSearchWrap}>
                            <Ionicons name="search-outline" size={scaleSize(17)} color={colors.textMuted} />
                            <TextInput value={userSearch} onChangeText={setUserSearch} placeholder="Rechercher un pompiste" placeholderTextColor={colors.textMuted} style={s.userSearchInput} />
                            {userSearch ? <TouchableOpacity onPress={() => setUserSearch('')}><Ionicons name="close-circle" size={scaleSize(17)} color={colors.textMuted} /></TouchableOpacity> : null}
                        </View>
                        {users.filter(u => String(u.name || '').toLocaleLowerCase().includes(userSearch.trim().toLocaleLowerCase()))
                            .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base' })).map(u => {
                            const sel = selectedUserIds.includes(u.id);
                            return (
                                <TouchableOpacity key={u.id} style={[s.checkRow, sel && s.checkRowSel]} onPress={() => toggleUser(u.id)} activeOpacity={0.7}>
                                    <View style={[s.checkBox, sel && s.checkBoxSel]}>
                                        {sel && <Ionicons name="checkmark" size={scaleSize(12)} color="#fff" />}
                                    </View>
                                    <View style={s.checkInfo}>
                                        <Text style={[s.checkLabel, sel && { fontWeight: '700' }]}>{u.name}</Text>
                                        <Text style={s.checkSub}>{u.email}</Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </>
                )}
            </View>
        </>
    );

    /* ── Step 1: Products ────────────────────────────────── */
    const renderProducts = () => {
        const visibleProducts = isView
            ? allProducts.filter(p => productData[p.id]).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true }))
            : allProducts.filter(p => p.active !== false && p.active !== 0);
        const productTabs = buildSaleProductTabs(visibleProducts);
        const safeProductIdx = Math.min(activeProductIdx, Math.max(productTabs.length - 1, 0));
        const activeTab = productTabs[safeProductIdx];
        const activeProducts = activeTab?.products || [];
        const activeProduct = activeProducts[0];
        const getProductAmount = product => {
            const data = productData[product.id] || {};
            const quantity = parseNumber(data.quantity) || 0;
            const unitPrice = Number(data.price ?? product.sale_price) || 0;
            const counterAmount = Object.entries(data.bornes || {}).reduce((sum, [borneId, borneData]) => {
                const borne = bornes.find(item => String(item.id) === String(borneId));
                return sum + soldLitres(borneId, borneData) * (Number(borneData.price ?? unitPrice) || 0);
            }, 0);
            return quantity * unitPrice + counterAmount;
        };
        const allSalesAmount = visibleProducts.reduce((sum, product) => sum + getProductAmount(product), 0);
        const activeSalesAmount = activeProducts.reduce((sum, product) => sum + getProductAmount(product), 0);
        const prodProgress = isView
            ? (allSalesAmount > 0 ? Math.min(100, (activeSalesAmount / allSalesAmount) * 100) : 0)
            : (productTabs.length > 0 ? ((safeProductIdx + 1) / productTabs.length) * 100 : 0);
        const activeProductImageUrl = getAttachmentUrl(activeProduct?.image);
        const pd = activeProduct ? (productData[activeProduct.id] || {}) : {};
        const relatedBornes = getProductBornes(activeProduct);
        const relatedBorneIds = new Set(relatedBornes.map(b => String(b.id)));
        const soldBorneIds = new Set(Object.keys(pd.bornes || {}));
        const soldBornes = isView ? bornes.filter(b => soldBorneIds.has(String(b.id))) : [];
        const productBornes = isView
            ? [
                ...relatedBornes.filter(b => soldBorneIds.has(String(b.id))),
                ...soldBornes.filter(b => !relatedBorneIds.has(String(b.id))),
            ]
            : relatedBornes;
        const isBorneProduct = !!activeProduct?.borne_active;
        return (
            <View style={s.card}>
                <View style={s.cardHeader}>
                    <MaterialCommunityIcons name="package-variant" size={scaleSize(18)} color={colors.primary} />
                    <Text style={s.cardTitle}>Produits</Text>
                </View>
                {errors.products ? <Text style={s.errTxt}>{errors.products}</Text> : null}

                {visibleProducts.length > 0 ? (
                    <>
                        <View style={s.progressBarBg}>
                            <View style={[s.progressBarFill, { width: `${prodProgress}%` }]} />
                        </View>

                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.productTabs}>
                            {productTabs.map((tab, i) => {
                                const hasData = tab.products.some(p => {
                                    const d = productData[p.id] || {};
                                    return !!((d.quantity && parseFloat(d.quantity) > 0) || (d.bornes && Object.values(d.bornes).some(b => parseFloat(b?.quantity) > 0)));
                                });
                                return (
                                    <TouchableOpacity key={tab.key}
                                        style={[s.productTab, safeProductIdx === i && s.productTabActive, hasData && !(safeProductIdx === i) && s.productTabDone]}
                                        onPress={() => setActiveProductIdx(i)} disabled={false}>
                                        {tab.products.length === 1 && getAttachmentUrl(tab.products[0].image) ? (
                                            <AuthenticatedImage source={{ uri: getAttachmentUrl(tab.products[0].image) }} style={s.productTabImage} resizeMode="cover" />
                                        ) : (
                                            <MaterialCommunityIcons name={hasData ? 'check-circle' : (tab.products.length > 1 ? 'shape-outline' : (tab.products[0]?.borne_active ? 'gas-station' : 'package-variant'))} size={scaleSize(14)} color={safeProductIdx === i ? '#fff' : (hasData ? colors.success : colors.textMuted)} />
                                        )}
                                        <Text style={[s.productTabTxt, safeProductIdx === i && { color: '#fff' }, hasData && !(safeProductIdx === i) && { color: colors.success }]}>{tab.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        {isView && activeTab && (
                            <View style={s.readOnlyProductGroup}>
                                {activeProducts.map(product => {
                                    const data = productData[product.id] || {};
                                    const productBorneRows = Object.entries(data.bornes || {}).map(([borneId, borneData]) => ({
                                        borne: bornes.find(item => String(item.id) === String(borneId)) || getProductBornes(product).find(item => String(item.id) === String(borneId)),
                                        data: borneData,
                                    })).filter(row => row.borne).sort((a, b) => String(a.borne.name || '').localeCompare(String(b.borne.name || ''), 'fr', { sensitivity: 'base', numeric: true }));
                                    const quantity = parseNumber(data.quantity) || 0;
                                    return (
                                        <View key={product.id} style={s.readOnlyProductCard}>
                                            <View style={s.productDetailHeader}>
                                                {getAttachmentUrl(product.image) ? (
                                                    <TouchableOpacity style={s.productImageCompact} onPress={() => openAttachment(product.image)} activeOpacity={0.82}>
                                                        <AuthenticatedImage source={{ uri: getAttachmentUrl(product.image) }} style={s.productImage} resizeMode="cover" />
                                                    </TouchableOpacity>
                                                ) : null}
                                                <View style={{ flex: 1 }}>
                                                    {activeTab.products.length > 1 ? <Text style={s.readOnlyCategoryLabel}>{getCategoryName(product)}</Text> : null}
                                                    <Text style={s.productDetailName}>{product.name}</Text>
                                                </View>
                                                <Text style={s.readOnlyProductTotal}>{getProductAmount(product).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} MAD</Text>
                                            </View>
                                            {quantity > 0 ? <View style={s.readOnlySaleRow}>
                                                <Text style={s.summaryLabel}>Quantité vendue</Text>
                                                <Text style={s.summaryValue}>{quantity.toLocaleString('fr-FR')} {product.unit || 'unité'}</Text>
                                            </View> : null}
                                            {productBorneRows.map(({ borne, data: borneData }) => {
                                                const attachment = borneData.existingImage || borneData.image;
                                                return (
                                                    <View key={borne.id}>
                                                        <View style={s.readOnlySaleRow}>
                                                            <Text style={s.summaryLabel}>{borne.name} · {getBorneBefore(borne).toLocaleString('fr-FR')} → {(parseNumber(borneData.quantity) ?? getBorneBefore(borne)).toLocaleString('fr-FR')} L</Text>
                                                            <Text style={s.summaryValue}>{soldLitres(borne.id, borneData).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} L</Text>
                                                        </View>
                                                        {attachment ? <TouchableOpacity style={s.readOnlyAttachment} onPress={() => openAttachment(attachment)} activeOpacity={0.78}>
                                                            <Ionicons name="image-outline" size={scaleSize(14)} color={colors.primary} />
                                                            <Text style={s.readOnlyAttachmentText}>Consulter le justificatif</Text>
                                                        </TouchableOpacity> : null}
                                                    </View>
                                                );
                                            })}
                                        </View>
                                    );
                                })}
                            </View>
                        )}

                        {!isView && activeTab?.kind === 'category' && (
                            <View style={s.productDetail}>
                                <View style={s.productDetailHeader}>
                                    <Text style={s.productDetailName}>{activeTab.label}</Text>
                                    <Text style={{ color: colors.textMuted, fontSize: scaleFont(11) }}>{activeProducts.length} produit{activeProducts.length > 1 ? 's' : ''}</Text>
                                </View>
                                {activeProducts.map(product => {
                                    const data = productData[product.id] || {};
                                    return (
                                        <View key={product.id} style={[s.readOnlyProductCard, { marginTop: scaleSize(10) }]}>
                                            <View style={s.productDetailHeader}>
                                                <Text style={s.productDetailName}>{product.name}</Text>
                                                <Text style={{ color: colors.textMuted, fontSize: scaleFont(11) }}>{product.sale_price} MAD / {product.unit || 'unité'}</Text>
                                            </View>
                                            <View style={{ marginTop: scaleSize(10) }}>
                                                <FormLabel label="Quantité vendue" error={errors[`product_${product.id}`]} />
                                                <TextInput
                                                    style={s.input}
                                                    value={data.quantity || ''}
                                                    editable
                                                    onChangeText={value => setProductQty(product.id, value)}
                                                    placeholder="0"
                                                    keyboardType="decimal-pad"
                                                    placeholderTextColor={colors.textMuted}
                                                />
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        )}

                        {activeProduct && !isView && activeTab?.kind === 'product' && (
                        <View style={s.productDetail}>
                            <View style={s.productHeadingRow}>
                                {activeProductImageUrl ? (
                                    <TouchableOpacity style={s.productImageCompact} onPress={() => openAttachment(activeProduct.image)} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel={`Consulter l'image de ${activeProduct.name}`}>
                                        <AuthenticatedImage source={{ uri: activeProductImageUrl }} style={s.productImage} resizeMode="cover" />
                                        <View style={s.productImageExpand}><Ionicons name="expand-outline" size={scaleSize(13)} color="#fff" /></View>
                                    </TouchableOpacity>
                                ) : null}
                                <View style={s.productDetailHeader}>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text style={s.productDetailName} numberOfLines={1}>{activeProduct.name}</Text>
                                        <Text style={{ fontSize: scaleFont(11), color: colors.textMuted }}>{activeProduct.sale_price} MAD / unité</Text>
                                    </View>
                                    <View style={s.productNavArrows}>
                                        {safeProductIdx > 0 && (
                                            <TouchableOpacity onPress={() => setActiveProductIdx(i => i - 1)} style={s.navArrow}>
                                                <Ionicons name="chevron-back" size={scaleSize(18)} color={colors.primary} />
                                            </TouchableOpacity>
                                        )}
                                        {safeProductIdx < productTabs.length - 1 && (
                                            <TouchableOpacity onPress={() => setActiveProductIdx(i => i + 1)} style={s.navArrow}>
                                                <Ionicons name="chevron-forward" size={scaleSize(18)} color={colors.primary} />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>
                            </View>

                                {!isBorneProduct ? (
                                    <View style={{ marginTop: scaleSize(10) }}>
                                        <FormLabel label="Quantité vendue" />
                                        <TextInput style={s.input} value={pd.quantity || ''} editable={!isView} onChangeText={v => setProductQty(activeProduct.id, v)} placeholder="0" keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} />
                                    </View>
                                ) : null}

                                {isBorneProduct ? (
                                    <>
                                        <View style={{ marginTop: scaleSize(10) }}>
                                            <FormLabel label="Quantité (hors borne)" />
                                            <TextInput style={s.input} value={pd.quantity || ''} editable={!isView} onChangeText={v => setProductQty(activeProduct.id, v)} placeholder="0" keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} />
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleSize(4), marginTop: scaleSize(14), marginBottom: scaleSize(6) }}>
                                            <MaterialCommunityIcons name="gas-station" size={scaleSize(13)} color={colors.primary} />
                                            <Text style={{ fontSize: scaleFont(12), fontWeight: '700', color: colors.text }}>Bornes associées</Text>
                                        </View>
                                        {productBornes.length > 0 ? (
                                        <View style={s.borneList}>
                                        {productBornes.map((b, borneIndex) => {
                                            const bd = pd.bornes?.[b.id] || {};
                                            const qty = getBorneQtyValue(bd, b);
                                            const borneError = errors[`borne_${activeProduct.id}_${b.id}`];
                                            const borneImage = bd.image || bd.existingImage;
                                            const borneImageUrl = getAttachmentUrl(borneImage);
                                            return (
                                                <View key={b.id} style={[s.borneRow, borneIndex < productBornes.length - 1 && s.borneRowDivider, !!qty && parseFloat(qty) > 0 && s.borneRowActive]}>
                                                    <View style={s.borneMainRow}>
                                                        <View style={s.borneInfo}>
                                                            <Text style={{ fontSize: scaleFont(13), color: colors.text, fontWeight: !!qty && parseFloat(qty) > 0 ? '700' : '500' }}>{b.name}</Text>
                                                            <Text style={{ fontSize: scaleFont(11), color: colors.textMuted }}>Avant: {b.litre}L</Text>
                                                        </View>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleSize(4) }}>
                                                            <TextInput
                                                                style={[s.borneQtyInput, borneError && s.inputError]}
                                                                value={qty}
                                                                editable={!isView}
                                                                onChangeText={v => setBorneQty(activeProduct.id, b.id, v)}
                                                                onEndEditing={() => normalizeBorneQty(activeProduct.id, b.id, b)}
                                                                placeholder="Apres (L)"
                                                                keyboardType="decimal-pad"
                                                                placeholderTextColor={colors.textMuted}
                                                            />
                                                            {!isView ? (
                                                                <TouchableOpacity
                                                                    style={s.borneCameraBtn}
                                                                    onPress={() => setImageModal({ type: 'borne', productId: activeProduct.id, borneId: b.id })}
                                                                    activeOpacity={0.75}
                                                                >
                                                                    <Ionicons name={borneImageUrl ? 'image' : 'camera-outline'} size={scaleSize(18)} color={borneImageUrl ? colors.success : colors.textMuted} />
                                                                </TouchableOpacity>
                                                            ) : null}
                                                        </View>
                                                    </View>
                                                    {borneError ? <Text style={s.errTxt}>{borneError}</Text> : null}
                                                    {borneImageUrl ? (
                                                        <TouchableOpacity style={s.borneAttachmentRow} onPress={() => openAttachment(borneImage)} activeOpacity={0.78}>
                                                            <AuthenticatedImage source={{ uri: borneImageUrl }} style={s.borneImageThumb} resizeMode="cover" />
                                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                                <Text style={s.borneAttachmentTitle}>Pièce jointe</Text>
                                                                <Text style={s.borneAttachmentSub} numberOfLines={1}>Photo liée à cette borne</Text>
                                                            </View>
                                                            <View style={s.borneAttachmentAction}>
                                                                <Ionicons name="eye-outline" size={scaleSize(13)} color={colors.primary} />
                                                                <Text style={s.borneAttachmentActionText}>Consulter</Text>
                                                            </View>
                                                        </TouchableOpacity>
                                                    ) : null}
                                                </View>
                                            );
                                        })}
                                        </View>
                                        ) : (
                                            <Text style={{ fontSize: scaleFont(12), color: colors.textMuted, marginTop: scaleSize(6) }}>Aucune borne liée à ce produit</Text>
                                        )}
                                    </>
                                ) : null}
                            </View>
                        )}

                        <View style={s.productCounter}>
                            {productTabs.map((tab, i) => (
                                <View key={tab.key} style={[s.dot, safeProductIdx === i && s.dotActive, tab.products.some(product => {
                                    const data = productData[product.id] || {};
                                    return (data.quantity && parseFloat(data.quantity) > 0) || (data.bornes && Object.values(data.bornes).some(b => parseFloat(b?.quantity) > 0));
                                }) && s.dotDone]} />
                            ))}
                        </View>
                    </>
                ) : null}
            </View>
        );
    };

    /* ── Step 2: TPE ─────────────────────────────────────── */
    const renderTPE = () => (
        <View style={s.card}>
            <View style={s.cardHeader}>
                <MaterialCommunityIcons name="credit-card" size={scaleSize(18)} color={colors.primary} />
                <Text style={s.cardTitle}>Paiements TPE</Text>
            </View>
            <View style={s.formRow}>
                <View style={s.halfField}>
                    <FormLabel label="Nb ventes TPE" error={errors.nbVentesTPE} />
                    <TextInput style={s.input} value={nbVentesTPE} editable={!isView} onChangeText={isView ? undefined : setNbVentesTPE} placeholder="0" keyboardType="number-pad" placeholderTextColor={colors.textMuted} />
                </View>
                <View style={s.halfField}>
                    <FormLabel label="Total calculé" error={errors.totalTPE} />
                    <View style={[s.input, s.readOnlyTotal]}><Text style={s.readOnlyTotalText}>{totalTPE.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD</Text><Ionicons name="lock-closed-outline" size={scaleSize(15)} color={colors.textMuted} /></View>
                </View>
            </View>
            <View style={[s.formRow, { flexWrap: 'wrap' }]}>
                {[
                    ['Carte Station (CS)', carteStation, setCarteStation],
                    ['Paiement TPE', paiementTPE, setPaiementTPE],
                    ['Carte Taqati', carteTaqati, setCarteTaqati],
                ].map(([label, value, setter]) => (
                    <View key={label} style={s.tpeAmountField}>
                        <FormLabel label={label} />
                        <TextInput style={s.input} value={value} editable={!isView} onChangeText={isView ? undefined : setter} placeholder="0,00" keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} />
                    </View>
                ))}
            </View>

            <View style={{ marginTop: scaleSize(8) }}>
                <FormLabel label="Pièces jointes" />
                {tpeAttachments.map((f, i) => (
                    <View key={i} style={s.fileRow}>
                        <Ionicons name="document-attach" size={scaleSize(16)} color={colors.primary} />
                        <Text style={{ flex: 1, fontSize: scaleFont(12), color: colors.text }}>{f.name}</Text>
                        {!!(f.existingImage || f.uri) ? (
                            <TouchableOpacity style={s.viewFileBtn} onPress={() => openAttachment(f)} activeOpacity={0.75}>
                                <Ionicons name="eye-outline" size={scaleSize(14)} color={colors.primary} />
                                <Text style={s.viewFileText}>Consulter</Text>
                            </TouchableOpacity>
                        ) : null}
                        {!isView && <TouchableOpacity onPress={() => removeTpeAttachment(i)}>
                            <Ionicons name="close-circle" size={scaleSize(16)} color={colors.danger} />
                        </TouchableOpacity>}
                    </View>
                ))}
                {!isView && <TouchableOpacity style={s.addSmallBtn} onPress={() => setImageModal({ type: 'tpe' })}>
                    <Ionicons name="attach-outline" size={scaleSize(16)} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontSize: scaleFont(13) }}>Ajouter une pièce jointe</Text>
                </TouchableOpacity>}
            </View>
        </View>
    );

    /* ── Step 3: Credits ─────────────────────────────────── */
    const renderCredits = () => (
        <View style={s.card}>
            <View style={s.cardHeader}>
                <MaterialCommunityIcons name="bank" size={scaleSize(18)} color={colors.primary} />
                <Text style={s.cardTitle}>Crédits</Text>
                <Text style={s.cardBadge}>{credits.length}</Text>
            </View>

            {credits.length === 0 ? (
                <TouchableOpacity style={s.emptyState} onPress={addCredit} activeOpacity={0.7} disabled={isView}>
                    <MaterialCommunityIcons name="bank" size={scaleSize(36)} color={colors.textMuted} />
                    <Text style={{ color: colors.textMuted, fontSize: scaleFont(14), marginTop: scaleSize(6) }}>Aucun crédit</Text>
                    {!isView && <Text style={{ color: colors.primary, fontSize: scaleFont(13), fontWeight: '600', marginTop: scaleSize(4) }}>Ajouter un crédit</Text>}
                </TouchableOpacity>
            ) : (
                credits.map((c, i) => (
                    <View key={i} style={s.creditCard}>
                        <View style={s.creditHeader}>
                            <Text style={{ fontWeight: '700', fontSize: scaleFont(14), color: colors.text }}>Crédit #{i + 1}</Text>
                            {!isView && (
                                <TouchableOpacity onPress={() => removeCredit(i)}>
                                    <Ionicons name="close-circle" size={scaleSize(20)} color={colors.danger} />
                                </TouchableOpacity>
                            )}
                        </View>
                        <FormLabel label="Client *" error={errors[`credit_${i}_client`]} />
                        <View style={s.dropdownWrap}>
                            <TouchableOpacity
                                style={[s.dropdownField, errors[`credit_${i}_client`] && s.inputError]}
                                onPress={() => !isView && setOpenClientDropdown(prev => prev === i ? null : i)}
                                activeOpacity={0.75}
                                disabled={isView}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={[s.dropdownValue, !c.client && { color: colors.textMuted }]} numberOfLines={1}>
                                        {getSelectedCustomer(c.client)?.name || 'Sélectionner un client'}
                                    </Text>
                                    {getSelectedCustomer(c.client)?.phone ? (
                                        <Text style={s.dropdownSub} numberOfLines={1}>{getSelectedCustomer(c.client).phone}</Text>
                                    ) : null}
                                </View>
                                {!isView ? (
                                    <Ionicons name={openClientDropdown === i ? 'chevron-up' : 'chevron-down'} size={scaleSize(18)} color={colors.textMuted} />
                                ) : null}
                            </TouchableOpacity>

                            {openClientDropdown === i && !isView ? (
                                <View style={s.dropdownMenu}>
                                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={s.dropdownScroll}>
                                        {customers.length > 0 ? customers.map(cust => {
                                            const selected = String(c.client) === String(cust.id);
                                            return (
                                                <TouchableOpacity
                                                    key={cust.id}
                                                    style={[s.dropdownOption, selected && s.dropdownOptionActive]}
                                                    onPress={() => updateCredit(i, 'client', cust.id)}
                                                    activeOpacity={0.75}
                                                >
                                                    <View style={[s.clientAvatar, selected && { backgroundColor: colors.primary }]}>
                                                        <Text style={[s.clientAvatarText, selected && { color: '#fff' }]}>
                                                            {(cust.name || 'C').charAt(0).toUpperCase()}
                                                        </Text>
                                                    </View>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={[s.dropdownOptionText, selected && { color: colors.primary }]} numberOfLines={1}>{cust.name}</Text>
                                                        {cust.phone ? <Text style={s.dropdownSub} numberOfLines={1}>{cust.phone}</Text> : null}
                                                    </View>
                                                    {selected ? <Ionicons name="checkmark-circle" size={scaleSize(18)} color={colors.primary} /> : null}
                                                </TouchableOpacity>
                                            );
                                        }) : (
                                            <View style={s.dropdownEmpty}>
                                                <Text style={s.dropdownSub}>Aucun client disponible</Text>
                                            </View>
                                        )}
                                    </ScrollView>
                                </View>
                            ) : null}
                        </View>
                        <FormLabel label="Montant *" error={errors[`credit_${i}_montant`]} />
                        <TextInput style={s.input} value={c.montant} editable={!isView} onChangeText={v => updateCredit(i, 'montant', v)} placeholder="0.00" keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} />
                        <FormLabel label="Pièce jointe (facultatif)" />
                        {c.attachment || c.existingImage ? (
                            <View style={s.fileRow}>
                                <Ionicons name="document-attach" size={scaleSize(16)} color={colors.primary} />
                                <Text style={{ flex: 1, fontSize: scaleFont(12), color: colors.text }}>{c.attachment?.name || 'Pièce existante'}</Text>
                                {!!(c.existingImage || c.attachment?.uri) ? (
                                    <TouchableOpacity style={s.viewFileBtn} onPress={() => openAttachment(c.attachment || c.existingImage)} activeOpacity={0.75}>
                                        <Ionicons name="eye-outline" size={scaleSize(14)} color={colors.primary} />
                                        <Text style={s.viewFileText}>Consulter</Text>
                                    </TouchableOpacity>
                                ) : null}
                                {!isView && (
                                    <TouchableOpacity onPress={() => updateCredit(i, 'attachment', null)}>
                                        <Ionicons name="close-circle" size={scaleSize(16)} color={colors.danger} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ) : !isView ? (
                            <TouchableOpacity style={s.addSmallBtn} onPress={() => setImageModal({ type: 'credit', creditIdx: i })}>
                                <Ionicons name="attach-outline" size={scaleSize(16)} color={colors.primary} />
                                <Text style={{ color: colors.primary, fontSize: scaleFont(13) }}>Ajouter</Text>
                            </TouchableOpacity>
                        ) : (
                            <Text style={{ color: colors.textMuted, fontSize: scaleFont(12) }}>Aucune pièce jointe</Text>
                        )}
                        {i < credits.length - 1 && <View style={s.divider} />}
                    </View>
                ))
            )}

            {!isView && (
                <TouchableOpacity style={s.addBtn} onPress={addCredit} activeOpacity={0.7}>
                    <Ionicons name="add-circle" size={scaleSize(18)} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontSize: scaleFont(14), fontWeight: '600' }}>Ajouter un crédit</Text>
                </TouchableOpacity>
            )}
        </View>
    );
    /* ── Step 4: Confirm ─────────────────────────────────── */
    const soldLitres = (id, data) => {
        const borne = bornes.find(b => String(b.id) === String(id));
        return Math.max(0, (parseNumber(data.quantity) ?? getBorneBefore(borne)) - getBorneBefore(borne));
    };
    const renderConfirm = () => {
        const enteredProducts = allProducts.filter(p => {
            const pd = productData[p.id] || {};
            const qty = parseFloat(pd.quantity) || 0;
            const hasBorne = pd.bornes && Object.values(pd.bornes).some(b => parseFloat(b?.quantity) > 0);
            return qty > 0 || hasBorne;
        });
        const totalProd = enteredProducts.reduce((sum, p) => {
            const pd = productData[p.id] || {};
            const qty = parseNumber(pd.quantity) || 0;
            let s = sum + qty * (pd.price ?? p.sale_price);
            if (pd.bornes) {
                Object.entries(pd.bornes).forEach(([id, bd]) => {
                    s += soldLitres(id, bd) * (bd.price ?? p.sale_price);
                });
            }
            return s;
        }, 0);
        const totalCreditsVal = credits.reduce((s, c) => s + (parseNumber(c.montant) || 0), 0);
        const totalTPEVal = parseNumber(totalTPE) || 0;
        const cash = totalProd - totalCreditsVal - totalTPEVal;

        return (
            <View style={s.card}>
                <View style={s.cardHeader}>
                    <Ionicons name="checkmark-circle" size={scaleSize(18)} color={colors.primary} />
                    <Text style={s.cardTitle}>Récapitulatif</Text>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(8), marginBottom: scaleSize(16) }}>
                    {[
                        ['Total ventes', totalProd, colors.text],
                        ['Cash', cash, cash < 0 ? colors.danger : colors.success],
                        ['Crédit', totalCreditsVal, colors.textSecondary],
                        ['TPE', totalTPEVal, colors.primary],
                    ].map(([label, amount, color]) => (
                        <View key={label} style={{ flexBasis: '46%', flexGrow: 1, paddingVertical: scaleSize(8), borderBottomWidth: 1, borderBottomColor: colors.border }}>
                            <Text style={s.summarySectionTitle}>{label}</Text>
                            <Text style={[s.totalValue, { color }]}>{amount.toFixed(2)} MAD</Text>
                        </View>
                    ))}
                </View>
                {cash < 0 ? <Text style={s.errTxt}>Le crédit et le TPE dépassent le total des ventes. Vérifiez les montants.</Text> : null}

                <View style={s.summarySection}>
                    <Text style={s.summarySectionTitle}>Shift</Text>
                    <View style={s.summaryRow}><Text style={s.summaryLabel}>Période</Text><Text style={s.summaryValue}>{dateDebut} → {dateFin}</Text></View>
                    <View style={s.summaryRow}><Text style={s.summaryLabel}>Pompiste(s)</Text><Text style={s.summaryValue}>{selectedUserIds.map(id => users.find(u => u.id === id)?.name || '?').join(', ')}</Text></View>
                </View>

                <View style={s.summarySection}>
                    <Text style={s.summarySectionTitle}>Produits ({enteredProducts.length})</Text>
                    {enteredProducts.map(p => {
                        const pd = productData[p.id] || {};
                        const qty = parseNumber(pd.quantity) || 0;
                        const borneEntries = pd.bornes ? Object.entries(pd.bornes) : [];
                        const total = qty * (pd.price ?? p.sale_price) + borneEntries.reduce((sum, [id, bd]) => sum + soldLitres(id, bd) * (bd.price ?? p.sale_price), 0);
                        return (
                            <View key={p.id} style={s.summaryRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.summaryLabel}>{p.name}</Text>
                                    {qty > 0 && <Text style={{ fontSize: scaleFont(11), color: colors.textMuted }}>x{qty} (hors borne)</Text>}
                                    {borneEntries.map(([bid, bd]) => {
                                        const b = bornes.find(x => String(x.id) === String(bid));
                                        return <Text key={bid} style={{ fontSize: scaleFont(11), color: colors.textMuted }}>{b?.name || 'Borne'}: {soldLitres(bid, bd).toFixed(3)} L vendus ({getBorneBefore(b)} → {bd.quantity})</Text>;
                                    })}
                                </View>
                                <Text style={s.summaryValue}>{total.toFixed(2)} MAD</Text>
                            </View>
                        );
                    })}
                </View>

                {(parseInt(nbVentesTPE) || 0) > 0 && (
                    <View style={s.summarySection}>
                        <Text style={s.summarySectionTitle}>TPE</Text>
                        <View style={s.summaryRow}><Text style={s.summaryLabel}>{nbVentesTPE} vente(s)</Text><Text style={s.summaryValue}>{totalTPE} MAD</Text></View>
                    </View>
                )}

                {credits.length > 0 && (
                    <View style={s.summarySection}>
                        <Text style={s.summarySectionTitle}>Crédits ({credits.length})</Text>
                        {credits.map((c, i) => {
                            const client = getSelectedCustomer(c.client);
                            return <View key={i} style={s.summaryRow}><Text style={s.summaryLabel}>{client?.name || 'Client #' + (i + 1)}</Text><Text style={s.summaryValue}>{parseFloat(c.montant).toFixed(2)} MAD</Text></View>;
                        })}
                    </View>
                )}

                <View style={[s.financialSummary, { backgroundColor: colors.primary }]}>
                    <Text style={s.financialSummaryLabel}>Espèces encaissées</Text>
                    <Text style={s.financialSummaryValue}>{cash.toFixed(2)} MAD</Text>
                </View>
                <View style={s.divider} />
                <View style={s.summaryRow}><Text style={s.totalLabel}>Total produits</Text><Text style={s.totalValue}>{totalProd.toFixed(2)} MAD</Text></View>
                <View style={s.summaryRow}><Text style={s.summaryLabel}>- Crédits</Text><Text style={s.summaryValue}>-{totalCreditsVal.toFixed(2)} MAD</Text></View>
                <View style={s.summaryRow}><Text style={s.summaryLabel}>- TPE</Text><Text style={s.summaryValue}>-{totalTPEVal.toFixed(2)} MAD</Text></View>
            </View>
        );
    };

    const renderAttachmentPreviewModal = () => {
        if (!attachmentPreview) return null;
        return (
            <Modal
                visible
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setAttachmentPreview(null)}
            >
                <View style={s.previewOverlay}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setAttachmentPreview(null)} />
                    <View style={s.previewCard}>
                        <View style={s.previewHeader}>
                            <View style={s.previewTitleWrap}>
                                <Text style={s.previewTitle}>Piece jointe</Text>
                                <Text style={s.previewName} numberOfLines={1}>{attachmentPreview.name}</Text>
                            </View>
                            <TouchableOpacity style={s.previewCloseBtn} onPress={() => setAttachmentPreview(null)} activeOpacity={0.75}>
                                <Ionicons name="close" size={scaleSize(20)} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <View style={s.previewBody}>
                            {attachmentPreview.isPdf ? (
                                <View style={s.previewPdfBox}>
                                    <View style={s.previewPdfIcon}>
                                        <Ionicons name="document-text-outline" size={scaleSize(34)} color={colors.primary} />
                                    </View>
                                    <Text style={s.previewPdfTitle}>Document PDF</Text>
                                    <Text style={s.previewPdfText}>Le document est pret a etre consulte avec le lecteur de votre appareil.</Text>
                                    <TouchableOpacity style={s.previewPrimaryBtn} onPress={openAttachmentExternal} activeOpacity={0.82}>
                                        <Ionicons name="open-outline" size={scaleSize(16)} color="#fff" />
                                        <Text style={s.previewPrimaryText}>Ouvrir le PDF</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <AuthenticatedImage source={{ uri: attachmentPreview.url }} style={s.previewImage} resizeMode="contain" />
                            )}
                        </View>
                    </View>
                </View>
            </Modal>
        );
    };

    return (
        <SafeAreaView style={s.container}>
            <Header title={isEdit ? 'Modifier vente' : isView ? 'Détail vente' : 'Nouvelle vente'} showBackButton />
            {renderStepIndicator()}
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: scaleSize(12), paddingBottom: scaleSize(80) }}>
                    {step === 0 && renderShift()}
                    {step === 1 && renderProducts()}
                    {step === 2 && renderTPE()}
                    {step === 3 && renderCredits()}
                    {step === 4 && renderConfirm()}
                </ScrollView>
            </KeyboardAvoidingView>
            {renderNavigation(step)}
            {renderAttachmentPreviewModal()}
            <Modal visible={submitting} transparent animationType="fade" onRequestClose={() => {}}>
                <View style={s.previewOverlay}>
                    <View style={[s.card, { padding: scaleSize(24) }]} accessibilityLiveRegion="polite">
                        <ActivityIndicator color={colors.primary} />
                        <Text style={[s.cardTitle, { flex: 0, textAlign: 'center', marginVertical: scaleSize(12) }]}>
                            {uploadProgress === 100 ? 'Confirmation du serveur…' : 'Envoi de la vente et des pièces jointes…'}
                        </Text>
                        {uploadProgress !== null ? <>
                            <View style={s.progressBarBg}><View style={[s.progressBarFill, { width: `${uploadProgress}%` }]} /></View>
                            <Text style={[s.summaryValue, { textAlign: 'center' }]}>{uploadProgress} % transféré</Text>
                        </> : null}
                    </View>
                </View>
            </Modal>
            <ImagePickerModal visible={!!imageModal} onClose={() => setImageModal(null)} onSelect={pickImage} />
            <AppMessageModal
                visible={messageModal.visible}
                title={messageModal.title}
                message={messageModal.message}
                type={messageModal.type}
                onClose={() => setMessageModal(prev => ({ ...prev, visible: false }))}
            />
        </SafeAreaView>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },

    /* Compact, persistent wizard progress */
    stepperWrap: { backgroundColor: colors.card, paddingHorizontal: scaleSize(14), paddingTop: scaleSize(8), paddingBottom: scaleSize(9), borderBottomWidth: 1, borderBottomColor: colors.border },
    stepperMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: scaleSize(8) },
    stepperCurrent: { color: colors.text, fontSize: scaleFont(13), fontWeight: '800' },
    stepperCount: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '600' },
    stepsBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
    stepBtn: { flex: 1, alignItems: 'center', gap: scaleSize(3) },
    stepDot: {
        width: scaleSize(26), height: scaleSize(26), borderRadius: scaleSize(13),
        borderWidth: 1, borderColor: colors.border,
        justifyContent: 'center', alignItems: 'center',
        backgroundColor: colors.surface2,
    },
    stepDotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
    stepDotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    stepNum: { fontSize: scaleFont(10), fontWeight: '700', color: colors.textMuted },
    stepLabel: { fontSize: scaleFont(9), color: colors.textMuted, fontWeight: '500', textAlign: 'center' },

    /* Card */
    card: {
        backgroundColor: colors.card, borderRadius: scaleSize(14),
        borderWidth: 1, borderColor: colors.border,
        padding: scaleSize(13), marginBottom: scaleSize(10),
    },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8), marginBottom: scaleSize(12) },
    cardTitle: { fontSize: scaleFont(15), fontWeight: '700', color: colors.text, flex: 1 },
    cardBadge: {
        backgroundColor: colors.primary, color: '#fff', fontSize: scaleFont(11), fontWeight: '700',
        paddingHorizontal: scaleSize(8), paddingVertical: scaleSize(2), borderRadius: scaleSize(10),
        overflow: 'hidden',
    },

    /* Form */
    formRow: { flexDirection: 'row', gap: scaleSize(10) },
    halfField: { flex: 1 },
    input: {
        backgroundColor: colors.inputBg, borderRadius: scaleSize(10), borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(11),
        fontSize: scaleFont(14), color: colors.text,
    },
    errTxt: { fontSize: scaleFont(11), color: colors.danger, marginTop: scaleSize(2), marginBottom: scaleSize(4) },

    /* Check rows (users) */
    checkRow: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(10),
        minHeight: scaleSize(50), paddingVertical: scaleSize(6), paddingHorizontal: scaleSize(8),
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    checkRowSel: { backgroundColor: colors.primarySoft },
    checkBox: {
        width: scaleSize(20), height: scaleSize(20), borderRadius: scaleSize(5),
        borderWidth: 2, borderColor: colors.border,
        justifyContent: 'center', alignItems: 'center',
    },
    checkBoxSel: { backgroundColor: colors.primary, borderColor: colors.primary },
    checkInfo: { flex: 1 },
    checkLabel: { fontSize: scaleFont(14), color: colors.text, fontWeight: '500' },
    checkSub: { fontSize: scaleFont(11), color: colors.textMuted },
    userSearchWrap: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8), borderWidth: 1, borderColor: colors.border, borderRadius: scaleSize(10), backgroundColor: colors.inputBg, paddingHorizontal: scaleSize(12), marginBottom: scaleSize(8) },
    userSearchInput: { flex: 1, minHeight: scaleSize(42), color: colors.text, fontSize: scaleFont(13) },

    readOnlyUsersWrap: { gap: scaleSize(8) },
    readOnlyHint: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(5),
        backgroundColor: colors.primarySoft,
        borderRadius: scaleSize(999),
        paddingHorizontal: scaleSize(10),
        paddingVertical: scaleSize(5),
        marginBottom: scaleSize(2),
    },
    readOnlyHintText: { fontSize: scaleFont(11), fontWeight: '800', color: colors.primary },
    readOnlyUserRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(10),
        paddingVertical: scaleSize(11),
        paddingHorizontal: scaleSize(12),
        borderRadius: scaleSize(12),
        backgroundColor: colors.surface2,
        borderWidth: 1,
        borderColor: colors.border,
    },
    readOnlyAvatar: {
        width: scaleSize(36),
        height: scaleSize(36),
        borderRadius: scaleSize(18),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primarySoft,
    },
    readOnlyAvatarText: { fontSize: scaleFont(14), fontWeight: '900', color: colors.primary },
    readOnlyUserName: { fontSize: scaleFont(14), fontWeight: '800', color: colors.text },
    readOnlyUserSub: { fontSize: scaleFont(11), color: colors.textMuted, marginTop: scaleSize(2) },

    /* Products */
    progressBarBg: { height: scaleSize(4), backgroundColor: colors.border, borderRadius: scaleSize(2), marginBottom: scaleSize(8) },
    progressBarFill: { height: '100%', backgroundColor: colors.primary, borderRadius: scaleSize(2) },
    productTabs: { marginBottom: scaleSize(10) },
    productTab: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(5),
        paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(7),
        borderRadius: scaleSize(8), backgroundColor: colors.surface2,
        marginRight: scaleSize(6), borderWidth: 1, borderColor: colors.border,
    },
    productTabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    productTabDone: { backgroundColor: colors.primarySoft, borderColor: colors.primary + '44' },
    productTabTxt: { fontSize: scaleFont(12), color: colors.textMuted, fontWeight: '600' },
    productTabImage: {
        width: scaleSize(20),
        height: scaleSize(20),
        borderRadius: scaleSize(6),
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.35)',
        backgroundColor: colors.surface2,
    },
    productDetail: { marginTop: scaleSize(4) },
    readOnlyProductGroup: { gap: scaleSize(10), marginTop: scaleSize(4) },
    readOnlyProductCard: { padding: scaleSize(12), borderRadius: scaleSize(12), borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2 },
    readOnlyCategoryLabel: { color: colors.primary, fontWeight: '800', fontSize: scaleFont(10), textTransform: 'uppercase', marginBottom: scaleSize(2) },
    readOnlyProductTotal: { color: colors.primary, fontWeight: '800', fontSize: scaleFont(12) },
    readOnlySaleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: scaleSize(8), paddingTop: scaleSize(8), marginTop: scaleSize(8), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    readOnlyAttachment: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(5), alignSelf: 'flex-start', paddingVertical: scaleSize(6) },
    readOnlyAttachmentText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '700' },
    readOnlyTotal: { minHeight: scaleSize(44), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    readOnlyTotalText: { color: colors.text, fontWeight: '800', fontSize: scaleFont(14) },
    tpeAmountField: { flex: 1, minWidth: scaleSize(145) },
    productHeadingRow: { flexDirection: 'row', alignItems: 'center', minHeight: scaleSize(50) },
    productImageCompact: { width: scaleSize(48), height: scaleSize(48), borderRadius: scaleSize(9), overflow: 'hidden', marginRight: scaleSize(10), backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
    productImage: { width: '100%', height: '100%' },
    productImageExpand: { position: 'absolute', right: 2, bottom: 2, width: scaleSize(20), height: scaleSize(20), borderRadius: scaleSize(6), alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.65)' },
    productImageShade: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(6),
        paddingHorizontal: scaleSize(12),
        paddingVertical: scaleSize(9),
        backgroundColor: 'rgba(15, 23, 42, 0.48)',
    },
    productImageText: { color: '#fff', fontSize: scaleFont(12), fontWeight: '800' },
    productDetailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    productDetailName: { fontSize: scaleFont(16), fontWeight: '700', color: colors.text },
    productNavArrows: { flexDirection: 'row', gap: scaleSize(4) },
    navArrow: {
        padding: scaleSize(6), borderRadius: scaleSize(6),
        backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border,
    },
    productCounter: { flexDirection: 'row', justifyContent: 'center', gap: scaleSize(6), marginTop: scaleSize(10) },
    dot: { width: scaleSize(8), height: scaleSize(8), borderRadius: scaleSize(4), backgroundColor: colors.border },
    dotActive: { backgroundColor: colors.primary, width: scaleSize(20) },
    dotDone: { backgroundColor: colors.success },

    /* Bornes */
    borneList: { borderWidth: 1, borderColor: colors.border, borderRadius: scaleSize(10), overflow: 'hidden', backgroundColor: colors.surface2 },
    borneRow: { paddingVertical: scaleSize(7), paddingHorizontal: scaleSize(9) },
    borneRowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
    borneRowActive: { backgroundColor: colors.primarySoft },
    borneMainRow: { flexDirection: 'row', alignItems: 'center' },
    borneInfo: { flex: 1 },
    borneQtyInput: {
        width: scaleSize(112), minHeight: scaleSize(42), backgroundColor: colors.inputBg, borderRadius: scaleSize(9), borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(6),
         color: colors.text, textAlign: 'center',
    },
    borneAttachmentRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(9),
        marginTop: scaleSize(8),
        padding: scaleSize(8),
        borderRadius: scaleSize(10),
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
    },
    borneImageThumb: {
        width: scaleSize(42),
        height: scaleSize(42),
        borderRadius: scaleSize(10),
        backgroundColor: colors.surface2,
        borderWidth: 1,
        borderColor: colors.border,
    },
    borneAttachmentTitle: { fontSize: scaleFont(12), fontWeight: '800', color: colors.text },
    borneAttachmentSub: { marginTop: scaleSize(1), fontSize: scaleFont(10), color: colors.textMuted },
    borneAttachmentAction: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(4), paddingHorizontal: scaleSize(8), paddingVertical: scaleSize(5), borderRadius: scaleSize(8), backgroundColor: colors.primarySoft },
    borneAttachmentActionText: { fontSize: scaleFont(11), fontWeight: '800', color: colors.primary },
    borneCameraBtn: {
        width: scaleSize(34),
        height: scaleSize(34),
        borderRadius: scaleSize(9),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
    },

    /* Chips (for credit client selection) */
    dropdownWrap: { marginBottom: scaleSize(10), position: 'relative', zIndex: 20 },
    dropdownField: {
        minHeight: scaleSize(48),
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(10),
        backgroundColor: colors.inputBg,
        borderRadius: scaleSize(10),
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: scaleSize(12),
        paddingVertical: scaleSize(9),
    },
    inputError: { borderColor: colors.danger },
    dropdownValue: { fontSize: scaleFont(14), fontWeight: '700', color: colors.text },
    dropdownSub: { fontSize: scaleFont(11), color: colors.textMuted, marginTop: scaleSize(2) },
    dropdownMenu: {
        marginTop: scaleSize(6),
        borderRadius: scaleSize(12),
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.card,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 10,
    },
    dropdownScroll: { maxHeight: scaleSize(230) },
    dropdownOption: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(10),
        paddingHorizontal: scaleSize(12),
        paddingVertical: scaleSize(10),
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    dropdownOptionActive: { backgroundColor: colors.primarySoft },
    dropdownOptionText: { fontSize: scaleFont(13), fontWeight: '700', color: colors.text },
    dropdownEmpty: { padding: scaleSize(14), alignItems: 'center' },
    clientAvatar: {
        width: scaleSize(30),
        height: scaleSize(30),
        borderRadius: scaleSize(15),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surface2,
    },
    clientAvatarText: { fontSize: scaleFont(12), fontWeight: '800', color: colors.primary },

    /* Credits */
    creditCard: {
        backgroundColor: colors.surface2, borderRadius: scaleSize(12),
        padding: scaleSize(12), marginBottom: scaleSize(8),
        borderWidth: 1, borderColor: colors.border,
    },
    creditHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: scaleSize(8) },

    /* Divider */
    divider: { height: 1, backgroundColor: colors.border, marginVertical: scaleSize(10) },

    /* File row */
    fileRow: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), paddingVertical: scaleSize(6), paddingHorizontal: scaleSize(8), backgroundColor: colors.card, borderRadius: scaleSize(8), marginBottom: scaleSize(4), borderWidth: 1, borderColor: colors.border },
    viewFileBtn: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(4), paddingHorizontal: scaleSize(8), paddingVertical: scaleSize(5), borderRadius: scaleSize(8), backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary + '33' },
    viewFileText: { fontSize: scaleFont(11), fontWeight: '700', color: colors.primary },
    previewOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.48)',
        justifyContent: 'center',
        padding: scaleSize(16),
    },
    previewCard: {
        maxHeight: '82%',
        borderRadius: scaleSize(16),
        backgroundColor: colors.card,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: scaleSize(18),
        shadowOffset: { width: 0, height: scaleSize(8) },
        elevation: 8,
    },
    previewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: scaleSize(10),
        paddingHorizontal: scaleSize(14),
        paddingVertical: scaleSize(12),
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    previewTitleWrap: { flex: 1, minWidth: 0 },
    previewTitle: { fontSize: scaleFont(15), fontWeight: '900', color: colors.text },
    previewName: { marginTop: scaleSize(2), fontSize: scaleFont(11), color: colors.textMuted },
    previewCloseBtn: {
        width: scaleSize(34),
        height: scaleSize(34),
        borderRadius: scaleSize(17),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surface2,
    },
    previewBody: {
        minHeight: scaleSize(220),
        backgroundColor: colors.surface2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    previewImage: {
        width: '100%',
        height: isTablet ? scaleSize(440) : scaleSize(340),
        backgroundColor: colors.surface2,
    },
    previewPdfBox: {
        width: '100%',
        paddingHorizontal: scaleSize(20),
        paddingVertical: scaleSize(28),
        alignItems: 'center',
    },
    previewPdfIcon: {
        width: scaleSize(68),
        height: scaleSize(68),
        borderRadius: scaleSize(22),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primarySoft,
        marginBottom: scaleSize(12),
    },
    previewPdfTitle: { fontSize: scaleFont(16), fontWeight: '900', color: colors.text, marginBottom: scaleSize(6) },
    previewPdfText: { fontSize: scaleFont(12), color: colors.textSecondary, textAlign: 'center', lineHeight: scaleFont(18), marginBottom: scaleSize(16) },
    previewPrimaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: scaleSize(6),
        paddingHorizontal: scaleSize(16),
        paddingVertical: scaleSize(11),
        borderRadius: scaleSize(10),
        backgroundColor: colors.primary,
    },
    previewPrimaryText: { color: '#fff', fontSize: scaleFont(13), fontWeight: '800' },
    previewSecondaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: scaleSize(6),
        paddingVertical: scaleSize(12),
        borderTopWidth: 1,
        borderTopColor: colors.border,
    },
    previewSecondaryText: { fontSize: scaleFont(13), fontWeight: '800', color: colors.primary },
    viewIconBtn: { width: scaleSize(30), height: scaleSize(30), borderRadius: scaleSize(8), alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary + '33' },

    /* Buttons */
    addBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaleSize(6),
        paddingVertical: scaleSize(10), borderRadius: scaleSize(10),
        borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary + '66',
        marginTop: scaleSize(8),
    },
    addSmallBtn: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), paddingVertical: scaleSize(8) },

    /* Summary */
    summarySection: { marginBottom: scaleSize(10) },
    financialSummary: { borderRadius: scaleSize(14), paddingVertical: scaleSize(13), paddingHorizontal: scaleSize(15), marginTop: scaleSize(8), marginBottom: scaleSize(8) },
    financialSummaryLabel: { color: 'rgba(255,255,255,0.82)', fontSize: scaleFont(12), fontWeight: '600' },
    financialSummaryValue: { color: '#fff', fontSize: scaleFont(23), fontWeight: '900', marginTop: scaleSize(3) },
    summarySectionTitle: { fontSize: scaleFont(13), fontWeight: '700', color: colors.textSecondary, marginBottom: scaleSize(4) },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: scaleSize(4) },
    summaryLabel: { fontSize: scaleFont(13), color: colors.text, flex: 1 },
    summaryValue: { fontSize: scaleFont(13), color: colors.text, fontWeight: '600' },
    totalLabel: { fontSize: scaleFont(15), fontWeight: '800', color: colors.text },
    totalValue: { fontSize: scaleFont(15), fontWeight: '800', color: colors.text },

    /* Navigation */
    navRow: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: scaleSize(14), paddingTop: scaleSize(10), paddingBottom: scaleSize(12),
        backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border,
    },
    navBtnBack: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(4),
        minHeight: scaleSize(48), paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(9),
        borderRadius: scaleSize(10), borderWidth: 1, borderColor: colors.primary,
    },
    navBtnNext: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(6),
        minHeight: scaleSize(48), paddingHorizontal: scaleSize(16), paddingVertical: scaleSize(9),
        borderRadius: scaleSize(10), backgroundColor: colors.primary,
    },
    navBtnNextTxt: { color: '#fff', fontSize: scaleFont(14), fontWeight: '700' },
});

export default SaleFormScreen;
