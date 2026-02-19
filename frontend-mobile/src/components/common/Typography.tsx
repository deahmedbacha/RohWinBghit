import React from 'react';
import { Text, StyleSheet, TextStyle, StyleProp } from 'react-native';
import { typography, colors } from '../../constants/theme';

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
    color = colors.textPrimary,
    align = 'left',
    numberOfLines,
    children,
    style,
}) => {
    return (
        <Text
            numberOfLines={numberOfLines}
            style={[
                styles.text,
                typography[variant],
                { color, textAlign: align },
                style,
            ]}
        >
            {children}
        </Text>
    );
};

const styles = StyleSheet.create({
    text: {
        // Default styles if any
    },
});
