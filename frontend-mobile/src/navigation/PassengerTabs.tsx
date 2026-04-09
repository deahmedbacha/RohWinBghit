import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import { radius, shadows, spacing } from '../constants/theme';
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

const TabIcon = ({ imageSource, focused, colors }: any) => (
    <View style={styles.iconWrap}>
        <View style={[styles.iconContainer, focused && { backgroundColor: colors.primary + '15' }]}>
            <Image
                source={imageSource}
                style={{ width: 24, height: 24 }}
                tintColor={focused ? colors.primary : colors.textSecondary}
                contentFit="contain"
            />
        </View>
        {focused && <View style={[styles.activeIndicator, { backgroundColor: colors.primary }]} />}
    </View>
);

const PassengerTabs = () => {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();

    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: true,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textSecondary,
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: '700',
                    marginBottom: 4,
                },
                tabBarStyle: {
                    backgroundColor: isDark ? 'rgba(30, 30, 34, 0.95)' : colors.surface,
                    borderTopWidth: 0,
                    height: 64,
                    paddingBottom: 4,
                    paddingTop: 4,
                    position: 'absolute',
                    bottom: Platform.OS === 'ios' ? insets.bottom || 40 : 50,
                    left: 20,
                    right: 20,
                    borderRadius: 32,
                    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
                    borderColor: isDark ? 'rgba(46,139,74,0.15)' : 'transparent',
                    ...Platform.select({
                        ios: {
                            shadowColor: isDark ? colors.primary : '#000',
                            shadowOffset: { width: 0, height: isDark ? -2 : 4 },
                            shadowOpacity: isDark ? 0.12 : 0.1,
                            shadowRadius: isDark ? 12 : 16,
                        },
                        android: { elevation: 15 },
                    }),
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
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/home.png')} colors={colors} {...props} />,
                }}
            />
            <Tab.Screen
                name="Search"
                component={SearchScreen}
                options={{
                    tabBarLabel: 'Recherche',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/search.png')} colors={colors} {...props} />,
                }}
            />
            <Tab.Screen
                name="Trips"
                component={TripsScreen}
                options={{
                    tabBarLabel: 'Trajets',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/marker.png')} colors={colors} {...props} />,
                }}
            />
            <Tab.Screen
                name="Messages"
                component={MessagesScreen}
                options={{
                    tabBarLabel: 'Messages',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/message.png')} colors={colors} {...props} />,
                }}
            />
            <Tab.Screen
                name="Profile"
                component={ProfileScreen}
                options={{
                    tabBarLabel: 'Profil',
                    tabBarIcon: (props) => <TabIcon imageSource={require('../Image/zellige_icons/profile.png')} colors={colors} {...props} />,
                }}
            />
        </Tab.Navigator>
    );
};

const styles = StyleSheet.create({
    iconWrap: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconContainer: {
        width: 40,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
    },
    activeIndicator: {
        width: 4,
        height: 4,
        borderRadius: 2,
        marginTop: 2,
    },
});

export default PassengerTabs;
