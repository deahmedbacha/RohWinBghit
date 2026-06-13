import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PassengerTabs from './PassengerTabs';
import TripDetailsScreen from '../screens/passenger/TripDetailsScreen';
import SearchResultsScreen from '../screens/passenger/SearchResultsScreen';
import BookingScreen from '../screens/passenger/BookingScreen';
import TicketScreen from '../screens/passenger/TicketScreen';
import CheckinFaceScanScreen from '../screens/shared/CheckinFaceScanScreen';
import RateUserScreen from '../screens/shared/RateUserScreen';
import CreateTripRequestScreen from '../screens/passenger/CreateTripRequestScreen';
import MyTripRequestsScreen from '../screens/passenger/MyTripRequestsScreen';
import VerificationStack from './VerificationStack';
import ChatDetailScreen from '../screens/ChatDetailScreen';
import TripsScreen from '../screens/passenger/TripsScreen';
import NotificationsScreen from '../screens/passenger/NotificationsScreen';
import LiveTrackingScreen from '../screens/passenger/LiveTrackingScreen';

import PublicProfileScreen from '../screens/PublicProfileScreen';

// Profile sub-screens
import EditProfileScreen from '../screens/passenger/profile/EditProfileScreen';
import PaymentMethodsScreen from '../screens/passenger/profile/PaymentMethodsScreen';
import AddCardScreen from '../screens/passenger/profile/AddCardScreen';
import WalletRechargeScreen from '../screens/passenger/profile/WalletRechargeScreen';
import SecurityPhoneScreen from '../screens/passenger/profile/SecurityPhoneScreen';
import ChangePhoneOtpScreen from '../screens/passenger/profile/ChangePhoneOtpScreen';
import LanguageSelectScreen from '../screens/passenger/profile/LanguageSelectScreen';
import HelpCenterScreen from '../screens/passenger/profile/HelpCenterScreen';
import ContactSupportScreen from '../screens/passenger/profile/ContactSupportScreen';
import TermsLegalScreen from '../screens/passenger/profile/TermsLegalScreen';
import ReferralScreen from '../screens/passenger/profile/ReferralScreen';

const Stack = createNativeStackNavigator();

const PassengerStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MainTabs" component={PassengerTabs} />
            <Stack.Screen name="SearchResults" component={SearchResultsScreen} />
            <Stack.Screen name="TripDetails" component={TripDetailsScreen} />
            <Stack.Screen name="Booking" component={BookingScreen} />
            <Stack.Screen name="Ticket" component={TicketScreen} />
            <Stack.Screen name="CheckinFaceScan" component={CheckinFaceScanScreen} />
            <Stack.Screen name="RateUser" component={RateUserScreen} />
            <Stack.Screen name="CreateTripRequest" component={CreateTripRequestScreen} />
            <Stack.Screen name="MyTripRequests" component={MyTripRequestsScreen} />
            <Stack.Screen name="Verification" component={VerificationStack} />
            <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
            <Stack.Screen name="PublicProfile" component={PublicProfileScreen} />

            {/* Profile: activity */}
            <Stack.Screen
                name="MyBookings"
                component={TripsScreen}
                initialParams={{ initialTab: 'upcoming' }}
            />
            <Stack.Screen
                name="TripHistory"
                component={TripsScreen}
                initialParams={{ initialTab: 'past' }}
            />

            {/* Profile: account & preferences */}
            <Stack.Screen name="EditProfile" component={EditProfileScreen} />
            <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
            <Stack.Screen name="AddCard" component={AddCardScreen} />
            <Stack.Screen name="WalletRecharge" component={WalletRechargeScreen} />
            <Stack.Screen name="SecurityPhone" component={SecurityPhoneScreen} />
            <Stack.Screen name="ChangePhoneOtp" component={ChangePhoneOtpScreen} />
            <Stack.Screen name="LanguageSelect" component={LanguageSelectScreen} />
            <Stack.Screen name="Referral" component={ReferralScreen} />

            {/* Profile: support & legal */}
            <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
            <Stack.Screen name="ContactSupport" component={ContactSupportScreen} />
            <Stack.Screen name="TermsLegal" component={TermsLegalScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} />
        </Stack.Navigator>
    );
};

export default PassengerStack;
