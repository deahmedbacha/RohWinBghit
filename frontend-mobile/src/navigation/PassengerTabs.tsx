import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import { colors as AppColors, radius, shadows } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import * as Haptics from 'expo-haptics';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Screens
import HomeScreen from '../screens/passenger/HomeScreen';
import SearchScreen from '../screens/passenger/SearchScreen';
import TripsScreen from '../screens/passenger/TripsScreen';
import MessagesScreen from '../screens/passenger/MessagesScreen';
import ProfileScreen from '../screens/passenger/ProfileScreen';

const Tab = createBottomTabNavigator();

const TabIcon = ({ imageSource, focused, colors }: any) => {
    return (
        <View style={[styles.iconContainer, focused && { backgroundColor: colors.primary + '15' }]}>
            <Image
                source={imageSource}
                style={{
                    width: 26,
                    height: 26,
                }}
                tintColor={focused ? colors.primary : colors.textSecondary}
                contentFit="contain"
            />
        </View>
    );
};


const PassengerTabs = () => {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();


    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: true,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textSecondary, // Remplacé textMuted pour plus de contraste
                tabBarLabelStyle: {
                    fontSize: 11, // Légèrement plus grand
                    fontWeight: '800',
                    marginBottom: 6,
                },
                tabBarStyle: {
                    backgroundColor: colors.surface,
                    borderTopWidth: 0,
                    height: 65,
                    paddingBottom: 6,
                    paddingTop: 6,
                    position: 'absolute',
                    bottom: Platform.OS === 'ios' ? insets.bottom || 40 : 50, // Support Android Nav Bar
                    left: 20,
                    right: 20,
                    borderRadius: 32, // Floating pill
                    ...shadows.lg,
                    elevation: 15,
                    shadowColor: isDark ? '#000' : '#000',
                    shadowOpacity: isDark ? 0.3 : 0.12,
                },

            }}
            screenListeners={{
                state: () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                },
            }}
        >
            <Tab.Screen
                name="Home"
                component={HomeScreen}
                options={{
                    tabBarLabel: 'Accueil',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/home.png')} colors={colors} {...props} />

                }}
            />

            <Tab.Screen
                name="Search"
                component={SearchScreen}
                options={{
                    tabBarLabel: 'Recherche',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/search.png')} colors={colors} {...props} />

                }}
            />

            <Tab.Screen
                name="Trips"
                component={TripsScreen}
                options={{
                    tabBarLabel: 'Trajets',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/marker.png')} colors={colors} {...props} />

                }}
            />

            <Tab.Screen
                name="Messages"
                component={MessagesScreen}
                options={{
                    tabBarLabel: 'Messages',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/message.png')} colors={colors} {...props} />

                }}
            />

            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{
                    tabBarLabel: 'Profil',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/profile.png')} colors={colors} {...props} />

                }}
            />
        </Tab.Navigator>
    );
};

const styles = StyleSheet.create({
    iconContainer: {
        width: 44,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
    }
});


export default PassengerTabs;