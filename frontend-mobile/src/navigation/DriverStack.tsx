import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DriverTabs from './DriverTabs';
import TripManageScreen from '../screens/driver/TripManageScreen';
import TicketScanScreen from '../screens/driver/TicketScanScreen';
import CheckinFaceScanScreen from '../screens/shared/CheckinFaceScanScreen';
import RateUserScreen from '../screens/shared/RateUserScreen';
import EarningsScreen from '../screens/driver/EarningsScreen';
import AddVehicleScreen from '../screens/driver/AddVehicleScreen';
import EditVehicleScreen from '../screens/driver/EditVehicleScreen';
import DriverDocumentsScreen from '../screens/driver/DriverDocumentsScreen';
import DriverWalletScreen from '../screens/driver/DriverWalletScreen';
import TripRequestsScreen from '../screens/driver/TripRequestsScreen';
import DriverVehiclesScreen from '../screens/driver/DriverVehiclesScreen';
import ChatDetailScreen from '../screens/ChatDetailScreen';
import VerificationStack from './VerificationStack';
import NotificationsScreen from '../screens/passenger/NotificationsScreen';

import PublicProfileScreen from '../screens/PublicProfileScreen';

// Shared profile sub-screens (drivers reuse passenger screens)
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

const DriverStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="DriverMainTabs" component={DriverTabs} />
            <Stack.Screen name="TripManage" component={TripManageScreen} />
            <Stack.Screen name="TicketScan" component={TicketScanScreen} />
            <Stack.Screen name="CheckinFaceScan" component={CheckinFaceScanScreen} />
            <Stack.Screen name="RateUser" component={RateUserScreen} />
            <Stack.Screen name="DriverEarnings" component={EarningsScreen} />
            <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
            <Stack.Screen name="EditVehicle" component={EditVehicleScreen} />
            <Stack.Screen name="DriverDocuments" component={DriverDocumentsScreen} />
            <Stack.Screen name="Wallet" component={DriverWalletScreen} />
            <Stack.Screen name="TripRequests" component={TripRequestsScreen} />
            <Stack.Screen name="Verification" component={VerificationStack} />
            <Stack.Screen name="DriverVehicles" component={DriverVehiclesScreen} />
            <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
            <Stack.Screen name="PublicProfile" component={PublicProfileScreen} />

            {/* Shared profile sub-screens */}
            <Stack.Screen name="EditProfile" component={EditProfileScreen} />
            <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
            <Stack.Screen name="AddCard" component={AddCardScreen} />
            <Stack.Screen name="WalletRecharge" component={WalletRechargeScreen} />
            <Stack.Screen name="SecurityPhone" component={SecurityPhoneScreen} />
            <Stack.Screen name="ChangePhoneOtp" component={ChangePhoneOtpScreen} />
            <Stack.Screen name="LanguageSelect" component={LanguageSelectScreen} />
            <Stack.Screen name="Referral" component={ReferralScreen} />
            <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
            <Stack.Screen name="ContactSupport" component={ContactSupportScreen} />
            <Stack.Screen name="TermsLegal" component={TermsLegalScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
        </Stack.Navigator>
    );
};

export default DriverStack;
