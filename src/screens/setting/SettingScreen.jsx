import { logError } from '../../services/logger';
import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Switch, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import Header from '../../components/Header';
import appConfig from '../../../app.json';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../context/LanguageContext';
import { openLegalLink, PRIVACY_POLICY_URL, TERMS_URL } from '../../constants/legalLinks';

const SettingScreen = () => {
    const navigation = useNavigation();
    const { colors, isDarkMode, toggleTheme, isTablet } = useAppTheme();
    const { user, logout, hasPermission } = useAuth();
    const { t } = useTranslation();
    const { language, setLanguage } = useLanguage();
    const [languageSheetVisible, setLanguageSheetVisible] = React.useState(false);

    const handleLogout = async () => {
        try { await logout(); navigation.replace('Login'); }
        catch (e) { logError('Theme preference update failed', e); }
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet);
    const PAD = scaleSize(isTablet ? 26 : 16);
    const nav = screen => () => navigation.navigate(screen);
    const closeMenu = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home');

    // Vérifications des permissions par module
    const canViewSuppliers = hasPermission('suppliers.index') || hasPermission('all');
    const canViewPurchases = hasPermission('purchases.index') || hasPermission('all');
    const canViewPurchasePayments = hasPermission('purchase-payments.index') || hasPermission('all');
    const canViewSales = hasPermission('sales.index') || hasPermission('all');
    const canViewCharges = hasPermission('charges.index') || hasPermission('all');
    const canViewCategories = hasPermission('categories.index') || hasPermission('all');
    const canViewSubCategories = hasPermission('subcategories.index') || hasPermission('all');
    const canViewProducts = hasPermission('products.index') || hasPermission('all');
    const canViewBornes = hasPermission('bornes.index') || hasPermission('all');
    const canViewStocks = hasPermission('stocks.index') || hasPermission('all');
    const canViewBalances = hasPermission('balances.index') || hasPermission('all');
    const canViewTransfers = hasPermission('transfers.index') || hasPermission('all');
    const canViewTransactions = hasPermission('transactions.index') || hasPermission('all');
    const canViewCustomers = hasPermission('customers.index') || hasPermission('all');
    const canViewUsers = hasPermission('users.index') || hasPermission('all');
    const canViewRoles = hasPermission('roles.index') || hasPermission('all');
    const canViewStatistics = hasPermission('statistics') || hasPermission('all');
    const item = (route, label, icon, visible = true, options = {}) => visible ? ({ route, label, icon, ...options }) : null;
    const menuGroups = [
        { title: 'NAVIGATION', items: [item('Home', 'Tableau de bord', 'view-dashboard-outline')] },
        { title: 'GESTION DES ACHATS', items: [
            item('Supplier', 'Fournisseurs', 'truck-delivery', canViewSuppliers),
            item('Purchase', 'Achats', 'cart-arrow-down', canViewPurchases),
            item('Payment', 'Paiements des crédits', 'cash-multiple', canViewPurchasePayments),
        ] },
        { title: 'GESTION DES VENTES', items: [
            item('Sale', 'Ventes', 'cart-arrow-up', canViewSales),
            item('Charge', 'Charges', 'cash-minus', canViewCharges),
        ] },
        { title: 'CONFIGURATION', items: [
            item('Category', 'Catégories', 'shape', canViewCategories),
            item('SubCategory', 'Sous-catégories', 'layers-triple', canViewSubCategories),
            item('Product', 'Produits', 'package-variant', canViewProducts),
            item('Borne', 'Bornes', 'gas-station', canViewBornes),
            item('Stock', 'Stock', 'warehouse', canViewStocks),
        ] },
        { title: 'ADMINISTRATION', items: [
            item('Balance', 'Balance', 'bank', canViewBalances),
            item('Transfer', 'Transferts', 'bank-transfer', canViewTransfers),
            item('Transaction', 'Crédits', 'credit-card-outline', canViewTransactions),
            item('Customer', 'Clients', 'account-multiple-outline', canViewCustomers),
            item('User', 'Utilisateurs', 'account-group', canViewUsers),
            item('Role', 'Rôles', 'shield-account', canViewRoles),
        ] },
        { title: 'STATISTIQUES', items: [item('Statistics', 'Statistiques', 'chart-bar', canViewStatistics)] },
        { title: 'COMPTE', items: [
            item(null, 'Privacy policy', 'shield-lock-outline', true, { onPress: () => openLegalLink(PRIVACY_POLICY_URL) }),
            item(null, 'Terms and conditions', 'file-document-outline', true, { onPress: () => openLegalLink(TERMS_URL) }),
            item(null, 'Se déconnecter', 'logout', true, { onPress: handleLogout, danger: true }),
        ] },
    ].map(group => ({ ...group, items: group.items.filter(Boolean) })).filter(group => group.items.length > 0);

    const version = appConfig?.expo?.version || '—';

    return (
        <SafeAreaView style={s.container}>
            <Header
                title={t('Menu')}
                titleAlign="left"
                showBack={false}
                showMenu={false}
                rightAction={{ onPress: closeMenu, icon: 'close-outline', accessibilityLabel: t('Fermer le menu') }}
            />

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={s.scrollContent}>
                <View style={[s.profileCard, { marginHorizontal: PAD }]}>
                    <View style={[s.profileAvatar, { backgroundColor: colors.primary }]}>
                        <Text style={s.profileAvatarTxt}>{user?.name ? user.name.charAt(0).toUpperCase() : '?'}</Text>
                    </View>
                    <View style={s.profileInfo}>
                        <Text style={s.profileName} numberOfLines={1}>{user?.name ?? '...'}</Text>
                        <Text style={s.profileEmail} numberOfLines={1}>{user?.email ?? ''}</Text>
                        <View style={[s.rolePill, { backgroundColor: colors.primarySoft }]}>
                            <Text style={[s.roleText, { color: colors.primary }]}>
                                {user?.roles ? (() => {
                                    const r = Array.isArray(user.roles) ? user.roles[0] : user.roles;
                                    return typeof r === 'object' ? t(r?.name || 'Utilisateur') : t(r);
                                })() : t('Utilisateur')}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* ── Apparence ── */}
                <SL title={t('APPARENCE')} s={s} pad={PAD} />
                <View style={[s.themeRow, { marginHorizontal: PAD }]}>
                    <View style={s.themeLeft}>
                        <View style={[s.mIcon, { backgroundColor: colors.primarySoft }]}>
                            <Ionicons
                                name={isDarkMode ? 'moon-outline' : 'sunny-outline'}
                                size={scaleSize(17)} color={colors.primary}
                            />
                        </View>
                        <View style={s.themeText}>
                            <Text style={s.mLabel}>{t(isDarkMode ? 'Mode sombre' : 'Mode clair')}</Text>
                        </View>
                    </View>
                    <Switch
                        value={isDarkMode} onValueChange={toggleTheme}
                        trackColor={{ false: colors.border, true: colors.primary + '60' }}
                        thumbColor={isDarkMode ? colors.primary : colors.card}
                        ios_backgroundColor={colors.border}
                    />
                </View>

                <SL title={t('LANGUE')} s={s} pad={PAD} />
                <Pressable
                    style={({ pressed }) => [s.languageRow, { marginHorizontal: PAD }, pressed && s.menuItemPressed]}
                    onPress={() => setLanguageSheetVisible(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('Langue')}, ${language === 'fr' ? t('Français') : t('English')}`}
                >
                    <View style={[s.mIcon, { backgroundColor: colors.primarySoft }]}>
                        <Ionicons name="globe-outline" size={scaleSize(19)} color={colors.primary} />
                    </View>
                    <View style={s.menuText}>
                        <Text style={s.mLabel}>{t('Langue')}</Text>
                        <Text style={s.languageValue}>{language === 'fr' ? t('Français') : t('English')}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={scaleSize(16)} color={colors.textMuted} />
                </Pressable>

                {menuGroups.map(group => (
                    <View key={group.title}>
                        <SL title={t(group.title)} s={s} pad={PAD} />
                        <View style={[s.menuGroup, { marginHorizontal: PAD }]}>
                            {group.items.map((entry, index) => (
                                <MI
                                    key={entry.route || entry.label}
                                    icon={entry.icon}
                                    label={t(entry.label)}
                                    onPress={entry.onPress || nav(entry.route)}
                                    danger={entry.danger}
                                    last={index === group.items.length - 1}
                                    s={s}
                                    colors={colors}
                                    scaleSize={scaleSize}
                                />
                            ))}
                        </View>
                    </View>
                ))}

                <View style={{ height: scaleSize(32) }} />
            </ScrollView>

            <Modal
                visible={languageSheetVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setLanguageSheetVisible(false)}
                statusBarTranslucent
            >
                <Pressable style={s.languageOverlay} onPress={() => setLanguageSheetVisible(false)}>
                    <Pressable style={s.languageSheet} onPress={event => event.stopPropagation()}>
                        <View style={s.sheetHandle} />
                        <Text style={s.languageTitle}>{t('Choisir la langue')}</Text>
                        {['fr', 'en'].map(option => {
                            const selected = language === option;
                            const label = option === 'fr' ? t('Français') : t('English');
                            return (
                                <Pressable
                                    key={option}
                                    style={({ pressed }) => [s.languageOption, selected && { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.75 }]}
                                    onPress={async () => {
                                        await setLanguage(option);
                                        setLanguageSheetVisible(false);
                                    }}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: selected }}
                                >
                                    <Text style={[s.languageOptionText, selected && { color: colors.primary, fontWeight: '700' }]}>{label}</Text>
                                    {selected && <Ionicons name="checkmark" size={scaleSize(20)} color={colors.primary} />}
                                </Pressable>
                            );
                        })}
                    </Pressable>
                </Pressable>
            </Modal>

            <Text style={s.version}>Station Maroc · v{version}</Text>
        </SafeAreaView>
    );
};

const SL = ({ title, s, pad }) => (
    <Text style={[s.secLabel, { paddingHorizontal: pad }]}>{title}</Text>
);

const MI = ({ icon, label, onPress, s, colors, scaleSize, danger, last }) => {
    const col = danger ? colors.danger : colors.primary;
    const bg = danger ? colors.dangerSoft : colors.primarySoft;
    return (
        <Pressable
            style={({ pressed }) => [s.menuItem, pressed && s.menuItemPressed, !last && s.menuItemDivider]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
        >
            <View style={[s.mIcon, s.menuIcon, { backgroundColor: bg }]}>
                <MaterialCommunityIcons name={icon} size={scaleSize(19)} color={col} />
            </View>
            <View style={s.menuText}>
                <Text style={[s.mLabel, danger && { color: colors.danger }]} numberOfLines={2}>{label}</Text>
            </View>
            <Ionicons name="chevron-forward" size={scaleSize(16)} color={colors.textMuted} />
        </Pressable>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    scrollContent: { paddingTop: scaleSize(12), paddingBottom: scaleSize(8) },

    profileCard: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.card,
        paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(11),
        marginBottom: scaleSize(4), borderWidth: 1, borderColor: colors.border,
        borderRadius: scaleSize(12), gap: scaleSize(12),
    },
    profileAvatar: {
        width: scaleSize(48), height: scaleSize(48), borderRadius: scaleSize(24),
        justifyContent: 'center', alignItems: 'center',
    },
    profileAvatarTxt: { color: '#fff', fontWeight: '700', fontSize: scaleFont(20) },
    profileInfo: { flex: 1 },
    profileName: { fontSize: scaleFont(16), fontWeight: '600', color: colors.text },
    profileEmail: { fontSize: scaleFont(12), color: colors.textMuted, marginTop: scaleSize(2) },
    rolePill: {
        alignSelf: 'flex-start', marginTop: scaleSize(4),
        borderRadius: scaleSize(20), paddingHorizontal: scaleSize(8), paddingVertical: scaleSize(2),
    },
    roleText: { fontSize: scaleFont(11), fontWeight: '600' },

    secLabel: {
        fontSize: scaleFont(11), fontWeight: '700', color: colors.textMuted,
        letterSpacing: 0.8, paddingTop: scaleSize(14), paddingBottom: scaleSize(7),
    },
    menuGroup: { backgroundColor: colors.card, borderRadius: scaleSize(12), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingHorizontal: scaleSize(12), overflow: 'hidden' },
    themeRow: {
        minHeight: scaleSize(56), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: colors.card, borderRadius: scaleSize(12),
        borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
        paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(10),
    },
    themeLeft: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(10), flex: 1 },
    themeText: { flex: 1, justifyContent: 'center' },
    menuItem: { minHeight: scaleSize(56), flexDirection: 'row', alignItems: 'center', paddingVertical: scaleSize(10), paddingHorizontal: scaleSize(2) },
    menuText: { flex: 1, justifyContent: 'center' },
    menuItemDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    menuItemPressed: { backgroundColor: colors.surface2 },
    languageRow: {
        minHeight: scaleSize(56), flexDirection: 'row', alignItems: 'center', gap: scaleSize(12),
        backgroundColor: colors.card, borderRadius: scaleSize(12), borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border, paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(10),
    },
    languageValue: { fontSize: scaleFont(12), color: colors.textMuted, marginTop: scaleSize(2) },
    languageOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.48)' },
    languageSheet: {
        backgroundColor: colors.card, borderTopLeftRadius: scaleSize(24), borderTopRightRadius: scaleSize(24),
        borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: scaleSize(18),
        paddingTop: scaleSize(10), paddingBottom: scaleSize(24),
    },
    sheetHandle: { width: scaleSize(38), height: scaleSize(4), borderRadius: scaleSize(2), backgroundColor: colors.border, alignSelf: 'center', marginBottom: scaleSize(14) },
    languageTitle: { fontSize: scaleFont(16), fontWeight: '700', color: colors.text, marginBottom: scaleSize(10) },
    languageOption: { minHeight: scaleSize(52), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: scaleSize(12), borderRadius: scaleSize(10) },
    languageOptionText: { color: colors.text, fontSize: scaleFont(14), fontWeight: '500' },
    mIcon: {
        width: scaleSize(36), height: scaleSize(36), borderRadius: scaleSize(10),
        justifyContent: 'center', alignItems: 'center',
    },
    menuIcon: { marginRight: scaleSize(12) },
    mLabel: { fontSize: scaleFont(14), lineHeight: scaleFont(20), color: colors.text, fontWeight: '500' },
    version: { textAlign: 'center', color: colors.textMuted, fontSize: scaleFont(11), paddingVertical: scaleSize(10) },
});

export default SettingScreen;
