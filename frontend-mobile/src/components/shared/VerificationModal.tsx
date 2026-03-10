import React from 'react';
import { View, Text, StyleSheet, Modal, Dimensions, TouchableOpacity } from 'react-native';
import { BlurView } from 'expo-blur';
import { Shield, X, UserCheck } from 'lucide-react-native';
import { useUserStore } from '../../store/userStore';
import { Button } from '../common/Button';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

const { height } = Dimensions.get('window');

type NavProp = NativeStackNavigationProp<any>;

interface VerificationModalProps {
    onClose?: () => void;
}

export const VerificationModal: React.FC<VerificationModalProps> = ({ onClose }) => {
    const { isVerificationModalVisible, hideVerificationModal } = useUserStore();
    const navigation = useNavigation<NavProp>();

    const handleClose = () => {
        hideVerificationModal();
        if (onClose) onClose();
    };

    const handleStart = () => {
        hideVerificationModal();
        if (onClose) onClose();
        // Navigate to Verification stack
        navigation.navigate('Verification', { screen: 'VerificationIntro' });
    };

    return (
        <Modal
            visible={isVerificationModalVisible}
            transparent
            animationType="fade"
            onRequestClose={handleClose}
        >
            <View style={styles.container}>
                <BlurView intensity={30} style={StyleSheet.absoluteFill} tint="dark" />

                <View style={styles.sheetContainer}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.iconContainer}>
                            <UserCheck size={28} color="#FFFFFF" />
                        </View>
                        <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
                            <X size={24} color="#64748B" />
                        </TouchableOpacity>
                    </View>

                    {/* Body */}
                    <Text style={styles.title}>Vérification Requise</Text>
                    <Text style={styles.description}>
                        Pour assurer la sécurité de notre communauté, nous demandons à tous les utilisateurs de vérifier leur identité avant de réserver ou publier des trajets.
                    </Text>

                    {/* Info Card */}
                    <View style={styles.infoCard}>
                        <Shield size={24} color="#10B981" />
                        <Text style={styles.infoText}>
                            Votre sécurité est notre priorité. La vérification nous aide à maintenir une communauté de confiance de membres vérifiés.
                        </Text>
                    </View>

                    {/* Actions */}
                    <View style={styles.actionRow}>
                        <TouchableOpacity style={styles.laterBtn} onPress={handleClose}>
                            <Text style={styles.laterText}>Plus tard</Text>
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Vérifier Maintenant"
                                onPress={handleStart}
                                variant="primary"
                            />
                        </View>
                    </View>

                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    sheetContainer: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        paddingBottom: 40,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    iconContainer: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeBtn: {
        padding: 8,
    },
    title: {
        fontFamily: 'Inter-Bold',
        fontSize: 22,
        color: '#0F172A',
        marginBottom: 8,
    },
    description: {
        fontFamily: 'Inter-Regular',
        fontSize: 15,
        color: '#64748B',
        lineHeight: 22,
        marginBottom: 24,
    },
    infoCard: {
        flexDirection: 'row',
        backgroundColor: 'rgba(100, 116, 139, 0.08)',
        padding: 16,
        borderRadius: 16,
        alignItems: 'center',
        marginBottom: 32,
    },
    infoText: {
        flex: 1,
        fontFamily: 'Inter-Medium',
        fontSize: 14,
        color: '#0F172A',
        marginLeft: 12,
        lineHeight: 20,
    },
    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    laterBtn: {
        paddingVertical: 12,
        paddingHorizontal: 16,
    },
    laterText: {
        fontFamily: 'Inter-SemiBold',
        fontSize: 16,
        color: '#64748B',
    }
});
