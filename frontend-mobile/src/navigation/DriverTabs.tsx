import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { LayoutGrid, Map as MapIcon, Plus, Wallet, User, MessageCircle } from 'lucide-react-native';
import { colors, spacing, radius, shadows } from '../constants/theme';
import * as Haptics from 'expo-haptics';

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
                    fontWeight: '800',
                    marginBottom: 4,
                    letterSpacing: 0.2,
                },
                tabBarStyle: {
                    backgroundColor: colors.backgroundCard,
                    borderTopWidth: 1,
                    borderTopColor: colors.border + '20',
                    height: Platform.OS === 'ios' ? 90 : 70,
                    paddingBottom: Platform.OS === 'ios' ? 30 : 12,
                    paddingTop: 10,
                    ...shadows.xl,
                },
            }}
            screenListeners={{
                state: (e) => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
        backgroundColor: colors.primary + '10',
    },
    mainIconContainer: {
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: colors.primary,
        marginTop: -25,
        ...shadows.bordeaux,
        borderWidth: 4,
        borderColor: colors.backgroundCard,
    },
});

export default DriverTabs;
