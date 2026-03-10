import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { Clock } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';

type NavProp = NativeStackNavigationProp<any>;

export const VerificationPendingScreen = () => {
    const navigation = useNavigation<NavProp>();

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>

                <View style={styles.iconContainer}>
                    <Clock size={64} color="#10B981" />
                </View>

                <Text style={styles.title}>Vérification en cours</Text>

                <Text style={styles.description}>
                    Notre équipe examine actuellement vos documents et votre photo. Le délai habituel de traitement est de 24 à 48 heures.
                </Text>

                <View style={styles.infoCard}>
                    <Text style={styles.infoText}>
                        Vous recevrez une notification push dès que votre compte aura été approuvé ou si des informations supplémentaires sont nécessaires.
                    </Text>
                </View>

            </View>

            <View style={styles.footer}>
                <Button
                    title="Retour à l'accueil"
                    onPress={() => navigation.navigate('PassengerTabs', { screen: 'Explore' })}
                    variant="primary"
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
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 32,
    },
    title: {
        fontFamily: 'Inter-Bold',
        fontSize: 24,
        color: '#0F172A',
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
    infoCard: {
        backgroundColor: '#F8FAFC',
        padding: 16,
        borderRadius: 12,
        width: '100%',
    },
    infoText: {
        fontFamily: 'Inter-Medium',
        fontSize: 14,
        color: '#475569',
        textAlign: 'center',
        lineHeight: 20,
    },
    footer: {
        padding: 24,
        paddingBottom: 40,
    }
});
