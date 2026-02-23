import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import { UilEstate, UilSearch, UilMapMarker, UilCommentMessage, UilUser } from '@iconscout/react-native-unicons';
import { colors, radius, shadows } from '../constants/theme';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';

// Screens
import HomeScreen from '../screens/passenger/HomeScreen';
import SearchScreen from '../screens/passenger/SearchScreen';
import TripsScreen from '../screens/passenger/TripsScreen';
import MessagesScreen from '../screens/passenger/MessagesScreen'; // Assure-toi que l'import est là
import ProfileScreen from '../screens/passenger/ProfileScreen';

const Tab = createBottomTabNavigator();

const TabIcon = ({ Icon, imageSource, focused }: any) => {
    return (
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            {imageSource ? (
                <Image
                    source={imageSource}
                    style={{
                        width: 28,
                        height: 28,
                        tintColor: focused ? colors.primary : colors.textMuted
                    }}
                    contentFit="contain"
                />
            ) : (
                <Icon
                    size={28}
                    color={focused ? colors.primary : colors.textMuted}
                />
            )}
        </View>
    );
};

const PassengerTabs = () => {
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
                    marginTop: 4,
                    marginBottom: Platform.OS === 'ios' ? 0 : 4,
                },
                tabBarStyle: {
                    position: 'absolute',
                    backgroundColor: 'rgba(255, 255, 255, 0.85)',
                    borderTopWidth: 0,
                    elevation: 5,
                    bottom: 25,
                    left: 20,
                    right: 20,
                    height: 65,
                    paddingBottom: 8,
                    paddingTop: 8,
                    borderRadius: 35,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.5)',
                    ...shadows.xl,
                },
                tabBarBackground: () => (
                    <BlurView intensity={60} tint="light" style={[StyleSheet.absoluteFill, { borderRadius: 35, overflow: 'hidden' }]} />
                ),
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
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/home_zellige.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Search"
                component={SearchScreen}
                options={{
                    tabBarLabel: 'Rechercher',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/search_zellige.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Trips"
                component={TripsScreen}
                options={{
                    tabBarLabel: 'Mes Trajets',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/marker_zellige.png')} {...props} />
                }}
            />

            {/* --- L'ONGLET MESSAGES EST ICI --- */}
            <Tab.Screen
                name="Messages"
                component={MessagesScreen}
                options={{
                    tabBarLabel: 'Messages',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/message_zellige.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{
                    tabBarLabel: 'Profil',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/user_zellige.png')} {...props} />
                }}
            />
        </Tab.Navigator>
    );
};

export default PassengerTabs;