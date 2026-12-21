import React from 'react';
import { Text, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../theme/theme';

type Props = {
    title: string;
    subtitle?: string;
    onPress?: () => void;
};

export const ThemedCard: React.FC<Props> = ({ title, subtitle, onPress }) => {
    const { colors, layout, globalStyles } = useAppTheme();

    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [
                styles.card,
                globalStyles.shadow,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: layout.radius.md,
                    opacity: pressed ? 0.85 : 1,
                },
            ]}
        >
            <Text style={[styles.title, { color: colors.primary }]}>{title}</Text>
            {subtitle && (
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
            )}
        </Pressable>
    );
};

const styles = StyleSheet.create({
    card: {
        borderWidth: 1,
        padding: 16,
        marginBottom: 8,
    },
    title: { fontSize: 17, fontWeight: '600' },
    subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
});
