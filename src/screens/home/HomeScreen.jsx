import React, { useCallback, useState, useMemo } from 'react';
import {
    View, Text, ScrollView, StyleSheet, StatusBar,
    TouchableOpacity, RefreshControl, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { getBalance } from '../../services/balanceService';
import { getDashboardData } from '../../services/dashboardService';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import SkeletonLoader from '../../components/skeletons/SkeletonLoader';
import Header, { HeaderIconButton } from '../../components/Header';
import BalanceCarousel from '../../components/BalanceCarousel';
import { useTranslation } from 'react-i18next';

const STATS_CONFIG = [
    { key: 'categories', title: 'Catégories', iconName: 'shape', screen: 'Category', accent: '#FFB946' },
    { key: 'suppliers', title: 'Fournisseurs', iconName: 'truck-delivery', screen: 'Supplier', accent: '#FF7AC6' },
    { key: 'products', title: 'Produits', iconName: 'package-variant', screen: 'Product', accent: '#FF6B6B' },
    { key: 'bornes', title: 'Bornes', iconName: 'gas-station', screen: 'Borne', accent: '#00C48C' },
    { key: 'users', title: 'Utilisateurs', iconName: 'account-group', screen: 'User', accent: '#6C63FF' },
    { key: 'customers', title: 'Clients', iconName: 'account-multiple', screen: 'Customer', accent: '#0095FF' },
];

const HomeScreen = () => {
    const navigation = useNavigation();
    const { colors, isTablet, isDarkMode, toggleTheme } = useAppTheme();
    const { user: currentUser, hasPermission } = useAuth();
    const { t } = useTranslation();

    const { width: screenWidth } = useWindowDimensions();

    const [balance, setBalance] = useState(null);
    const [stats, setStats] = useState({ users: 0, bornes: 0, products: 0, categories: 0, customers: 0, suppliers: 0 });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [balancesVisible, setBalancesVisible] = useState(true);

    const visibleStats = useMemo(() =>
        STATS_CONFIG.filter(st => hasPermission(st.key)),
        [hasPermission]
    );

    const fetchData = useCallback(async (showLoader = true) => {
        try {
            if (showLoader) setLoading(true);
            setError(null);
            const [balData, dashData] = await Promise.all([
                getBalance(navigation).catch(() => null),
                getDashboardData().catch(() => null),
            ]);
            if (balData) setBalance(balData);
            if (dashData) setStats({
                users: dashData.users || 0,
                bornes: dashData.bornes || 0,
                products: dashData.products || 0,
                categories: dashData.categories || 0,
                customers: dashData.customers || 0,
                suppliers: dashData.suppliers || 0,
            });
        } catch (e) {
            setError(e.message || 'Erreur de chargement');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [hasPermission, navigation]);

    useFocusEffect(useCallback(() => { fetchData(false); }, [fetchData]));

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet, screenWidth);

    if (error && !loading) return (
        <SafeAreaView style={s.container}>
            <StatusBar barStyle={colors.statusBar} backgroundColor={colors.card} />
            <View style={s.errWrap}>
                <View style={[s.errIcon, { backgroundColor: colors.primarySoft }]}>
                    <Ionicons name="cloud-offline-outline" size={scaleSize(36)} color={colors.primary} />
                </View>
                <Text style={s.errTitle}>{t('Connexion impossible')}</Text>
                <Text style={s.errMsg}>{error}</Text>
                <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchData()}>
                    <Text style={s.retryText}>{t('Réessayer')}</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );

    return (
        <SafeAreaView style={s.container}>
            <StatusBar barStyle={colors.statusBar} backgroundColor={colors.card} />

            {loading && !refreshing ? <SkeletonLoader /> : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => { setRefreshing(true); fetchData(false); }}
                            colors={[colors.primary]}
                            tintColor={colors.primary}
                        />
                    }
                    contentContainerStyle={{ paddingBottom: scaleSize(40) }}
                >

                    {/* ── Greeting ── */}
                    <View style={s.greetRow}>
                        <View style={s.greetLeft}>
                            <View>
                                <Text style={s.greeting}>{t('Bonjour,')}</Text>
                                <Text style={s.username} numberOfLines={1}>{currentUser?.name ?? '...'}</Text>
                            </View>
                        </View>
                        <View style={s.headerActions}>
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel={t(isDarkMode ? 'Activer le thème clair' : 'Activer le thème sombre')}
                                style={s.menuBtn}
                                onPress={toggleTheme}
                                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
                            >
                                <Ionicons name={isDarkMode ? 'sunny-outline' : 'moon-outline'} size={scaleSize(19)} color={colors.text} />
                            </TouchableOpacity>
                            <HeaderIconButton
                                icon="menu-outline"
                                accessibilityLabel={t('Ouvrir le menu')}
                                onPress={() => navigation.navigate('Settings')}
                            />
                        </View>
                    </View>

                    <View style={s.pageHeading}>
                        <Text style={s.pageTitle}>{t('Tableau de bord')}</Text>
                        <Text style={s.pageSubtitle}>{t("Vue d'ensemble de votre activité")}</Text>
                    </View>

                    {/* ── Balance cards ── */}
                    {balance && (
                        <View style={s.section}>
                            <View style={s.sectionHead}>
                                <View>
                                    <Text style={s.sectionTitle}>{t('Soldes')}</Text>
                                    <Text style={s.sectionSubtitle}>{t("Vos comptes en un coup d'œil")}</Text>
                                </View>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={t(balancesVisible ? 'Masquer les soldes' : 'Afficher les soldes')}
                                    onPress={() => setBalancesVisible(value => !value)}
                                    style={s.visibilityBtn}
                                >
                                    <Ionicons name={balancesVisible ? 'eye-outline' : 'eye-off-outline'} size={scaleSize(19)} color={colors.textSecondary} />
                                </TouchableOpacity>
                            </View>
                            <BalanceCarousel
                                bankBalance={balance?.bank_balance}
                                cashBalance={balance?.cash_balance}
                                visible={balancesVisible}
                                onCardPress={() => navigation.navigate('Balance')}
                            />
                        </View>
                    )}

                    {/* ── Stats grid — 2 par ligne ── */}
                    <View style={s.section}>
                        <View style={s.modulesHeading}>
                            <Text style={s.sectionTitle}>{t('Aperçu général')}</Text>
                            <Text style={s.sectionSubtitle}>{t('Accès rapide à vos modules')}</Text>
                        </View>
                        <View style={s.statsGrid}>
                            {visibleStats.map(st => (
                                <TouchableOpacity
                                    key={st.key}
                                    style={s.statCard}
                                    onPress={() => navigation.navigate(st.screen)}
                                    activeOpacity={0.78}
                                >
                                    <View style={s.statBody}>
                                        {/* Icon + value row */}
                                        <View style={s.statTopRow}>
                                            <View style={[s.statIconBubble, { backgroundColor: st.accent + '18' }]}>
                                                <MaterialCommunityIcons
                                                    name={st.iconName}
                                                    size={scaleSize(20)}
                                                    color={st.accent}
                                                />
                                            </View>
                                            <Text style={[s.statValue, { color: colors.text }]}>
                                                {stats[st.key]}
                                            </Text>
                                        </View>
                                        {/* Label + arrow */}
                                        <View style={s.statBottomRow}>
                                            <Text style={s.statLabel} numberOfLines={1}>{st.title}</Text>
                                            <Ionicons
                                                name="chevron-forward"
                                                size={scaleSize(14)}
                                                color={colors.textMuted}
                                            />
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                </ScrollView>
            )}
        </SafeAreaView>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet, SW) => {
    const PAD = scaleSize(isTablet ? 24 : 16);
    const GAP = scaleSize(10);
    const STAT_COLUMNS = isTablet ? 3 : 2;
    const STAT_W = (SW - PAD * 2 - GAP * (STAT_COLUMNS - 1)) / STAT_COLUMNS;
    return {
        ...StyleSheet.create({
            container: { flex: 1, backgroundColor: colors.background },
            // ── Stats bar (same as PurchaseScreen) ──
            statsBar: {
                flexDirection: 'row',
                backgroundColor: colors.card,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                paddingVertical: scaleSize(12),
            },
            statsBarItem: { flex: 1, alignItems: 'center' },
            statsBarNum: { fontSize: scaleFont(20), fontWeight: '800' },
            statsBarLabel: { fontSize: scaleFont(11), color: colors.textMuted, marginTop: scaleSize(2) },

            // ── Greeting ──
            greetRow: {
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                paddingHorizontal: PAD, paddingTop: scaleSize(14), paddingBottom: scaleSize(4),
            },
            greetLeft: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(12) },
            headerActions: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(8) },
            avatar: { width: scaleSize(44), height: scaleSize(44), borderRadius: scaleSize(22), justifyContent: 'center', alignItems: 'center' },
            avatarTxt: { color: '#fff', fontWeight: '700', fontSize: scaleFont(18) },
            greeting: { fontSize: scaleFont(14), fontWeight: '500', color: colors.textMuted },
            username: { fontSize: scaleFont(19), fontWeight: '700', color: colors.text, maxWidth: SW * 0.55 },
            menuBtn: {
                width: scaleSize(40), height: scaleSize(40), borderRadius: scaleSize(12),
                justifyContent: 'center', alignItems: 'center',
                backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border,
            },
            pageHeading: { paddingHorizontal: PAD, paddingTop: scaleSize(18), paddingBottom: scaleSize(4) },
            pageTitle: { fontSize: scaleFont(24), fontWeight: '700', color: colors.text },
            pageSubtitle: { fontSize: scaleFont(13), color: colors.textMuted, marginTop: scaleSize(4) },

            // ── Sections ──
            section: { paddingHorizontal: PAD, paddingTop: scaleSize(16) },
            sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: scaleSize(12) },
            sectionTitle: { fontSize: scaleFont(16), fontWeight: '700', color: colors.text, marginBottom: scaleSize(3) },
            sectionSubtitle: { fontSize: scaleFont(12), color: colors.textMuted },
            modulesHeading: { marginBottom: scaleSize(10) },
            visibilityBtn: { width: scaleSize(40), height: scaleSize(40), borderRadius: scaleSize(12), backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
            seeAll: { fontSize: scaleFont(13), fontWeight: '600' },

            // ── Stat cards — 2 par ligne, même pattern que PurchaseScreen cards ──
            statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
            statCard: {
                width: STAT_W,
                flexDirection: 'row',
                backgroundColor: colors.card,
                borderRadius: scaleSize(18),
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: colors.border,
                elevation: 0,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0,
                shadowRadius: 0,
            },
            statBody: {
                flex: 1,
                paddingHorizontal: scaleSize(12),
                paddingVertical: scaleSize(12),
                gap: scaleSize(8),
            },
            statTopRow: {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
            },
            statIconBubble: {
                width: scaleSize(38), height: scaleSize(38),
                borderRadius: scaleSize(10),
                justifyContent: 'center', alignItems: 'center',
            },
            statValue: {
                fontSize: scaleFont(22),
                fontWeight: '800',
                lineHeight: scaleFont(26),
            },
            statBottomRow: {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
            },
            statLabel: {
                fontSize: scaleFont(12),
                color: colors.textMuted,
                fontWeight: '600',
                flexShrink: 1,
            },

            // ── Error ──
            errWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: scaleSize(32) },
            errIcon: { width: scaleSize(70), height: scaleSize(70), borderRadius: scaleSize(35), justifyContent: 'center', alignItems: 'center', marginBottom: scaleSize(16) },
            errTitle: { fontSize: scaleFont(18), fontWeight: '700', color: colors.text, marginBottom: scaleSize(8) },
            errMsg: { fontSize: scaleFont(14), color: colors.textMuted, textAlign: 'center', marginBottom: scaleSize(22), lineHeight: scaleSize(22) },
            retryBtn: { borderRadius: scaleSize(12), paddingVertical: scaleSize(13), paddingHorizontal: scaleSize(30) },
            retryText: { color: '#fff', fontSize: scaleFont(14), fontWeight: '700' },
        }),
    };
};

export default HomeScreen;
