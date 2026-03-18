import React from 'react';
import { StyleProp, ViewStyle, StyleSheet, View, ScrollView, KeyboardAvoidingView, Platform, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

interface ContainerProps {
    children: React.ReactNode;
    scrollable?: boolean;
    padding?: keyof typeof spacing | number | boolean;
    backgroundColor?: string;
    useSelection?: boolean; // For KeyboardAvoidingView
    style?: StyleProp<ViewStyle>;
    contentContainerStyle?: StyleProp<ViewStyle>;
}

export const Container: React.FC<ContainerProps> = ({
    children,
    scrollable = false,
    padding = 'lg',
    backgroundColor,
    useSelection = true,
    style,
    contentContainerStyle,
}) => {
    const { colors, isDark } = useTheme();

    const getPadding = () => {
        if (padding === false) return 0;
        if (padding === true) return spacing.lg;
        if (typeof padding === 'number') return padding;
        if (typeof padding === 'string' && spacing[padding]) return spacing[padding];
        return spacing.lg;
    };

    const containerStyle = [
        styles.container,
        { backgroundColor: backgroundColor || colors.background },
        style,
    ];

    const innerPadding = getPadding();

    const Content = (
        <View style={[{ flex: 1, padding: innerPadding }, contentContainerStyle]}>
            {children}
        </View>
    );

    const mainContent = scrollable ? (
        <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={contentContainerStyle}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View style={{ padding: innerPadding }}>
                {children}
            </View>
        </ScrollView>
    ) : (
        Content
    );

    if (useSelection) {
        return (
            <SafeAreaView style={containerStyle} edges={['bottom', 'left', 'right']}>
                <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    {mainContent}
                </KeyboardAvoidingView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={containerStyle} edges={['bottom', 'left', 'right']}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
            {mainContent}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
});
