import React, { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/authStore';

import { useSocket } from '../hooks/useSocket';
import { useBookingNotifications } from '../hooks/useBookingNotifications';
// Navigators
import AuthStack from './AuthStack';
import PassengerTabs from './PassengerTabs';
import DriverTabs from './DriverTabs';
import VerificationStack from './VerificationStack';

// Shared/Common Screens (Organized by primary role)
import SplashScreen from '../screens/SplashScreen';
import AuthFlowScreen from '../screens/auth/AuthFlowScreen';
import { VerificationModal } from '../components/shared/VerificationModal';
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
import CreateTripRequestScreen from '../screens/passenger/CreateTripRequestScreen';
import TripRequestsScreen from '../screens/driver/TripRequestsScreen';
import EarningsScreen from '../screens/driver/EarningsScreen';
import PassengerHomeScreen from '../screens/passenger/PassengerHomeScreen';
import VoyageSearchScreen from '../screens/passenger/VoyageSearchScreen';
import EditVehicleScreen from '../screens/driver/EditVehicleScreen';

const Stack = createNativeStackNavigator();

const AppNavigator = () => {
  useSocket(); // Initialize global singleton socket
  useBookingNotifications(); // Listener for carpool bookings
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

  if (!isAuthenticated || !user || user.firstName === 'Utilisateur' || !user.firstName) {
    return <AuthStack />;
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
    <>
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
            name="EditVehicle"
            component={EditVehicleScreen}
            options={{ title: 'Modifier le véhicule' }}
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
          <Stack.Screen
            name="CreateTripRequest"
            component={CreateTripRequestScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DriverEarnings"
            component={EarningsScreen}
            options={{ title: 'Mes gains' }}
          />
          <Stack.Screen
            name="TripRequests"
            component={TripRequestsScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="TripManage"
            component={TripManageScreen}
            options={{ title: 'Gérer le trajet' }}
          />
          <Stack.Screen
            name="VTC"
            component={PassengerHomeScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="VoyageSearch"
            component={VoyageSearchScreen}
            options={{ headerShown: false }}
          />
        </Stack.Group>

        <Stack.Screen
          name="Verification"
          component={VerificationStack}
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
      </Stack.Navigator>

      {/* Global Modals */}
      <VerificationModal />
    </>
  );
};

export default AppNavigator;
