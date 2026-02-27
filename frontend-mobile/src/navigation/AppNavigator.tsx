import React, { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/authStore';

// Navigators
import AuthStack from './AuthStack';
import PassengerTabs from './PassengerTabs';
import DriverTabs from './DriverTabs';

// Shared/Common Screens (Organized by primary role)
import SplashScreen from '../screens/SplashScreen';
import AuthFlowScreen from '../screens/auth/AuthFlowScreen';
import TripDetailsScreen from '../screens/passenger/TripDetailsScreen';
import BookingScreen from '../screens/passenger/BookingScreen';
import TicketScreen from '../screens/passenger/TicketScreen';
import SearchResultsScreen from '../screens/passenger/SearchResultsScreen';
import TripManageScreen from '../screens/driver/TripManageScreen';
import DriverVehiclesScreen from '../screens/driver/DriverVehiclesScreen';
import AddVehicleScreen from '../screens/driver/AddVehicleScreen';
import DriverDocumentsScreen from '../screens/driver/DriverDocumentsScreen';
import TechnicalVerificationScreen from '../screens/driver/TechnicalVerificationScreen';
import ChatDetailScreen from '../screens/ChatDetailScreen';

const Stack = createNativeStackNavigator();

const AppNavigator = () => {
  const { isAuthenticated, isLoading, user } = useAuthStore();
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (showSplash || isLoading) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
      </Stack.Navigator>
    );
  }

  if (!isAuthenticated || !user) {
    return <AuthStack />;
  }

  // Intercept users created via OTP placeholder who need to complete their profile
  if (user.firstName === 'Utilisateur' || !user.firstName) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen
          name="ProfileSetup"
          component={AuthFlowScreen}
          initialParams={{ mode: user.role }}
        />
      </Stack.Navigator>
    );
  }

  // Driver non vérifié → forcer documents
  if (user.role === 'driver' && user.verificationStatus !== 'approved') {
    return (
      <Stack.Navigator>
        <Stack.Screen
          name="DriverDocuments"
          component={DriverDocumentsScreen}
          options={{ title: 'Vérification Requise', headerLeft: () => null }}
        />
      </Stack.Navigator>
    );
  }

  // Explicit Role-Based Switch Case
  const renderRoleStack = () => {
    switch (user.role) {
      case 'driver':
        return <Stack.Screen name="Main" component={DriverTabs} />;
      case 'passenger':
      default:
        return <Stack.Screen name="Main" component={PassengerTabs} />;
    }
  };

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {renderRoleStack()}

      {/* Context-Specific Stacks (No crossover logic inside screens) */}
      <Stack.Group screenOptions={{ headerShown: true }}>
        <Stack.Screen
          name="TripDetails"
          component={TripDetailsScreen}
          options={{ title: 'Détails du trajet' }}
        />
        <Stack.Screen
          name="SearchResults"
          component={SearchResultsScreen}
          options={{ title: 'Résultats' }}
        />
        <Stack.Screen
          name="Booking"
          component={BookingScreen}
          options={{ title: 'Réservation' }}
        />
        <Stack.Screen
          name="Ticket"
          component={TicketScreen}
          options={{ title: 'Mon billet' }}
        />
        <Stack.Screen
          name="DriverVehicles"
          component={DriverVehiclesScreen}
          options={{ title: 'Mes véhicules' }}
        />
        <Stack.Screen
          name="AddVehicle"
          component={AddVehicleScreen}
          options={{ title: 'Ajouter un véhicule' }}
        />
        <Stack.Screen
          name="ChatDetail"
          component={ChatDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="DriverDocuments"
          component={DriverDocumentsScreen}
          options={{ title: 'Documents' }}
        />
        <Stack.Screen
          name="TechnicalVerification"
          component={TechnicalVerificationScreen}
          options={{ title: 'Vérification technique' }}
        />
      </Stack.Group>

      <Stack.Screen
        name="TripManage"
        component={TripManageScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
};

export default AppNavigator;
