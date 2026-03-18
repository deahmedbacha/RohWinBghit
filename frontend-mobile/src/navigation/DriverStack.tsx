import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DriverTabs from './DriverTabs';
import TripManageScreen from '../screens/driver/TripManageScreen';
import EarningsScreen from '../screens/driver/EarningsScreen';
import AddVehicleScreen from '../screens/driver/AddVehicleScreen';
import EditVehicleScreen from '../screens/driver/EditVehicleScreen';
import DriverDocumentsScreen from '../screens/driver/DriverDocumentsScreen';
import DriverWalletScreen from '../screens/driver/DriverWalletScreen';
import TripRequestsScreen from '../screens/driver/TripRequestsScreen';
import DriverVehiclesScreen from '../screens/driver/DriverVehiclesScreen';
import ChatDetailScreen from '../screens/ChatDetailScreen';
import VerificationStack from './VerificationStack';

const Stack = createNativeStackNavigator();

const DriverStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="DriverMainTabs" component={DriverTabs} />
            <Stack.Screen name="TripManage" component={TripManageScreen} />
            <Stack.Screen name="DriverEarnings" component={EarningsScreen} />
            <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
            <Stack.Screen name="EditVehicle" component={EditVehicleScreen} />
            <Stack.Screen name="DriverDocuments" component={DriverDocumentsScreen} />
            <Stack.Screen name="Wallet" component={DriverWalletScreen} />
            <Stack.Screen name="TripRequests" component={TripRequestsScreen} />
            <Stack.Screen name="Verification" component={VerificationStack} />
            <Stack.Screen name="DriverVehicles" component={DriverVehiclesScreen} />
            <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
        </Stack.Navigator>
    );
};

export default DriverStack;
