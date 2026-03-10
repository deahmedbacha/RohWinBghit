import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { XCircle, AlertTriangle } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationRejectedScreen = () => {
    const navigation = useNavigation<NavProp>();
    const route = useRoute<any>();
    const reason = route.params?.reason || "Les documents fournis sont illisibles ou ne correspondent pas aux critères requis.";

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>

                <View style={styles.iconContainer}>
                    <XCircle size={64} color="#EF4444" />
                </View>

                <Text style={styles.title}>Vérification refusée</Text>

                <Text style={styles.description}>
                    Malheureusement, nous n'avons pas pu valider votre identité. Veuillez consulter le motif ci-dessous.
                </Text>

                <View style={styles.reasonCard}>
                    <AlertTriangle size={20} color="#EF4444" style={{ marginBottom: 8 }} />
                    <Text style={styles.reasonTitle}>Motif du refus :</Text>
                    <Text style={styles.reasonText}>{reason}</Text>
                </View>

            </View>

            <View style={styles.footer}>
                <Button
                    title="Réessayer"
                    onPress={() => navigation.navigate('Verification', { screen: 'VerificationIntro' })}
                    variant="primary"
                    style={{ marginBottom: 16 }}
                />
                <Button
                    title="Retour à l'accueil"
                    onPress={() => navigation.navigate('PassengerTabs', { screen: 'Explore' })}
                    variant="outline"
                />
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    content: {
        flex: 1,
        padding: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 32,
    },
    title: {
        fontFamily: 'Inter-Bold',
        fontSize: 24,
        color: '#EF4444',
        marginBottom: 16,
        textAlign: 'center',
    },
    description: {
        fontFamily: 'Inter-Regular',
        fontSize: 16,
        color: '#64748B',
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 32,
    },
    reasonCard: {
        backgroundColor: 'rgba(239, 68, 68, 0.05)',
        borderWidth: 1,
        borderColor: 'rgba(239, 68, 68, 0.2)',
        padding: 20,
        borderRadius: 16,
        width: '100%',
        alignItems: 'flex-start',
    },
    reasonTitle: {
        fontFamily: 'Inter-Bold',
        fontSize: 14,
        color: '#EF4444',
        marginBottom: 4,
    },
    reasonText: {
        fontFamily: 'Inter-Medium',
        fontSize: 15,
        color: '#0F172A',
        lineHeight: 22,
    },
    footer: {
        padding: 24,
        paddingBottom: 40,
    }
});
