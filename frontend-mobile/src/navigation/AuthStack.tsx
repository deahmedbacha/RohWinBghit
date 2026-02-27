import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AuthFlowScreen from '../screens/auth/AuthFlowScreen';

const Stack = createNativeStackNavigator();

const AuthStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="AuthFlow" component={AuthFlowScreen} />
        </Stack.Navigator>
    );
};

export default AuthStack;
