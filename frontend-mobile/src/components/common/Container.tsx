import React from 'react';
import {
    StyleSheet,
    View,
    ScrollView,
    ViewStyle,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../constants/theme';

interface ContainerProps {
    children: React.ReactNode;
    scrollable?: boolean;
    padding?: keyof typeof spacing | number | boolean;
    backgroundColor?: string;
    useSelection?: boolean; // For KeyboardAvoidingView
    style?: ViewStyle;
    contentContainerStyle?: ViewStyle;
}

export const Container: React.FC<ContainerProps> = ({
    children,
    scrollable = false,
    padding,
    backgroundColor = colors.backgroundLight,
    useSelection = false,
    style,
    contentContainerStyle,
}) => {
    const paddingValue =
        padding === true ? spacing.lg :
            padding === false ? 0 :
                typeof padding === 'string' ? spacing[padding] :
                    padding;

    const content = (
        <View
            style={[
                styles.container,
                paddingValue !== undefined && { padding: paddingValue },
                style,
            ]}
        >
            {children}
        </View>
    );

    const Wrapper = useSelection ? KeyboardAvoidingView : View;
    const wrapperProps = useSelection
        ? {
            behavior: (Platform.OS === 'ios' ? 'padding' : 'height') as 'padding' | 'height',
            style: styles.flex,
        }
        : { style: styles.flex };

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
            <StatusBar barStyle="dark-content" />
            <Wrapper {...wrapperProps}>
                {scrollable ? (
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
                        keyboardShouldPersistTaps="handled"
                    >
                        {content}
                    </ScrollView>
                ) : (
                    content
                )}
            </Wrapper>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    flex: {
        flex: 1,
    },
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
    },
});
