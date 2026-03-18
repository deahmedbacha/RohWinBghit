import React from 'react';
import { useAuthStore } from '../store/authStore';
import AuthStack from './AuthStack';
import PassengerStack from './PassengerStack';
import DriverStack from './DriverStack';
import VerificationStack from './VerificationStack';

const AppNavigator = () => {
    const { isAuthenticated, user, hasSkippedVerification } = useAuthStore();

    if (!isAuthenticated) {
        return <AuthStack />;
    }

    // Role-based navigation
    if (user?.role === 'driver') {
        return <DriverStack />;
    }

    return <PassengerStack />;
};

export default AppNavigator;
