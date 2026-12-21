import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, ActivityIndicator,
    StatusBar, Keyboard, StyleSheet, Animated,
    KeyboardAvoidingView, Platform, ScrollView, Image, useWindowDimensions,
    AccessibilityInfo, Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/theme';
import { useAuth } from '../../context/AuthContext';
import { img } from '../../constants';
import { useTranslation } from 'react-i18next';
import { openLegalLink, PRIVACY_POLICY_URL, TERMS_URL } from '../../constants/legalLinks';

const LoginScreen = () => {
    const { colors, scaleSize, scaleFont, isTablet, isDarkMode } = useAppTheme();
    const { login } = useAuth();
    const { t } = useTranslation();
    const { height } = useWindowDimensions();

    const [form, setForm] = useState({ email: '', password: '', secureText: true });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [focusedField, setFocusedField] = useState(null);
    const [reduceMotion, setReduceMotion] = useState(false);
    const passwordRef = useRef(null);
    const shakeAnim = useRef(new Animated.Value(0)).current;
    const buttonScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then(enabled => { if (mounted) setReduceMotion(enabled); })
            .catch(() => undefined);
        const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
        return () => {
            mounted = false;
            subscription.remove();
        };
    }, []);

    const shake = () => {
        if (reduceMotion) return;
        Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 6, duration: 50, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -6, duration: 50, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
        ]).start();
    };

    const handleLogin = async () => {
        Keyboard.dismiss();
        if (!form.email || !form.password) { setError(t('Veuillez remplir tous les champs')); shake(); return; }
        setLoading(true); setError('');
        try {
            await login(form.email, form.password);
        } catch (err) { setError(err.message); shake(); }
        finally { setLoading(false); }
    };

    const set = useCallback((field, value) => {
        setForm(p => ({ ...p, [field]: value }));
        if (error) setError('');
    }, [error]);

    const togglePasswordVisibility = () => {
        const shouldRestoreFocus = focusedField === 'password';
        set('secureText', !form.secureText);
        if (shouldRestoreFocus) requestAnimationFrame(() => passwordRef.current?.focus());
    };

    const s = makeStyles(colors, scaleSize, scaleFont, isTablet, isDarkMode, height);
    const backgroundGradient = isDarkMode
        ? ['#111E35', '#0B1425', colors.background]
        : ['#EAF1FF', '#F4F7FC', colors.background];

    return (
        <SafeAreaView style={s.safe}>
            <LinearGradient colors={backgroundGradient} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <StatusBar barStyle={colors.statusBar} backgroundColor={colors.background} />
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
            >
                <ScrollView
                    contentContainerStyle={s.scroll}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                >
                    <View style={s.content}>
                        <View style={s.brandBlock}>
                            <Image source={img.logo} style={s.logoImg} resizeMode="contain" accessibilityLabel="Logo Stations Maroc" />
                            <Text style={s.brandTitle}>Stations Maroc</Text>
                            <Text style={s.brandSubtitle}>{t('Votre gestion, en toute simplicité.')}</Text>
                        </View>

                        <Animated.View style={[s.formPanel, { transform: [{ translateX: shakeAnim }] }]}>
                            <Text style={s.formTitle}>{t('Bienvenue')}</Text>
                            <Text style={s.formSub}>{t('Accédez à votre espace de gestion.')}</Text>

                            {!!error && (
                                <View style={s.errBox} accessibilityRole="alert" accessibilityLiveRegion="polite">
                                    <Ionicons name="alert-circle-outline" size={scaleSize(17)} color={colors.danger} />
                                    <Text style={s.errText}>{t(error)}</Text>
                                </View>
                            )}

                            <View style={s.fieldWrap}>
                                <Text style={s.fieldLabel}>{t('Adresse email')}</Text>
                                <View style={[s.inputBox, { borderColor: !form.email && error ? colors.danger : focusedField === 'email' ? colors.primary : colors.border }]}>
                                    <Ionicons name="mail-outline" size={scaleSize(19)} color={focusedField === 'email' ? colors.primary : colors.textMuted} style={s.inputIcon} />
                                    <TextInput
                                        style={[s.input, { color: colors.text }]}
                                        placeholder={t('Votre adresse email')}
                                        placeholderTextColor={colors.textMuted}
                                        keyboardType="email-address"
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        autoComplete="email"
                                        textContentType="emailAddress"
                                        returnKeyType="next"
                                        accessibilityLabel={t('Adresse email')}
                                        value={form.email}
                                        onChangeText={v => set('email', v)}
                                        onFocus={() => setFocusedField('email')}
                                        onBlur={() => setFocusedField(null)}
                                        onSubmitEditing={() => passwordRef.current?.focus()}
                                    />
                                </View>
                            </View>

                            <View style={s.fieldWrap}>
                                <Text style={s.fieldLabel}>{t('Mot de passe')}</Text>
                                <View style={[s.inputBox, { borderColor: !form.password && error ? colors.danger : focusedField === 'password' ? colors.primary : colors.border }]}>
                                    <Ionicons name="lock-closed-outline" size={scaleSize(19)} color={focusedField === 'password' ? colors.primary : colors.textMuted} style={s.inputIcon} />
                                    <TextInput
                                        ref={passwordRef}
                                        style={[s.input, { color: colors.text }]}
                                        placeholder={t('Votre mot de passe')}
                                        placeholderTextColor={colors.textMuted}
                                        secureTextEntry={form.secureText}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        autoComplete="current-password"
                                        textContentType="password"
                                        returnKeyType="done"
                                        accessibilityLabel={t('Mot de passe')}
                                        value={form.password}
                                        onChangeText={v => set('password', v)}
                                        onFocus={() => setFocusedField('password')}
                                        onBlur={() => setFocusedField(null)}
                                        onSubmitEditing={handleLogin}
                                    />
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        accessibilityLabel={t(form.secureText ? 'Afficher le mot de passe' : 'Masquer le mot de passe')}
                                        onPress={togglePasswordVisibility}
                                        style={s.eyeBtn}
                                        hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                                    >
                                        <Ionicons name={form.secureText ? 'eye-off-outline' : 'eye-outline'} size={scaleSize(19)} color={colors.textMuted} />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
                                <TouchableOpacity
                                    style={[s.btn, { backgroundColor: colors.heroBase }, loading && { opacity: 0.76 }]}
                                    onPress={handleLogin}
                                    onPressIn={() => { if (!reduceMotion) Animated.spring(buttonScale, { toValue: 0.98, useNativeDriver: true }).start(); }}
                                    onPressOut={() => { if (!reduceMotion) Animated.spring(buttonScale, { toValue: 1, useNativeDriver: true }).start(); }}
                                    disabled={loading}
                                    activeOpacity={0.9}
                                    accessibilityRole="button"
                                    accessibilityLabel={t(loading ? 'Connexion en cours...' : 'Se connecter')}
                                    accessibilityState={{ disabled: loading, busy: loading }}
                                >
                                    {loading ? (
                                        <View style={s.btnInner}>
                                            <ActivityIndicator color="#fff" />
                                            <Text style={s.btnText}>{t('Connexion en cours...')}</Text>
                                        </View>
                                    ) : (
                                        <View style={s.btnInner}>
                                            <Text style={s.btnText}>{t('Se connecter')}</Text>
                                            <Ionicons name="arrow-forward" size={scaleSize(18)} color="#fff" />
                                        </View>
                                    )}
                                </TouchableOpacity>
                            </Animated.View>

                            <View style={s.secureNote}>
                                <Ionicons name="shield-checkmark-outline" size={scaleSize(17)} color={colors.primary} />
                                <Text style={s.secureText}>{t('Accès réservé aux utilisateurs autorisés')}</Text>
                            </View>
                        </Animated.View>

                        <View style={s.footer}>
                            <View style={s.legalLinks}>
                                <Pressable
                                    onPress={() => openLegalLink(PRIVACY_POLICY_URL)}
                                    accessibilityRole="link"
                                    accessibilityLabel={t('Privacy policy')}
                                    hitSlop={8}
                                >
                                    <Text style={s.legalLink}>{t('Privacy policy')}</Text>
                                </Pressable>
                                <Text style={s.legalSeparator} accessibilityElementsHidden>·</Text>
                                <Pressable
                                    onPress={() => openLegalLink(TERMS_URL)}
                                    accessibilityRole="link"
                                    accessibilityLabel={t('Terms and conditions')}
                                    hitSlop={8}
                                >
                                    <Text style={s.legalLink}>{t('Terms and conditions')}</Text>
                                </Pressable>
                            </View>
                            <Text style={s.copyright}>© 2026 Stations Maroc</Text>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const makeStyles = (colors, scaleSize, scaleFont, isTablet, isDarkMode, height) => {
    const compact = height < 700;
    const horizontalPadding = scaleSize(isTablet ? 32 : 20);
    const verticalPadding = scaleSize(compact ? 12 : 24);
    return StyleSheet.create({
        safe: { flex: 1, backgroundColor: colors.background },
        scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: horizontalPadding, paddingVertical: verticalPadding },
        content: { width: '100%', maxWidth: 440, alignSelf: 'center' },
        brandBlock: { alignItems: 'center', marginBottom: scaleSize(compact ? 14 : 20) },
        logoImg: { width: scaleSize(compact ? 86 : 98), height: scaleSize(compact ? 86 : 98), marginBottom: scaleSize(6) },
        brandTitle: { fontSize: scaleFont(25), fontWeight: '700', color: colors.text, textAlign: 'center' },
        brandSubtitle: { fontSize: scaleFont(13), color: colors.textSecondary, textAlign: 'center', marginTop: scaleSize(4) },
        formPanel: {
            width: '100%',
            backgroundColor: colors.card,
            borderRadius: scaleSize(22),
            borderWidth: 1,
            borderColor: colors.border,
            padding: scaleSize(isTablet ? 28 : 22),
            shadowColor: colors.shadow,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: isDarkMode ? 0 : 0.08,
            shadowRadius: 22,
            elevation: isDarkMode ? 0 : 3,
        },
        formTitle: { fontSize: scaleFont(27), fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: scaleSize(8) },
        formSub: { fontSize: scaleFont(13), color: colors.textSecondary, textAlign: 'center', lineHeight: scaleFont(19), marginBottom: scaleSize(22) },
        errBox: {
            flexDirection: 'row', alignItems: 'flex-start',
            backgroundColor: colors.dangerSoft, borderRadius: scaleSize(11),
            paddingHorizontal: scaleSize(12), paddingVertical: scaleSize(10),
            marginBottom: scaleSize(14), borderWidth: 1, borderColor: colors.danger,
            gap: scaleSize(8),
        },
        errText: { flex: 1, fontSize: scaleFont(13), color: colors.danger, fontWeight: '500' },
        fieldWrap: { marginBottom: scaleSize(17) },
        fieldLabel: { fontSize: scaleFont(13), fontWeight: '600', color: colors.text, textAlign: 'left', marginBottom: scaleSize(7) },
        inputBox: {
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: colors.inputBg,
            minHeight: scaleSize(56),
            borderRadius: scaleSize(14),
            borderWidth: 1,
        },
        inputIcon: { marginLeft: scaleSize(15), marginRight: scaleSize(10) },
        input: { flex: 1, minWidth: 0, fontSize: scaleFont(15), paddingRight: scaleSize(12), paddingVertical: scaleSize(14) },
        eyeBtn: { width: scaleSize(48), minHeight: scaleSize(52), alignItems: 'center', justifyContent: 'center' },
        btn: {
            minHeight: scaleSize(56),
            borderRadius: scaleSize(14),
            paddingHorizontal: scaleSize(16),
            alignItems: 'center', justifyContent: 'center',
            marginTop: scaleSize(4),
        },
        btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaleSize(9) },
        btnText: { color: '#fff', fontSize: scaleFont(15), fontWeight: '600' },
        secureNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaleSize(8), marginTop: scaleSize(18), paddingTop: scaleSize(15), borderTopWidth: 1, borderTopColor: colors.border },
        secureText: { flexShrink: 1, fontSize: scaleFont(11), color: colors.textSecondary, textAlign: 'center' },
        footer: { alignItems: 'center', marginTop: scaleSize(compact ? 12 : 18) },
        legalLinks: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'nowrap', gap: scaleSize(8), marginBottom: scaleSize(4) },
        legalLink: { fontSize: scaleFont(11), color: colors.textMuted, textDecorationLine: 'underline' },
        legalSeparator: { fontSize: scaleFont(11), color: colors.textMuted },
        copyright: { fontSize: scaleFont(11), color: colors.textMuted },
    });
};

export default LoginScreen;
