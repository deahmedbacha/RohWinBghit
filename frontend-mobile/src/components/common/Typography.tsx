import React from 'react';
import { Text, StyleSheet, TextStyle, StyleProp } from 'react-native';
import { typography, colors as defaultColors } from '../../constants/theme';
import { Fonts } from '../../constants/fonts';
import { useTheme } from '../../context/ThemeContext';

type TypographyVariant = keyof typeof typography;

interface TypographyProps {
    variant?: TypographyVariant;
    color?: string;
    align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
    numberOfLines?: number;
    children: React.ReactNode;
    style?: StyleProp<TextStyle>;
}

export const Typography: React.FC<TypographyProps> = ({
    variant = 'body',
    color,
    align = 'left',
    numberOfLines,
    children,
    style,
}) => {
    const { colors } = useTheme();
    const finalColor = color || colors.textPrimary;
    const variantStyle = typography[variant] as any;


    // Map FontWeight to OpenSans Font Family
    let fontFamily = Fonts.regular;
    if (variantStyle.fontWeight === '700' || variantStyle.fontWeight === '800') {
        fontFamily = Fonts.bold;
    } else if (variantStyle.fontWeight === '600') {
        fontFamily = Fonts.semiBold;
    } else if (variantStyle.fontWeight === '300') {
        fontFamily = Fonts.light;
    }

    return (
        <Text
            numberOfLines={numberOfLines}
            style={[
                styles.base,
                variantStyle,
                { color: finalColor, textAlign: align, fontFamily },
                style,
            ]}
        >
            {children}
        </Text>
    );
};

const styles = StyleSheet.create({
    base: {
        fontFamily: Fonts.regular,
    },
});
