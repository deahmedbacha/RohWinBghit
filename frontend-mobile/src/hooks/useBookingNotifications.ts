import { useEffect } from 'react';
import { Alert } from 'react-native';
import { socketOn, socketOff } from './useSocket';
import { useAuthStore } from '../store/authStore';
import { useNavigation } from '@react-navigation/native';

export function useBookingNotifications() {
    const user = useAuthStore(s => s.user);
    const navigation = useNavigation<any>();

    useEffect(() => {
        if (!user || user.role !== 'driver') return;

        const onNewBooking = (p: {
            passengerName: string;
            fromCity: string;
            toCity: string;
            numSeats: number;
        }) => {
            Alert.alert(
                'Nouvelle Réservation ! 🔔',
                `${p.passengerName} a réservé ${p.numSeats} place(s) pour votre trajet ${p.fromCity} ➔ ${p.toCity}.`,
                [{ text: 'Voir mes trajets', onPress: () => navigation.navigate('DriverTrips') }, { text: 'OK' }]
            );
        };

        const onCancelledBooking = (p: {
            passengerName: string;
            fromCity: string;
            toCity: string;
        }) => {
            Alert.alert(
                'Réservation Annulée ⚠️',
                `${p.passengerName} a annulé sa réservation pour le trajet ${p.fromCity} ➔ ${p.toCity}.`,
                [{ text: 'OK' }]
            );
        };

        const onNewTripRequest = (p: {
            passengerName: string;
            fromWilayaCode: number;
            toWilayaCode: number;
            date: string;
        }) => {
            // Only show if driver is online
            Alert.alert(
                'Nouvelle Demande de Trajet ! 📣',
                `${p.passengerName} cherche un trajet pour le ${p.date}. Wilaya ${p.fromWilayaCode} ➔ ${p.toWilayaCode}.`,
                [
                    { text: 'Ignorer' },
                    { text: 'Voir les demandes', onPress: () => navigation.navigate('TripRequests') }
                ]
            );
        };

        socketOn('booking:new', onNewBooking);
        socketOn('booking:cancelled', onCancelledBooking);
        socketOn('trip_request:new', onNewTripRequest);

        return () => {
            socketOff('booking:new', onNewBooking);
            socketOff('booking:cancelled', onCancelledBooking);
            socketOff('trip_request:new', onNewTripRequest);
        };
    }, [user, navigation]);
}
