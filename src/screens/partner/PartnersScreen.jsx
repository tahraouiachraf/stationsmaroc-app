import AuthenticatedImage from '../../components/AuthenticatedImage';
import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, TextInput, RefreshControl, Alert, StyleSheet, Image,  } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { getPartners, deletePartner } from '../../services/partnerService';
import { useAuth } from '../../context/AuthContext';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import ListScreenLayout from '../../components/layout/ListScreenLayout';
import OptionsModal from '../../components/OptionsModal';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal';
import FloatingActionButton from '../../components/FloatingActionButton';
import ListSkeleton from '../../components/ListSkeleton';
import { BASE_URL } from '../../constants';

const formatDate = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(dateStr.split('/').reverse().join('-'));
    if (isNaN(d.getTime())) return dateStr;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
};

const PartnersScreen = () => {
    const navigation = useNavigation();
    const { colors, isTablet } = useAppTheme();
    const { hasPermission } = useAuth();

    const [partners,   setPartners]   = useState([]);
    const [loading,    setLoading]    = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchText, setSearchText] = useState('');
    const [deleteItem, setDeleteItem] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const [optionsVisible, setOptionsVisible] = useState(false);

    const canManage = hasPermission('partners');

    const fetchData = useCallback(async (isRefresh = false) => {
        if (!isRefresh) setLoading(true);
        try {
            const data = await getPartners();
            setPartners(Array.isArray(data) ? data : []);
        } catch (e) {
            Alert.alert('Erreur', e.message || 'Impossible de charger les partenaires');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

    const toLower = (v) => (v || '').toLowerCase();

    const filtered = useMemo(() => {
        const q = searchText.toLowerCase().trim();
        if (!q) return partners;
        return partners.filter(p =>
            toLower(p.name).includes(q) ||
            toLower(p.phone).includes(q) ||
            toLower(p.station?.name).includes(q)
        );
    }, [partners, searchText]);

    const goToForm = (mode, partner) => {
        setOptionsVisible(false);
        setSelectedItem(null);
        navigation.navigate('PartnersForm', { mode, partnerId: partner ? partner.id : null });
    };

    const openOptions = (item) => {
        setSelectedItem(item);
        setOptionsVisible(true);
    };

    const handleDeleteRequest = (item) => {
        setOptionsVisible(false);
        setDeleteItem(item);
    };

    const handleDelete = async () => {
        try {
            await deletePartner(deleteItem.id);
            setDeleteItem(null);
            setSelectedItem(null);
            fetchData();
        } catch (e) {
            Alert.alert('Erreur', e.message || 'Échec de la suppression');
        }
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet);

    const renderItem = ({ item }) => {
        const stationLogo = item.station?.logo;
        const stationName = item.station?.name;
        const initial = (item.name || stationName || 'P').charAt(0).toUpperCase();
        const isActive = item.active;

        const logoUri = stationLogo
            ? { uri: `${BASE_URL}${stationLogo.startsWith('/') ? '' : '/'}${stationLogo}` }
            : null;

        return (
            <TouchableOpacity
                style={s.card}
                onPress={() => openOptions(item)}
                activeOpacity={0.75}
            >
                <View style={s.cardRow}>
                    {logoUri ? (
                        <AuthenticatedImage source={logoUri} style={s.logo} />
                    ) : (
                        <View style={[s.logoPlaceholder, { backgroundColor: colors.primary + '18' }]}>
                            <Text style={[s.logoLetter, { color: colors.primary }]}>
                                {initial}
                            </Text>
                        </View>
                    )}
                    <View style={{ flex: 1, marginRight: scaleSize(8) }}>
                        <Text style={s.partnerName} numberOfLines={1}>{item.name}</Text>
                        {stationName ? (
                            <Text style={s.stationName} numberOfLines={1}>{stationName}</Text>
                        ) : null}
                        <View style={s.contactRow}>
                            {item.phone ? (
                                <View style={s.contactChip}>
                                    <Ionicons name="call-outline" size={scaleSize(11)} color={colors.textMuted} />
                                    <Text style={s.contactText}>{item.phone}</Text>
                                </View>
                            ) : null}
                            {item.email ? (
                                <View style={s.contactChip}>
                                    <Ionicons name="mail-outline" size={scaleSize(11)} color={colors.textMuted} />
                                    <Text style={s.contactText} numberOfLines={1}>{item.email}</Text>
                                </View>
                            ) : null}
                        </View>
                        {(item.date_debut_licence || item.date_fin_licence) ? (
                            <View style={s.licenceRow}>
                                <Ionicons name="calendar-outline" size={scaleSize(11)} color={colors.textMuted} />
                                <Text style={s.licenceText}>
                                    {formatDate(item.date_debut_licence)} — {formatDate(item.date_fin_licence)}
                                </Text>
                            </View>
                        ) : null}
                        <View style={s.badgeRow}>
                            <View style={[s.badge, { backgroundColor: isActive ? colors.success + '18' : colors.textMuted + '18' }]}>
                                <View style={[s.badgeDot, { backgroundColor: isActive ? colors.success : colors.textMuted }]} />
                                <Text style={[s.badgeText, { color: isActive ? colors.success : colors.textMuted }]}>
                                    {isActive ? 'Actif' : 'Inactif'}
                                </Text>
                            </View>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={scaleSize(20)} color={colors.textMuted} />
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <ListScreenLayout title="Partenaires" style={s.container}>

            <View style={s.statsBar}>
                <View style={s.statItem}>
                    <Text style={[s.statNum, { color: colors.primary }]}>{partners.length}</Text>
                    <Text style={s.statLabel}>Partenaires</Text>
                </View>
                <View style={s.statDivider} />
                <View style={s.statItem}>
                    <Text style={[s.statNum, { color: colors.success }]}>
                        {partners.filter(p => p.active).length}
                    </Text>
                    <Text style={s.statLabel}>Actifs</Text>
                </View>
            </View>

            <View style={s.searchWrap}>
                <Ionicons name="search-outline" size={scaleSize(18)} color={colors.textMuted} style={{ marginRight: scaleSize(8) }} />
                <TextInput
                    style={s.searchInput}
                    placeholder="Rechercher par nom, téléphone ou station..."
                    placeholderTextColor={colors.textMuted}
                    value={searchText}
                    onChangeText={setSearchText}
                />
                {searchText.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchText('')}>
                        <Ionicons name="close-circle" size={scaleSize(18)} color={colors.textMuted} />
                    </TouchableOpacity>
                )}
            </View>

            {loading ? (
                <ListSkeleton />
            ) : (
                <FlatList
                    data={filtered}
                    keyExtractor={item => item.id?.toString()}
                    renderItem={renderItem}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => { setRefreshing(true); fetchData(true); }}
                            colors={[colors.primary]} tintColor={colors.primary}
                        />
                    }
                    ListEmptyComponent={() => (
                        <View style={s.empty}>
                            <View style={[s.emptyIcon, { backgroundColor: colors.primary + '12' }]}>
                                <MaterialCommunityIcons name="handshake-off" size={scaleSize(36)} color={colors.primary} />
                            </View>
                            <Text style={s.emptyTitle}>
                                {searchText ? 'Aucun résultat' : 'Aucun partenaire'}
                            </Text>
                            <Text style={s.emptySub}>
                                {searchText ? 'Essayez un autre terme' : 'Commencez par créer un partenaire'}
                            </Text>
                        </View>
                    )}
                    contentContainerStyle={[
                        { paddingHorizontal: scaleSize(16), paddingVertical: scaleSize(12), paddingBottom: scaleSize(100) },
                        filtered.length === 0 && { flexGrow: 1 },
                    ]}
                />
            )}

            <FloatingActionButton visible={canManage} onPress={() => goToForm('create', null)} />

            <OptionsModal
                visible={optionsVisible}
                onClose={() => { setOptionsVisible(false); setSelectedItem(null); }}
                onView={selectedItem ? () => goToForm('view', selectedItem) : null}
                onEdit={selectedItem && canManage ? () => goToForm('edit', selectedItem) : null}
                onDelete={selectedItem && canManage ? () => handleDeleteRequest(selectedItem) : null}
            />
            <ConfirmDeleteModal
                visible={deleteItem !== null}
                onCancel={() => setDeleteItem(null)}
                onConfirm={handleDelete}
                itemName={deleteItem ? deleteItem.name : ''}
            />
        </ListScreenLayout>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet) => StyleSheet.create({
    container:   { flex: 1, backgroundColor: colors.background },
    statsBar: {
        flexDirection: 'row', backgroundColor: colors.card,
        borderBottomWidth: 1, borderBottomColor: colors.border,
        paddingVertical: scaleSize(12),
    },
    statItem:    { flex: 1, alignItems: 'center' },
    statDivider: { width: 1, backgroundColor: colors.border, marginVertical: scaleSize(4) },
    statNum:     { fontSize: scaleFont(20), fontWeight: '800' },
    statLabel:   { fontSize: scaleFont(11), color: colors.textMuted, marginTop: scaleSize(2) },
    searchWrap: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.card, borderRadius: scaleSize(12),
        marginHorizontal: scaleSize(16), marginVertical: scaleSize(12),
        paddingHorizontal: scaleSize(14), paddingVertical: scaleSize(11),
        borderWidth: 1, borderColor: colors.border, elevation: 1,
    },
    searchInput: { flex: 1, fontSize: scaleFont(14), color: colors.text },
    loader:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
    card: {
        backgroundColor: colors.card, borderRadius: scaleSize(16),
        padding: scaleSize(14), marginBottom: scaleSize(10),
        borderWidth: 1, borderColor: colors.border,
        elevation: 2, shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06, shadowRadius: 6,
    },
    cardRow:     { flexDirection: 'row', alignItems: 'center' },
    logo:        { width: scaleSize(44), height: scaleSize(44), borderRadius: scaleSize(12), marginRight: scaleSize(10) },
    logoPlaceholder: {
        width: scaleSize(44), height: scaleSize(44),
        borderRadius: scaleSize(12), justifyContent: 'center',
        alignItems: 'center', marginRight: scaleSize(10),
    },
    logoLetter:  { fontSize: scaleFont(20), fontWeight: '800' },
    partnerName: { fontSize: scaleFont(15), fontWeight: '700', color: colors.text },
    stationName: { fontSize: scaleFont(12), color: colors.textMuted, marginTop: scaleSize(1) },
    contactRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: scaleSize(6), marginTop: scaleSize(4) },
    contactChip: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(3),
        backgroundColor: colors.surface2, borderRadius: scaleSize(6),
        paddingHorizontal: scaleSize(7), paddingVertical: scaleSize(3),
    },
    contactText: { fontSize: scaleFont(11), color: colors.textMuted },
    licenceRow: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(4),
        marginTop: scaleSize(4),
    },
    licenceText: { fontSize: scaleFont(11), color: colors.textMuted },
    badgeRow:    { flexDirection: 'row', marginTop: scaleSize(4) },
    badge: {
        flexDirection: 'row', alignItems: 'center', gap: scaleSize(4),
        paddingHorizontal: scaleSize(8), paddingVertical: scaleSize(2),
        borderRadius: scaleSize(10),
    },
    badgeDot:    { width: scaleSize(6), height: scaleSize(6), borderRadius: scaleSize(3) },
    badgeText:   { fontSize: scaleFont(11), fontWeight: '600' },
    empty: {
        flex: 1, justifyContent: 'center', alignItems: 'center',
        paddingTop: scaleSize(60),
    },
    emptyIcon: {
        width: scaleSize(80), height: scaleSize(80), borderRadius: scaleSize(40),
        justifyContent: 'center', alignItems: 'center', marginBottom: scaleSize(16),
    },
    emptyTitle:  { fontSize: scaleFont(18), fontWeight: '700', color: colors.text },
    emptySub:    { fontSize: scaleFont(13), color: colors.textMuted, marginTop: scaleSize(6) },
});

export default PartnersScreen;
