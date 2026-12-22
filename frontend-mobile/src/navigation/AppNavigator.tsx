import React, { useEffect, useRef } from 'react';
import type { NavigationContainerRef } from '@react-navigation/native';
import { useAuthStore } from '../store/authStore';
import { useRideStore } from '../store/rideStore';
import AuthStack from './AuthStack';
import PassengerStack from './PassengerStack';
import DriverStack from './DriverStack';
import { useSocket } from '../hooks/useSocket';
import { useNotificationListeners } from '../hooks/useNotificationListeners';

const AppNavigator = () => {
    const { isAuthenticated, user, refreshMe } = useAuthStore();
    const socketConnected = useRideStore((s) => s.socketConnected);
    const navigationRef = useRef<NavigationContainerRef<any>>(null);

    // 🔥 Establish global singleton Socket.io connection (auto-connects if token exists)
    useSocket();

    // 🔔 Register push notification listeners (foreground display + tap navigation)
    useNotificationListeners(navigationRef);

    // Started offline with a minimal profile: complete it once connected
    useEffect(() => {
        if (socketConnected && isAuthenticated && !user?.phone) refreshMe();
    }, [socketConnected]);

    // Force profile completion if first name is placeholder
    if (!isAuthenticated || (user && (!user.firstName || user.firstName === 'Utilisateur'))) {
        return <AuthStack />;
    }

    // Role-based navigation
    if (user?.role === 'admin') return <PassengerStack />;
    if (user?.role === 'driver') return <DriverStack />;
    return <PassengerStack />;
};

export default AppNavigator;
