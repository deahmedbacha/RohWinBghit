import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Home, Search, Car, MessageCircle, User } from 'lucide-react-native';
import { colors, spacing, radius, shadows } from '../constants/theme';

// Screens
import HomeScreen from '../screens/passenger/HomeScreen';
import SearchScreen from '../screens/passenger/SearchScreen';
import TripsScreen from '../screens/passenger/TripsScreen';
import MessagesScreen from '../screens/passenger/MessagesScreen';
import ProfileScreen from '../screens/passenger/ProfileScreen';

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

const PassengerTabs = () => {
    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: true,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textMuted,
                tabBarLabelStyle: {
                    fontSize: 11,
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
                name="Home"
                component={HomeScreen}
                options={{
                    tabBarLabel: 'Accueil',
                    tabBarIcon: (props) => <TabIcon Icon={Home} {...props} />
                }}
            />
            <Tab.Screen
                name="Trips"
                component={TripsScreen}
                options={{
                    tabBarLabel: 'Trajets',
                    tabBarIcon: (props) => <TabIcon Icon={Car} {...props} />
                }}
            />
            <Tab.Screen
                name="Search"
                component={SearchScreen}
                options={{
                    tabBarLabel: '',
                    tabBarIcon: (props) => <TabIcon Icon={Search} isMain {...props} />
                }}
            />
            <Tab.Screen
                name="Messages"
                component={MessagesScreen}
                options={{
                    tabBarLabel: 'Messages',
                    tabBarIcon: (props) => <TabIcon Icon={MessageCircle} {...props} />
                }}
            />
            <Tab.Screen
                name="Profile"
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

export default PassengerTabs;
