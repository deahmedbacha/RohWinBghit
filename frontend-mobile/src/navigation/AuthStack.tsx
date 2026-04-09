import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AuthFlowScreen from '../screens/auth/AuthFlowScreen';
import LoginScreen from '../screens/auth/LoginScreen';

const Stack = createNativeStackNavigator();

const AuthStack = () => {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Login">
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="AuthFlow" component={AuthFlowScreen} />
        </Stack.Navigator>
    );
};

export default AuthStack;
