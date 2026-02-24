import React from 'react';
import { View, StyleSheet } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { Typography } from '../common/Typography';
import { colors } from '../../constants/theme';

export default function MapView({ children, ...props }: any) {
    return (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' }]}>
            <MapPin size={48} color={colors.primary} />
            <Typography variant="bodyMedium" style={{ marginTop: 16 }}>Carte indisponible sur Web</Typography>
        </View>
    );
}

export const Marker = ({ children, ...props }: any) => <View {...props}>{children}</View>;
export const PROVIDER_GOOGLE = 'google';
export const Polyline = (props: any) => null;
export const MapViewDirections = (props: any) => null;
