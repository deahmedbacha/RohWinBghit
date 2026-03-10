import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView } from 'react-native';
import { CreditCard, ScanFace, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { useVerification } from '../../hooks/useVerification';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationIntroScreen = () => {
    const navigation = useNavigation<NavProp>();
    const { startVerification, isLoading } = useVerification();

    const handleContinue = async () => {
        try {
            await startVerification();
            navigation.navigate('Verification', { screen: 'IDCardCapture' });
        } catch (e) {
            // Error handled in hook 
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <ScrollView contentContainerStyle={styles.container}>

                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.stepCircle}>
                        <Text style={styles.stepText}>3</Text>
                    </View>
                    <Text style={styles.title}>Vérification d'identité</Text>
                </View>

                {/* Section */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Détails à fournir</Text>
                    <Text style={styles.sectionSubtitle}>
                        Pour valider votre compte, nous avons besoin de deux éléments pour confirmer que vous êtes bien la personne sur votre pièce d'identité.
                    </Text>
                </View>

                {/* Cards */}
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <CreditCard size={24} color="#0F172A" />
                        <Text style={styles.cardTitle}>Vérification de la carte d'identité</Text>
                    </View>
                    <Text style={styles.cardText}>
                        Veuillez avoir votre carte d'identité (CIN ou Permis de conduire) à portée de main, vous devrez la scanner recto et verso.
                    </Text>
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <ScanFace size={24} color="#0F172A" />
                        <Text style={styles.cardTitle}>Vérification du visage</Text>
                    </View>
                    <Text style={styles.cardText}>
                        Il vous sera demandé de prendre une photo selfie de votre visage en direct en suivant les instructions fournies à l'écran.
                    </Text>
                </View>

                {/* Consent Note */}
                <View style={styles.consentContainer}>
                    <CheckCircle2 size={16} color="#10B981" />
                    <Text style={styles.consentText}>
                        En cliquant sur Accepter et continuer, vous consentez à nous fournir les données demandées de manière sécurisée.
                    </Text>
                </View>

            </ScrollView>

            {/* Footer Actions */}
            <View style={styles.footer}>
                <Button
                    title="Accepter et continuer"
                    onPress={handleContinue}
                    loading={isLoading}
                    variant="primary"
                    style={styles.mainBtn}
                />
                <TouchableOpacity
                    style={styles.skipBtn}
                    onPress={() => navigation.goBack()}
                    disabled={isLoading}
                >
                    <Text style={styles.skipText}>Passer pour l'instant</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    container: {
        padding: 24,
        paddingTop: 40,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 40,
        gap: 16,
    },
    stepCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
    },
    stepText: {
        color: '#FFF',
        fontFamily: 'Inter-Bold',
        fontSize: 20,
    },
    title: {
        fontFamily: 'Inter-Bold',
        fontSize: 24,
        color: '#0F172A',
        flex: 1,
    },
    sectionHeader: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontFamily: 'Inter-Bold',
        fontSize: 18,
        color: '#0F172A',
        marginBottom: 8,
    },
    sectionSubtitle: {
        fontFamily: 'Inter-Regular',
        fontSize: 15,
        color: '#64748B',
        lineHeight: 22,
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        borderLeftWidth: 4,
        borderLeftColor: '#0F172A',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 12,
    },
    cardTitle: {
        fontFamily: 'Inter-SemiBold',
        fontSize: 16,
        color: '#0F172A',
    },
    cardText: {
        fontFamily: 'Inter-Regular',
        fontSize: 14,
        color: '#64748B',
        lineHeight: 20,
    },
    consentContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        padding: 16,
        borderRadius: 12,
        marginTop: 16,
        gap: 12,
    },
    consentText: {
        flex: 1,
        fontFamily: 'Inter-Medium',
        fontSize: 13,
        color: '#10B981',
        lineHeight: 18,
    },
    footer: {
        padding: 24,
        paddingBottom: 40,
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderColor: '#E2E8F0',
    },
    mainBtn: {
        marginBottom: 16,
    },
    skipBtn: {
        paddingVertical: 12,
        alignItems: 'center',
    },
    skipText: {
        fontFamily: 'Inter-SemiBold',
        fontSize: 16,
        color: '#64748B',
    }
});
