import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { colors, radius, shadows } from '../constants/theme';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';

// Screens
import DriverDashboardScreen from '../screens/driver/DriverDashboardScreen';
import DriverTripsScreen from '../screens/driver/DriverTripsScreen';
import PublishTripScreen from '../screens/driver/PublishTripScreen';
import DriverVehiclesScreen from '../screens/driver/DriverVehiclesScreen';
import ProfileScreen from '../screens/driver/ProfileScreen';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Tab = createBottomTabNavigator();

const TabIcon = ({ imageSource, focused, isMain = false }: any) => (
    <View style={[
        styles.iconContainer,
        isMain && styles.mainIconContainer,
        focused && !isMain && styles.focusedIcon
    ]}>
        <Image
            source={imageSource}
            style={{
                width: isMain ? 32 : 28,
                height: isMain ? 32 : 28,
            }}
            contentFit="contain"
            tintColor={focused || isMain ? (isMain ? colors.white : colors.primary) : colors.textMuted}
        />
    </View>
);

const DriverTabs = () => {
    const insets = useSafeAreaInsets();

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
                    marginBottom: 6,
                    letterSpacing: 0.2,
                },
                tabBarStyle: {
                    backgroundColor: colors.white,
                    borderTopWidth: 0,
                    height: 65,
                    paddingBottom: 6,
                    paddingTop: 6,
                    position: 'absolute',
                    bottom: Platform.OS === 'ios' ? insets.bottom || 50 : 50, // Support Android Nav bar
                    left: 20,
                    right: 20,
                    borderRadius: 32, // Floating pill
                    ...shadows.lg,
                    elevation: 10,
                    shadowColor: '#000',
                    shadowOpacity: 0.1,
                },
            }}
            screenListeners={{
                state: () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                },
            }}
        >
            <Tab.Screen
                name="Dashboard"
                component={DriverDashboardScreen}
                options={{
                    tabBarLabel: 'Dashboard',
                    tabBarIcon: (props) => (
                        <TabIcon
                            imageSource={require('../Image/zellige_icons/dashboard.png')}
                            {...props}
                        />
                    ),
                }}
            />
            <Tab.Screen
                name="DriverTrips"
                component={DriverTripsScreen}
                options={{
                    tabBarLabel: 'Trajets',
                    tabBarIcon: (props) => (
                        <TabIcon
                            imageSource={require('../Image/zellige_icons/trips.png')}
                            {...props}
                        />
                    ),
                }}
            />
            <Tab.Screen
                name="PublishTrip"
                component={PublishTripScreen}
                options={{
                    tabBarLabel: '',
                    tabBarStyle: { display: 'none' },
                    tabBarIcon: (props) => (
                        <TabIcon
                            imageSource={require('../Image/zellige_icons/publish.png')}
                            isMain
                            {...props}
                        />
                    ),
                }}
            />
            <Tab.Screen
                name="DriverVehiclesTab"
                component={DriverVehiclesScreen}
                options={{
                    tabBarLabel: 'Véhicules',
                    tabBarIcon: (props) => (
                        <TabIcon
                            imageSource={require('../Image/zellige_icons/vehicles.png')}
                            {...props}
                        />
                    ),
                }}
            />
            <Tab.Screen
                name="DriverProfile"
                component={ProfileScreen}
                options={{
                    tabBarLabel: 'Profil',
                    tabBarIcon: (props) => (
                        <TabIcon
                            imageSource={require('../Image/zellige_icons/user.png')}
                            {...props}
                        />
                    ),
                }}
            />
        </Tab.Navigator>
    );
};

const styles = StyleSheet.create({
    iconContainer: {
        width: 44,
        height: 36,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: radius.md,
    },
    focusedIcon: {
        backgroundColor: colors.primary + '10',
    },
    mainIconContainer: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: colors.primary,
        marginTop: 15,
        ...shadows.primary,
        borderWidth: 5,
        borderColor: colors.white,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default DriverTabs;
