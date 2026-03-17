import React, { useEffect } from 'react';
import { useThemeStore, applyTheme } from '../../store/themeStore';
import { cn } from '@/utils/cn';

interface ThemeToggleProps {
    className?: string;
}

const ThemeToggle: React.FC<ThemeToggleProps> = ({ className }) => {
    const { theme, setTheme } = useThemeStore();

    // Re-apply theme if system preference changes and we are in 'system' mode
    useEffect(() => {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        const handleChange = () => {
            if (theme === 'system') {
                applyTheme('system');
            }
        };

        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, [theme]);

    // Apply theme whenever it changes in the store
    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    const cycleTheme = () => {
        if (theme === 'light') setTheme('dark');
        else if (theme === 'dark') setTheme('system');
        else setTheme('light');
    };

    let icon = 'light_mode';
    if (theme === 'dark') icon = 'dark_mode';
    if (theme === 'system') icon = 'brightness_auto';

    return (
        <button
            onClick={cycleTheme}
            className={cn(
                "w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-300 group relative overflow-hidden",
                "bg-slate-50 text-slate-500 hover:text-brand-green hover:bg-green-50",
                "dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-brand-green/20 dark:hover:text-brand-green",
                className
            )}
            title={`Thème actuel : ${theme === 'light' ? 'Clair' : theme === 'dark' ? 'Sombre' : 'Système'}`}
        >
            {/* Background animation effect */}
            <span className="absolute inset-0 scale-0 rounded-xl group-hover:scale-100 transition-transform duration-300 dark:bg-brand-green/10" />
            
            <span className={cn(
                "material-symbols-outlined text-[22px] transition-transform duration-500 relative z-10",
                theme === 'dark' ? "-rotate-90 group-hover:rotate-0" : "rotate-0 group-hover:rotate-45"
            )}>
                {icon}
            </span>
        </button>
    );
};

export default ThemeToggle;
