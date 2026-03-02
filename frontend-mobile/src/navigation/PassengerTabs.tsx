import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import { colors, radius, shadows } from '../constants/theme';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Screens
import VoyageSearchScreen from '../screens/passenger/VoyageSearchScreen';
import SearchScreen from '../screens/passenger/SearchScreen';
import TripsScreen from '../screens/passenger/TripsScreen';
import MessagesScreen from '../screens/passenger/MessagesScreen';
import ProfileScreen from '../screens/passenger/ProfileScreen';

const Tab = createBottomTabNavigator();

const TabIcon = ({ imageSource, focused }: any) => {
    return (
        <View style={styles.iconContainer}>
            <Image
                source={imageSource}
                style={{
                    width: 28,
                    height: 28,
                }}
                tintColor={focused ? colors.primary : colors.textMuted}
                contentFit="contain"
            />
        </View>
    );
};

const PassengerTabs = () => {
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
                },
                tabBarStyle: {
                    backgroundColor: colors.white,
                    borderTopWidth: 0,
                    height: 75 + (Platform.OS === 'ios' ? insets.bottom : 10),
                    paddingBottom: Platform.OS === 'ios' ? insets.bottom : 12,
                    paddingTop: 12,
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    borderTopLeftRadius: 30,
                    borderTopRightRadius: 30,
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
                name="Home"
                component={VoyageSearchScreen}
                options={{
                    tabBarLabel: 'Accueil',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/home.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Search"
                component={SearchScreen}
                options={{
                    tabBarLabel: 'Rechercher',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/search.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Trips"
                component={TripsScreen}
                options={{
                    tabBarLabel: 'Mes Trajets',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/marker.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Messages"
                component={MessagesScreen}
                options={{
                    tabBarLabel: 'Messages',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/message.png')} {...props} />
                }}
            />

            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{
                    tabBarLabel: 'Profil',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/profile.png')} {...props} />
                }}
            />
        </Tab.Navigator>
    );
};

const styles = StyleSheet.create({
    iconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    }
});

export default PassengerTabs;