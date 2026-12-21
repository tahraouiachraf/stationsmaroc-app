import { ThemeProvider as AppThemeProvider, useAppTheme } from '../theme/theme';

export const ThemeProvider = AppThemeProvider;

export const useTheme = () => {
    const { colors, isDarkMode } = useAppTheme();
    return { theme: { colors }, isDark: isDarkMode };
};
