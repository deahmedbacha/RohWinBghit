import React, { useEffect, useState } from 'react'
import { View } from 'react-native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useAuthStore } from '../store/authStore'
import { Ionicons } from '@expo/vector-icons'

// Screens — Auth
import SplashScreen from '../screens/SplashScreen'
import OnboardingScreen from '../screens/OnboardingScreen'
import LoginScreen from '../screens/auth/LoginScreen'
import RegisterScreen from '../screens/auth/RegisterScreen'

// Screens — Passenger (shared)
import HomeScreen from '../screens/main/HomeScreen'
import SearchScreen from '../screens/main/SearchScreen'
import TripsScreen from '../screens/main/TripsScreen'
import MessagesScreen from '../screens/main/MessagesScreen'
import ProfileScreen from '../screens/main/ProfileScreen'
import TripDetailsScreen from '../screens/main/TripDetailsScreen'
import BookingScreen from '../screens/passenger/BookingScreen'
import TicketScreen from '../screens/passenger/TicketScreen'
import SearchResultsScreen from '../screens/main/SearchResultsScreen'

// Screens — Driver
import PublishTripScreen from '../screens/driver/PublishTripScreen'
import DriverDashboardScreen from '../screens/driver/DriverDashboardScreen'
import DriverTripsScreen from '../screens/driver/DriverTripsScreen'
import DriverWalletScreen from '../screens/driver/DriverWalletScreen'
import DriverVehiclesScreen from '../screens/driver/DriverVehiclesScreen'
import TripManageScreen from '../screens/driver/TripManageScreen'

const Stack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()

// ─── Passenger Tab Navigator ────────────────────────────────
const PassengerTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home'

          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline'
          else if (route.name === 'Search') iconName = focused ? 'search' : 'search-outline'
          else if (route.name === 'Trips') iconName = focused ? 'car' : 'car-outline'
          else if (route.name === 'Messages') iconName = focused ? 'chatbubble' : 'chatbubble-outline'
          else if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline'

          return <Ionicons name={iconName} size={size} color={color} />
        },
        tabBarActiveTintColor: '#10b981',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: { paddingBottom: 8, paddingTop: 8, height: 64 },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Accueil' }} />
      <Tab.Screen name="Search" component={SearchScreen} options={{ title: 'Rechercher' }} />
      <Tab.Screen name="Trips" component={TripsScreen} options={{ title: 'Mes trajets' }} />
      <Tab.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  )
}

// ─── Driver Tab Navigator ───────────────────────────────────
const DriverTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home'

          if (route.name === 'Dashboard') iconName = focused ? 'grid' : 'grid-outline'
          else if (route.name === 'DriverTrips') iconName = focused ? 'map' : 'map-outline'
          else if (route.name === 'PublishTrip') iconName = 'add-circle'
          else if (route.name === 'Wallet') iconName = focused ? 'wallet' : 'wallet-outline'
          else if (route.name === 'DriverProfile') iconName = focused ? 'person' : 'person-outline'

          return (
            <Ionicons
              name={iconName}
              size={route.name === 'PublishTrip' ? 32 : size}
              color={route.name === 'PublishTrip' ? '#10b981' : color}
            />
          )
        },
        tabBarActiveTintColor: '#10b981',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: { paddingBottom: 8, paddingTop: 8, height: 64 },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Dashboard" component={DriverDashboardScreen} options={{ title: 'Dashboard' }} />
      <Tab.Screen name="DriverTrips" component={DriverTripsScreen} options={{ title: 'Trajets' }} />
      <Tab.Screen
        name="PublishTrip"
        component={PublishTripScreen}
        options={{ title: 'Publier' }}
      />
      <Tab.Screen name="Wallet" component={DriverWalletScreen} options={{ title: 'Portefeuille' }} />
      <Tab.Screen name="DriverProfile" component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  )
}

// ─── Main App Navigator ─────────────────────────────────────
const AppNavigator = () => {
  const { isAuthenticated, isLoading, hasSeenOnboarding, user } = useAuthStore()
  const [showSplash, setShowSplash] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000)
    return () => clearTimeout(timer)
  }, [])

  if (showSplash || isLoading) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
      </Stack.Navigator>
    )
  }

  // Choose tabs based on role
  const MainTabsComponent = user?.role === 'driver' ? DriverTabs : PassengerTabs

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!hasSeenOnboarding ? (
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      ) : !isAuthenticated ? (
        // Auth Stack
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      ) : (
        // Main App Stack
        <>
          <Stack.Screen name="Main" component={MainTabsComponent} />
          <Stack.Screen
            name="TripDetails"
            component={TripDetailsScreen}
            options={{ headerShown: true, title: 'Détails du trajet' }}
          />
          <Stack.Screen
            name="SearchResults"
            component={SearchResultsScreen}
            options={{ headerShown: true, title: 'Résultats' }}
          />
          <Stack.Screen
            name="Booking"
            component={BookingScreen}
            options={{ headerShown: true, title: 'Réservation' }}
          />
          <Stack.Screen
            name="Ticket"
            component={TicketScreen}
            options={{ headerShown: true, title: 'Mon billet' }}
          />
          {/* Driver-specific stack screens */}
          <Stack.Screen
            name="TripManage"
            component={TripManageScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DriverVehicles"
            component={DriverVehiclesScreen}
            options={{ headerShown: true, title: 'Mes véhicules' }}
          />
        </>
      )}
    </Stack.Navigator>
  )
}

export default AppNavigator
