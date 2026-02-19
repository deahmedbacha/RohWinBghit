import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { LayoutGrid, Map as MapIcon, Plus, Wallet, User, MessageCircle } from 'lucide-react-native';
import { colors, spacing, radius, shadows } from '../constants/theme';

// Screens
import DriverDashboardScreen from '../screens/driver/DriverDashboardScreen';
import DriverTripsScreen from '../screens/driver/DriverTripsScreen';
import PublishTripScreen from '../screens/driver/PublishTripScreen';
import DriverWalletScreen from '../screens/driver/DriverWalletScreen';
import MessagesScreen from '../screens/driver/MessagesScreen';
import ProfileScreen from '../screens/driver/ProfileScreen';

const Tab = createBottomTabNavigator();

const TabIcon = ({ Icon, focused, isMain = false }: any) => (
    <View style={[
        styles.iconContainer,
        isMain && styles.mainIconContainer,
        focused && !isMain && styles.focusedIcon
    ]}>
        <Icon
            size={isMain ? 28 : 22}
            color={focused || isMain ? (isMain ? colors.textWhite : colors.primary) : colors.textMuted}
            strokeWidth={focused ? 2.5 : 2}
        />
    </View>
);

const DriverTabs = () => {
    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: true,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textMuted,
                tabBarLabelStyle: {
                    fontSize: 10,
                    fontWeight: '700',
                    marginBottom: 4,
                },
                tabBarStyle: {
                    backgroundColor: colors.backgroundCard,
                    borderTopWidth: 0,
                    height: Platform.OS === 'ios' ? 88 : 68,
                    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
                    paddingTop: 12,
                    ...shadows.lg,
                },
            }}
        >
            <Tab.Screen
                name="Dashboard"
                component={DriverDashboardScreen}
                options={{
                    tabBarLabel: 'Dashboard',
                    tabBarIcon: (props) => <TabIcon Icon={LayoutGrid} {...props} />
                }}
            />
            <Tab.Screen
                name="DriverTrips"
                component={DriverTripsScreen}
                options={{
                    tabBarLabel: 'Trajets',
                    tabBarIcon: (props) => <TabIcon Icon={MapIcon} {...props} />
                }}
            />
            <Tab.Screen
                name="PublishTrip"
                component={PublishTripScreen}
                options={{
                    tabBarLabel: '',
                    tabBarIcon: (props) => <TabIcon Icon={Plus} isMain {...props} />
                }}
            />
            <Tab.Screen
                name="Wallet"
                component={DriverWalletScreen}
                options={{
                    tabBarLabel: 'Revenus',
                    tabBarIcon: (props) => <TabIcon Icon={Wallet} {...props} />
                }}
            />
            <Tab.Screen
                name="DriverProfile"
                component={ProfileScreen}
                options={{
                    tabBarLabel: 'Profil',
                    tabBarIcon: (props) => <TabIcon Icon={User} {...props} />
                }}
            />
        </Tab.Navigator>
    );
};

const styles = StyleSheet.create({
    iconContainer: {
        width: 44,
        height: 32,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.md,
    },
    focusedIcon: {
        backgroundColor: '#F0FDF4',
    },
    mainIconContainer: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: colors.primary,
        marginTop: -20,
        ...shadows.green,
    },
});

export default DriverTabs;
