import { logError, logWarning } from '../../services/logger';
import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { getRole, createRole, updateRole } from '../../services/roleService';
import { getPermissions } from '../../services/permissionService';
import { getPartners } from '../../services/partnerService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import FormSkeleton from '../../components/FormSkeleton'
import Header from '../../components/Header';
import FormSection from '../../components/FormSection';
import FormLabel from '../../components/FormLabel';
import ReadOnlyField from '../../components/ReadOnlyField';

const RoleFormScreen = () => {
    const navigation = useNavigation();
    const route      = useRoute();
    const { id, mode = 'create', roleData } = route.params || {};
    const isView = mode === 'view';
    const isEdit = mode === 'edit';
    const { colors, isTablet } = useAppTheme();
    const { hasPermission } = useAuth();
    const canViewAll = hasPermission('all');

    const [name,         setName]         = useState('');
    const [description,  setDescription]  = useState('');
    const [selectedPerms, setSelectedPerms] = useState([]);
    const [availablePerms, setAvailablePerms] = useState([]);
    const [permFilter,   setPermFilter]   = useState('');
    const [errors,       setErrors]       = useState({});
    const [loading,      setLoading]      = useState(true);
    const [submitting,   setSubmitting]   = useState(false);
    const [partners,     setPartners]     = useState([]);
    const [partnerId,    setPartnerId]    = useState(roleData?.partner_id || '');
    const [showPartnerPicker, setShowPartnerPicker] = useState(false);

    const groupedPerms = useMemo(() => {
        const map = {};
        availablePerms.forEach(p => {
            const group = p.name?.split('.')[0] || 'autres';
            if (!map[group]) map[group] = [];
            map[group].push(p);
        });
        return map;
    }, [availablePerms]);

    const filteredGroups = useMemo(() => {
        if (!permFilter) return groupedPerms;
        const out = {};
        Object.entries(groupedPerms).forEach(([key, perms]) => {
            const filtered = perms.filter(p =>
                p.name.toLowerCase().includes(permFilter.toLowerCase())
            );
            if (filtered.length) out[key] = filtered;
        });
        return out;
    }, [groupedPerms, permFilter]);

    useEffect(() => {
        if (!canViewAll) return;
        (async () => {
            try {
                const p = await getPartners();
                setPartners(Array.isArray(p) ? p : []);
            } catch (_) {}
        })();
    }, [canViewAll]);

    useEffect(() => {
        const init = async () => {
            setLoading(true);
            try {
                let permsData;
                try {
                    permsData = await getPermissions();
                } catch (permErr) {
                    logError('Role permissions request failed', permErr);
                    permsData = [];
                }

                let roleResult = null;
                if (id) {
                    try {
                        roleResult = await getRole(id);
                    } catch (roleErr) {
                        logError('Role request failed', roleErr);
                    }
                }

                setAvailablePerms(permsData || []);

                if (roleResult) {
                    const r = roleResult?.role || roleResult;
                    setName(r.name || '');
                    setDescription(r.description || '');
                    setPartnerId(r.partner_id || '');
                    if (r.permissions) {
                        const permIds = Array.isArray(r.permissions)
                            ? r.permissions.map(p => p.id || p)
                            : [];
                        setSelectedPerms(permIds);
                    }
                } else if (roleData && (mode === 'view' || mode === 'edit')) {
                    setName(roleData.name || '');
                    setDescription(roleData.description || '');
                    setPartnerId(roleData.partner_id || '');
                    if (roleData.permissions) {
                        const permIds = Array.isArray(roleData.permissions)
                            ? roleData.permissions.map(p => p.id || p)
                            : [];
                        setSelectedPerms(permIds);
                    }
                }

                if (!permsData || permsData.length === 0) {
                    logWarning('No permissions returned by the API');
                }
            } catch (e) {
                Alert.alert('Erreur', e.message);
            } finally {
                setLoading(false);
            }
        };
        init();
    }, [id, roleData, mode]);

    const togglePerm = (permId) => {
        setSelectedPerms(p =>
            p.includes(permId) ? p.filter(x => x !== permId) : [...p, permId]
        );
    };

    const selectAllInGroup = (group) => {
        const groupIds = groupedPerms[group].map(p => p.id);
        const allSelected = groupIds.every(id => selectedPerms.includes(id));
        setSelectedPerms(p =>
            allSelected ? p.filter(id => !groupIds.includes(id)) : [...new Set([...p, ...groupIds])]
        );
    };

    const selectAllPerms = () => {
        setSelectedPerms(availablePerms.map(p => p.id));
    };

    const deselectAllPerms = () => {
        setSelectedPerms([]);
    };

    const validate = () => {
        const e = {};
        if (!name.trim()) e.name = 'Nom requis';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        setSubmitting(true);
        try {
            const payload = {
                name: name.trim(),
                description,
                permissions: selectedPerms,
            };
            if (partnerId) payload.partner_id = partnerId;
            let result;
            if (isEdit || id) result = await updateRole(id, payload);
            else              result = await createRole(payload);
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

    const selectedCount = selectedPerms.length;
    const totalCount = availablePerms.length;

    return (
        <SafeAreaView style={s.container}>
            <Header
                title={isView ? 'Détail rôle' : isEdit ? 'Modifier rôle' : 'Nouveau rôle'}
                showBackButton
            />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ padding: scaleSize(16), paddingBottom: scaleSize(60) }}
                >
                    <FormSection title="INFORMATIONS" icon="shield-outline">
                        <FormLabel label="Nom *" error={errors.name} />
                        {isView ? (
                            <ReadOnlyField icon="text-outline" value={name} />
                        ) : (
                            <View style={[s.inputRow]}>
                                <Ionicons name="text-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                <TextInput
                                    style={[s.input, { color: colors.text }]}
                                    value={name}
                                    onChangeText={v => { setName(v); if (errors.name) setErrors(p => ({ ...p, name: null })); }}
                                    placeholder="Nom du rôle"
                                    placeholderTextColor={colors.textMuted}
                                />
                            </View>
                        )}

                        {canViewAll && !isView && (
                            <>
                                <FormLabel label="Partenaire" />
                                <TouchableOpacity
                                    style={[s.pickerBtn, { borderColor: colors.border, backgroundColor: colors.inputBg }]}
                                    onPress={() => setShowPartnerPicker(!showPartnerPicker)}
                                >
                                    <Ionicons name="business-outline" size={scaleSize(16)} color={colors.primary} style={{ marginRight: scaleSize(8) }} />
                                    <Text style={[s.pickerBtnText, { color: partnerId ? colors.text : colors.textMuted, flex: 1 }]}>
                                        {partnerId
                                            ? partners.find(p => p.id === partnerId)?.name || 'Partenaire inconnu'
                                            : '— Global (tous les partenaires) —'}
                                    </Text>
                                    <Ionicons name={showPartnerPicker ? 'chevron-up' : 'chevron-down'} size={scaleSize(16)} color={colors.textMuted} />
                                </TouchableOpacity>
                                {showPartnerPicker && (
                                    <View style={[s.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <TouchableOpacity
                                            style={[s.dropdownItem, !partnerId && { backgroundColor: colors.primary + '12' }]}
                                            onPress={() => { setPartnerId(''); setShowPartnerPicker(false); }}
                                        >
                                            <View style={s.radioRow}>
                                                <View style={[s.radio, !partnerId && s.radioSelected]}>
                                                    {!partnerId && <View style={[s.radioInner, { backgroundColor: colors.primary }]} />}
                                                </View>
                                                <Text style={[s.dropdownText, { color: !partnerId ? colors.primary : colors.text }]}>— Global (tous les partenaires) —</Text>
                                            </View>
                                        </TouchableOpacity>
                                        {partners.map(p => (
                                            <TouchableOpacity
                                                key={p.id}
                                                style={[s.dropdownItem, partnerId === p.id && { backgroundColor: colors.primary + '12' }]}
                                                onPress={() => { setPartnerId(p.id); setShowPartnerPicker(false); }}
                                            >
                                                <View style={s.radioRow}>
                                                    <View style={[s.radio, partnerId === p.id && s.radioSelected]}>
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

                        <FormLabel label="Description" />
                        {isView ? (
                            <ReadOnlyField icon="document-text-outline" value={description || 'Aucune description'} multiline />
                        ) : (
                            <View style={[s.inputRow, { alignItems: 'flex-start', paddingVertical: scaleSize(10) }]}>
                                <TextInput
                                    style={[s.input, { color: colors.text, height: scaleSize(80), textAlignVertical: 'top' }]}
                                    value={description}
                                    onChangeText={setDescription}
                                    placeholder="Description du rôle..."
                                    placeholderTextColor={colors.textMuted}
                                    multiline
                                />
                            </View>
                        )}

                    </FormSection>

                    <FormSection title="PERMISSIONS" icon="key-outline">
                        {isView ? (
                            <View style={s.permChips}>
                                {selectedPerms.map(pId => {
                                    const p = availablePerms.find(x => x.id === pId);
                                    return p ? (
                                        <View key={pId} style={[s.permChip, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
                                            <Text style={[s.permChipText, { color: colors.primary }]}>{p.name}</Text>
                                        </View>
                                    ) : null;
                                })}
                                {selectedPerms.length === 0 && (
                                    <Text style={{ color: colors.textMuted, fontStyle: 'italic' }}>Aucune permission</Text>
                                )}
                            </View>
                        ) : (
                            <>
                                <View style={s.permToolbar}>
                                    <View style={[s.permSearchRow]}>
                                        <Ionicons name="search-outline" size={scaleSize(16)} color={colors.textMuted} style={{ marginRight: scaleSize(6) }} />
                                        <TextInput
                                            style={[s.permSearchInput, { color: colors.text }]}
                                            value={permFilter}
                                            onChangeText={setPermFilter}
                                            placeholder="Rechercher une permission..."
                                            placeholderTextColor={colors.textMuted}
                                        />
                                        {permFilter ? (
                                            <TouchableOpacity onPress={() => setPermFilter('')}>
                                                <Ionicons name="close-circle" size={scaleSize(16)} color={colors.textMuted} />
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                    <View style={s.permActions}>
                                        <TouchableOpacity style={s.permActionBtn} onPress={selectAllPerms}>
                                            <Text style={[s.permActionTxt, { color: colors.primary }]}>Tout sélectionner</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={s.permActionBtn} onPress={deselectAllPerms}>
                                            <Text style={[s.permActionTxt, { color: colors.textMuted }]}>Tout désélectionner</Text>
                                        </TouchableOpacity>
                                    </View>
                                    <View style={s.permCountRow}>
                                        <Text style={[s.permCount, { color: colors.textMuted }]}>
                                            <Text style={{ color: colors.primary, fontWeight: '700' }}>{selectedCount}</Text> / {totalCount} sélectionnée(s)
                                        </Text>
                                    </View>
                                </View>

                                <View style={{ maxHeight: scaleSize(420), overflow: 'hidden' }}>
                                    <ScrollView nestedScrollEnabled style={s.permGroupsScroll}>
                                        {Object.entries(filteredGroups).map(([group, perms]) => (
                                            <View key={group} style={s.permGroup}>
                                                <View style={s.permGroupHeader}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                                        <View style={[s.permBadge, { backgroundColor: colors.primary + '18' }]}>
                                                            <Text style={[s.permBadgeText, { color: colors.primary }]}>{group}</Text>
                                                        </View>
                                                        <View style={[s.permHr, { backgroundColor: colors.border }]} />
                                                    </View>
                                                    <TouchableOpacity onPress={() => selectAllInGroup(group)} style={{ marginLeft: scaleSize(8) }}>
                                                        <Text style={[s.permGroupToggle, { color: colors.primary }]}>
                                                            {perms.every(p => selectedPerms.includes(p.id)) ? 'Tout retirer' : 'Tout'}
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                                <View style={s.permGrid}>
                                                    {perms.map(p => {
                                                        const selected = selectedPerms.includes(p.id);
                                                        return (
                                                            <TouchableOpacity
                                                                key={p.id}
                                                                style={[
                                                                    s.permCheckItem,
                                                                    selected && { backgroundColor: colors.primary + '15', borderColor: colors.primary },
                                                                ]}
                                                                onPress={() => togglePerm(p.id)}
                                                                activeOpacity={0.7}
                                                            >
                                                                <Ionicons
                                                                    name={selected ? 'checkbox' : 'square-outline'}
                                                                    size={scaleSize(18)}
                                                                    color={selected ? colors.primary : colors.textMuted}
                                                                    style={{ marginRight: scaleSize(8) }}
                                                                />
                                                                <View style={{ flex: 1, overflow: 'hidden' }}>
                                                                    <Text style={[s.permCheckName, { color: colors.text }]} numberOfLines={1}>{p.name}</Text>
                                                                    {p.description ? (
                                                                        <Text style={[s.permCheckDesc, { color: colors.textMuted }]} numberOfLines={1}>{p.description}</Text>
                                                                    ) : null}
                                                                </View>
                                                            </TouchableOpacity>
                                                        );
                                                    })}
                                                </View>
                                            </View>
                                        ))}
                                        {Object.keys(filteredGroups).length === 0 && (
                                            <Text style={{ color: colors.textMuted, textAlign: 'center', padding: scaleSize(20) }}>
                                                Aucune permission trouvée
                                            </Text>
                                        )}
                                    </ScrollView>
                                </View>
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
                                    <Text style={s.submitText}>{isEdit ? 'Enregistrer' : 'Créer'}</Text>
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
    container:     { flex: 1, backgroundColor: colors.background },
    loader:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
    pickerBtn: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: scaleSize(12), borderWidth: 1,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(12),
        marginBottom: scaleSize(14),
    },
    pickerBtnText: { fontSize: scaleFont(14) },
    dropdown: {
        borderRadius: scaleSize(12), borderWidth: 1,
        marginBottom: scaleSize(14), overflow: 'hidden',
    },
    dropdownItem: {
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
    inputRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(12),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(12),
        marginBottom: scaleSize(14),
    },
    input:          { flex: 1, fontSize: scaleFont(14) },

    permChips:   { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(6) },
    permChip:    { borderRadius: scaleSize(8), borderWidth: 1, paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(5) },
    permChipText: { fontSize: scaleFont(12), fontWeight: '600' },
    permToolbar: { marginBottom: scaleSize(12) },
    permActions: { flexDirection: 'row', gap: scaleSize(12), marginBottom: scaleSize(8) },
    permActionBtn: { paddingVertical: scaleSize(4) },
    permActionTxt: { fontSize: scaleFont(12), fontWeight: '600' },
    permSearchRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.inputBg, borderRadius: scaleSize(10),
        borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(10),
        marginBottom: scaleSize(8),
    },
    permSearchInput: { flex: 1, fontSize: scaleFont(13) },
    permCountRow: { alignItems: 'flex-end' },
    permCount:   { fontSize: scaleFont(12) },
    permGroupsScroll: { maxHeight: scaleSize(420) },
    permGroup:   { marginBottom: scaleSize(14) },
    permGroupHeader: {
        flexDirection: 'row', alignItems: 'center',
        marginBottom: scaleSize(6),
    },
    permBadge: {
        borderRadius: scaleSize(6),
        paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(4),
    },
    permBadgeText: { fontSize: scaleFont(11), fontWeight: '700', letterSpacing: 0.5 },
    permHr: { flex: 1, height: 1, marginLeft: scaleSize(8) },
    permGroupToggle: { fontSize: scaleFont(12), fontWeight: '600' },
    permGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(6) },
    permCheckItem: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: scaleSize(8), borderWidth: 1, borderColor: colors.border,
        paddingHorizontal: scaleSize(10), paddingVertical: scaleSize(8),
        backgroundColor: colors.inputBg, width: '48%',
    },
    permCheckName: { fontSize: scaleFont(12), fontWeight: '600' },
    permCheckDesc: { fontSize: scaleFont(10) },
    submitBtn: {
        borderRadius: scaleSize(14), paddingVertical: scaleSize(16),
        alignItems: 'center', marginTop: scaleSize(6),
        shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
    },
    submitText: { color: '#fff', fontSize: scaleFont(16), fontWeight: '700' },
});

export default RoleFormScreen;
