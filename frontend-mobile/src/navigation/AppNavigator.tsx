import React from 'react';
import { useAuthStore } from '../store/authStore';
import AuthStack from './AuthStack';
import PassengerStack from './PassengerStack';
import DriverStack from './DriverStack';
import VerificationStack from './VerificationStack';
import { useSocket } from '../hooks/useSocket';

const AppNavigator = () => {
    const { isAuthenticated, user, hasSkippedVerification } = useAuthStore();
    
    // 🔥 Establish global singleton Socket.io connection (auto-connects if token exists)
    useSocket();

    if (!isAuthenticated) {
        return <AuthStack />;
    }

    // Role-based navigation
    if (user?.role === 'admin') return <PassengerStack />; // admin uses passenger UI on mobile (explicit)
    if (user?.role === 'driver') {
        return <DriverStack />;
    }

    return <PassengerStack />;
};

export default AppNavigator;
