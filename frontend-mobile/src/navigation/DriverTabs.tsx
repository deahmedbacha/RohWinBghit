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
import EarningsScreen from '../screens/driver/EarningsScreen';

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
                width: isMain ? 32 : 24,
                height: isMain ? 32 : 24,
            }}
            contentFit="contain"
            tintColor={focused || isMain ? (isMain ? colors.textWhite : colors.primary) : colors.textMuted}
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
                    borderTopWidth: 0,
                    height: 70,
                    paddingBottom: 12,
                    paddingTop: 10,
                    position: 'absolute',
                    bottom: 20,
                    left: 20,
                    right: 20,
                    borderRadius: 25,
                    ...shadows.xl,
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
                name="DriverEarnings"
                component={EarningsScreen}
                options={{
                    tabBarLabel: 'Gains',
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
