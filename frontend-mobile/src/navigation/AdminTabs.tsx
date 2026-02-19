import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/theme';

// Screens
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import UsersManagementScreen from '../screens/admin/UsersManagementScreen';
import VehiclesVerificationScreen from '../screens/admin/VehiclesVerificationScreen';
import TripsMonitoringScreen from '../screens/admin/TripsMonitoringScreen';
import AdminSettingsScreen from '../screens/admin/AdminSettingsScreen';

const Tab = createBottomTabNavigator();

const ADMIN_COLOR = '#3b82f6'; // Blue accent for Admin

const AdminTabs = () => {
    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                tabBarIcon: ({ focused, color, size }) => {
                    let iconName: keyof typeof Ionicons.glyphMap = 'analytics';

                    if (route.name === 'Dashboard') iconName = focused ? 'analytics' : 'analytics-outline';
                    else if (route.name === 'Users') iconName = focused ? 'people' : 'people-outline';
                    else if (route.name === 'Vehicles') iconName = focused ? 'shield-checkmark' : 'shield-checkmark-outline';
                    else if (route.name === 'Trips') iconName = focused ? 'car-sport' : 'car-sport-outline';
                    else if (route.name === 'Settings') iconName = focused ? 'settings' : 'settings-outline';

                    return <Ionicons name={iconName} size={size} color={color} />;
                },
                tabBarActiveTintColor: ADMIN_COLOR,
                tabBarInactiveTintColor: '#64748b',
                tabBarStyle: { paddingBottom: 8, paddingTop: 8, height: 64 },
                headerShown: false,
            })}
        >
            <Tab.Screen name="Dashboard" component={AdminDashboardScreen} options={{ title: 'Console' }} />
            <Tab.Screen name="Users" component={UsersManagementScreen} options={{ title: 'Utilisateurs' }} />
            <Tab.Screen name="Vehicles" component={VehiclesVerificationScreen} options={{ title: 'Véhicules' }} />
            <Tab.Screen name="Trips" component={TripsMonitoringScreen} options={{ title: 'Trajets' }} />
            <Tab.Screen name="Settings" component={AdminSettingsScreen} options={{ title: 'Paramètres' }} />
        </Tab.Navigator>
    );
};

export default AdminTabs;
