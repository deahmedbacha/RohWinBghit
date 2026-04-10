import React from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import { useTheme } from '../../../../context/ThemeContext';
import { Typography } from '../../../../components/common/Typography';
import { spacing } from '../../../../constants/theme';

interface ScreenHeaderProps {
    title: string;
    right?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({ title, right }) => {
    const { colors } = useTheme();
    const navigation = useNavigation<any>();

    return (
        <View style={[styles.header, { backgroundColor: colors.background, borderBottomColor: colors.border + '40' }]}>
            <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={[styles.backBtn, { backgroundColor: colors.surfaceElevated }]}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
                <ArrowLeft size={22} color={colors.textPrimary} strokeWidth={2.5} />
            </TouchableOpacity>
            <Typography
                variant="sectionTitle"
                color={colors.textPrimary}
                style={{ fontWeight: '800', flex: 1, textAlign: 'center', marginHorizontal: spacing.md }}
                numberOfLines={1}
            >
                {title}
            </Typography>
            <View style={styles.rightSlot}>{right || null}</View>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: Platform.OS === 'ios' ? 54 : 28,
        paddingBottom: spacing.md,
        paddingHorizontal: spacing.xl,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    rightSlot: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'flex-end',
    },
});

export default ScreenHeader;
