import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { VerificationIntroScreen } from '../screens/verification/VerificationIntroScreen';
import { IDCardCaptureScreen } from '../screens/verification/IDCardCaptureScreen';
import { FaceCaptureScreen } from '../screens/verification/FaceCaptureScreen';
import { LivenessCaptureScreen } from '../screens/verification/LivenessCaptureScreen';
import { VerificationPendingScreen } from '../screens/verification/VerificationPendingScreen';
import { VerificationRejectedScreen } from '../screens/verification/VerificationRejectedScreen';

const Stack = createNativeStackNavigator();

export default function VerificationStack() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            <Stack.Screen name="VerificationIntro" component={VerificationIntroScreen} />
            <Stack.Screen name="IDCardCapture" component={IDCardCaptureScreen} />
            <Stack.Screen name="FaceCapture" component={FaceCaptureScreen} />
            <Stack.Screen name="LivenessCapture" component={LivenessCaptureScreen} />
            <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />
            <Stack.Screen name="VerificationRejected" component={VerificationRejectedScreen} />
        </Stack.Navigator>
    );
}
