import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PassengerTabs from './PassengerTabs';
import TripDetailsScreen from '../screens/passenger/TripDetailsScreen';
import SearchResultsScreen from '../screens/passenger/SearchResultsScreen';
import BookingScreen from '../screens/passenger/BookingScreen';
import TicketScreen from '../screens/passenger/TicketScreen';
import CreateTripRequestScreen from '../screens/passenger/CreateTripRequestScreen';
import VerificationStack from './VerificationStack';
import ChatDetailScreen from '../screens/ChatDetailScreen';

const Stack = createNativeStackNavigator();

const PassengerStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MainTabs" component={PassengerTabs} />
            <Stack.Screen name="SearchResults" component={SearchResultsScreen} />
            <Stack.Screen name="TripDetails" component={TripDetailsScreen} />
            <Stack.Screen name="Booking" component={BookingScreen} />
            <Stack.Screen name="Ticket" component={TicketScreen} />
            <Stack.Screen name="CreateTripRequest" component={CreateTripRequestScreen} />
            <Stack.Screen name="Verification" component={VerificationStack} />
            <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
        </Stack.Navigator>
    );
};

export default PassengerStack;
