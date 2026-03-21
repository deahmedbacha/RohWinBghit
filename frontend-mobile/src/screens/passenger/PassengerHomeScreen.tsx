import React, { useState, useEffect, useRef, memo, useCallback } from 'react'
import {
    View, StyleSheet, TouchableOpacity,
    Animated, ActivityIndicator, KeyboardAvoidingView,
    Platform, Alert, StatusBar
} from 'react-native'
import Mapbox, { isMapboxAvailable, MapboxCameraRef } from '../../services/mapbox'
import { Image } from 'expo-image'
import * as Haptics from 'expo-haptics'
import { useNavigation } from '@react-navigation/native'
import { Plus, Navigation as NavIcon, Search, Clock } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useAuthStore } from '../../store/authStore'
import { usePassengerRide } from '../../hooks/usePassengerRide'
import http from '../../services/http'
import { useTheme } from '../../context/ThemeContext'
import { spacing, shadows } from '../../constants/theme'
import { Typography, Card, Button, Avatar } from '../../components/index'

// ── UTILS ──────────────────────────────────────────────────────────────────

const fmtEta = (s: number) => {
    if (s < 60) return `${s} sec`
    return `${Math.ceil(s / 60)} min`
}

// ── SUB-COMPONENTS ─────────────────────────────────────────────────────────

const AddressSummary = memo(({ pickup, dropoff }: { pickup: string; dropoff: string }) => {
    const { colors: C } = useTheme()
    return (
        <Card style={{ padding: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.sm }}>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <View style={{ alignItems: 'center', justifyContent: 'center', width: 12 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary }} />
                    <View style={{ width: 1, height: 24, backgroundColor: C.primaryLight, marginVertical: 4 }} />
                    <View style={{ width: 8, height: 8, borderRadius: 2, borderWidth: 2, borderColor: C.textMuted }} />
                </View>
                <View style={{ flex: 1, gap: spacing.sm }}>
                    <Typography variant="body" numberOfLines={1} style={{ color: C.textSecondary }}>{pickup || "Alger Centre"}</Typography>
                    <View style={{ height: 1, backgroundColor: C.borderLight, width: '100%' }} />
                    <Typography variant="bodyBold" numberOfLines={1} style={{ color: C.textPrimary }}>{dropoff || "Destination"}</Typography>
                </View>
            </View>
        </Card>
    )
})

const FareEstimateCard = memo(({
    fare, onBook
}: {
    fare: number
    onBook: () => void
}) => {
    const { colors: C } = useTheme()
    const [selectedType, setSelectedType] = useState('confort')

    const options = [
        { id: 'eco', name: 'Eco', price: Math.round(fare * 0.8), time: '4 min', image: 'https://lh3.googleusercontent.com/aid-public/AB6AXuDFyNewga7crTROBQ59N9i4VhMgyTYhmorEPYWZ0aTUC2ikb1HK8Yoi7Wn7PZEm8ackjXEqjIqLpQCa67iWpRLVQSa9OIqDurToXtymIp8hCnR4cV2HCCBZ4H33rW0yIWv4oyryWm35xYeqImB44NAsQx4nWJ433cY8qfrRSqjQvbPuL-4xd5fKzs1miDJI0EiBpaCKSUEV_KmAogvdP1pzcsvw9YChvQDaaFsPO7L5HMQ_57KfDnI_elJdtqN9iaom8xCf-v1j5Xs' },
        { id: 'confort', name: 'Confort', price: Math.round(fare), time: '6 min', image: 'https://lh3.googleusercontent.com/aid-public/AB6AXuDIoStKjaGpXNc6QxfNjqqxyjKtO-EPIjwsl0woz2pru9_pmyckLK1ZHxp7IKlaD4VvOpRRooFpKsajyfXeIKcHQN0W_wfJ9ulvWjL7qYGqTmMwCTdC3O0vghK0lfNj69ZC49_k3p0N6Y2KMsua5FByXJRFo2VqSUGAqH0MePcxpfs5t05XR9YWtSxxesJgWrzxCYiaddRR03JWOX_0AyZxmJEo2rDvmCxhaBlwOrgp12AJM5TITfw5tAA6iAcxZa5pF8A7PoL_B1w', promo: 'MEILLEUR PRIX' },
        { id: 'premium', name: 'Premium', price: Math.round(fare * 1.5), time: '9 min', image: 'https://lh3.googleusercontent.com/aid-public/AB6AXuBVi-rjm_6KzmhPa72SPDfcP-QxLjtcwm1XyfThGoNXfuUTXSfZXD-7iyYxne9qERz4UOaHNZcWIkij5I5kwDc2KHA11rxwXBSxGC1qvBfQ5fMiLAYvXKFmunJoEM6mYdw-HjFh1oSh2mKSRGGsheV8uoraCHzD6u1-SmtkD_N8Uy29akopuWSxsqMnkITQwK1LxS6fwJ1Pj_5TA-0i2D0J-mKpUphOnKK2mnLMVUV3RYiZLWLbQZ7zMoxCh0JlWE39M7TBQGwKipk' },
    ]

    return (
        <Card style={{ padding: spacing.lg }}>
            <Typography variant="h5" style={{ color: C.textPrimary, marginBottom: spacing.md }}>Choisissez votre trajet</Typography>

            <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
                {options.map((opt) => (
                    <TouchableOpacity
                        key={opt.id}
                        onPress={() => setSelectedType(opt.id)}
                    >
                        <Card style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing.md,
                            padding: spacing.md,
                            borderColor: selectedType === opt.id ? C.primary : 'rgba(0,0,0,0.05)',
                            borderWidth: selectedType === opt.id ? 2 : 1,
                            backgroundColor: selectedType === opt.id ? C.primaryLighter : C.surface
                        }}>
                            <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: selectedType === opt.id ? C.primary : C.primaryDim, alignItems: 'center', justifyContent: 'center' }}>
                                <Image source={{ uri: opt.image }} style={{ width: 44, height: 44 }} contentFit="contain" />
                            </View>
                            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <View>
                                    <Typography variant="bodyBold" style={{ color: C.textPrimary }}>{opt.name}</Typography>
                                    <Typography variant="micro" style={{ color: C.textSecondary }}>Arrivée {opt.time}</Typography>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Typography variant="h5" style={{ color: C.textPrimary }}>{opt.price} DA</Typography>
                                    {opt.promo && <View style={{ backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 }}><Typography variant="micro" style={{ color: '#fff' }}>CONSEILLÉ</Typography></View>}
                                </View>
                            </View>
                        </Card>
                    </TouchableOpacity>
                ))}
            </View>

            <Button
                label="Commander maintenant"
                onPress={onBook}
                variant="primary"
                fullWidth
            />
        </Card>
    )
})

const DriverCard = memo(({ onCancel }: { onCancel: () => void }) => {
    const { driver, driverLoc, rideStatus, canCancel } = usePassengerRide()
    const { colors: C } = useTheme()
    if (!driver) return null

    const statusText: Record<string, string> = {
        matched: `En route · ${driverLoc ? fmtEta(driverLoc.eta) : '...'}`,
        driver_arriving: 'Votre chauffeur est arrivé ! 📍',
        in_progress: 'Course en cours...',
    }

    return (
        <Card style={{ padding: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
                <Avatar
                    size="lg"
                    name={`${driver.firstName} ${driver.lastName}`}
                    uri={driver.avatarUrl ?? undefined}
                />
                <View style={{ flex: 1 }}>
                    <Typography variant="h5" style={{ color: C.textPrimary }}>{driver.firstName} {driver.lastName}</Typography>
                    <Typography variant="body" style={{ color: C.textSecondary }}>
                        {driver.vehicle.color} {driver.vehicle.make} {driver.vehicle.model}
                    </Typography>
                    <Typography variant="micro" style={{ color: C.textMuted }}>{driver.vehicle.plateNumber}</Typography>
                </View>
                <View style={{ alignItems: 'center' }}>
                    <Typography variant="h5" style={{ color: C.success, fontWeight: '800' }}>{driverLoc ? fmtEta(driverLoc.eta) : '—'}</Typography>
                    <Typography variant="caption" style={{ color: C.textSecondary }}>ETA</Typography>
                </View>
            </View>

            <Typography variant="bodyBold" style={{ color: C.primary, marginBottom: spacing.sm }}>{statusText[rideStatus] ?? ''}</Typography>

            {canCancel && (
                <Button
                    variant="outline"
                    label="Annuler la course"
                    onPress={onCancel}
                />
            )}
        </Card>
    )
})

const SearchingOverlay = memo(({ fare, onCancel }: { fare: number | null; onCancel: () => void }) => {
    const pulse = useRef(new Animated.Value(1)).current
    const { colors: C } = useTheme()
    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1.15, duration: 800, useNativeDriver: true }),
                Animated.timing(pulse, { toValue: 1.0, duration: 800, useNativeDriver: true }),
            ])
        ).start()
    }, [])

    return (
        <Card style={{ padding: spacing.lg, alignItems: 'center' }}>
            <Animated.Text style={[{ fontSize: 48, marginBottom: spacing.sm }, { transform: [{ scale: pulse }] }]}>🔍</Animated.Text>
            <Typography variant="h5" style={{ color: C.textPrimary, marginBottom: spacing.xxs }}>Recherche d'un chauffeur...</Typography>
            {fare != null && (
                <Typography variant="body" style={{ color: C.textSecondary, marginBottom: spacing.md }}>Tarif estimé: {Math.round(fare)} DA</Typography>
            )}
            <Button
                variant="outline"
                label="Annuler"
                onPress={onCancel}
            />
        </Card>
    )
})

// ── MAIN SCREEN ────────────────────────────────────────────────────────────

export default function PassengerHomeScreen() {
    const nav = useNavigation<any>()
    const insets = useSafeAreaInsets()
    const { colors: C } = useTheme()
    const { user } = useAuthStore()
    const mapRef = useRef<MapboxCameraRef>(null)

    const {
        rideStatus, estimatedFare, driver, driverLoc,
        isSearching, isMatched, isInProgress, isCompleted, isCancelled, canCancel,
        requestRide, cancelRide, resetRide,
    } = usePassengerRide()

    // Mock data for search (usually from search screen)
    const [pickupAddr] = useState('Votre position')
    const [dropoffAddr] = useState('')

    const handleCreateTrip = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        nav.navigate('CreateTripRequest')
    }

    const handleCancel = () => {
        Alert.alert("Annuler la course ?", "Voulez-vous vraiment annuler ?", [
            { text: "Non", style: "cancel" },
            { text: "Oui", style: "destructive", onPress: cancelRide }
        ])
    }

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

            <View style={styles.mapWrap}>
                {isMapboxAvailable() ? (
                    <Mapbox userLocation cameraRef={mapRef} />
                ) : (
                    <View style={[styles.mapPlaceholder, { backgroundColor: C.background }]}>
                        <Typography variant="body" style={{ color: C.textSecondary }}>Carte non disponible</Typography>
                    </View>
                )}
            </View>

            {/* Header */}
            {rideStatus === 'idle' && (
                <View style={[styles.idleHeader, { top: insets.top + 10 }]}>
                    <TouchableOpacity onPress={() => nav.openDrawer()} style={[styles.menuBtn, { backgroundColor: C.surface, ...shadows.sm }]}>
                        <Plus size={24} color={C.textPrimary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={handleCreateTrip}
                        style={[styles.searchBar, { backgroundColor: C.surface, ...shadows.md }]}
                    >
                        <Search size={20} color={C.primary} />
                        <Typography variant="body" style={{ color: C.textSecondary, flex: 1, marginLeft: spacing.sm }}>Où allez-vous ?</Typography>
                        <Clock size={18} color={C.textMuted} />
                    </TouchableOpacity>
                </View>
            )}

            {/* Address Summary Overlay */}
            {rideStatus === 'idle' && estimatedFare && dropoffAddr && (
                <View style={{ position: 'absolute', top: insets.top + 80, left: 16, right: 16 }}>
                    <AddressSummary pickup={pickupAddr} dropoff={dropoffAddr} />
                </View>
            )}

            {/* Content Area */}
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.bottomOverlay, { bottom: insets.bottom + 20 }]}>
                {rideStatus === 'idle' && estimatedFare && (
                    <FareEstimateCard
                        fare={estimatedFare}
                        onBook={() => requestRide({
                            pickupLat: 36.7538, pickupLng: 3.0588, pickupAddress: pickupAddr,
                            dropoffLat: 36.7372, dropoffLng: 3.0865, dropoffAddress: dropoffAddr,
                            paymentMethod: 'cash'
                        })}
                    />
                )}

                {isSearching && (
                    <SearchingOverlay fare={estimatedFare} onCancel={handleCancel} />
                )}

                {(isMatched || isInProgress) && (
                    <DriverCard onCancel={handleCancel} />
                )}

                {isCompleted && (
                    <Card style={{ padding: spacing.lg, alignItems: 'center' }}>
                        <Typography variant="h3" style={{ color: C.success, marginBottom: spacing.xs }}>Course terminée !</Typography>
                        <Typography variant="body" style={{ color: C.textSecondary, marginBottom: spacing.md }}>Merci d'avoir voyagé avec nous.</Typography>
                        <Button label="Retour" onPress={resetRide} fullWidth />
                    </Card>
                )}

                {isCancelled && (
                    <Card style={{ padding: spacing.lg, alignItems: 'center' }}>
                        <Typography variant="h3" style={{ color: C.danger, marginBottom: spacing.xs }}>Course annulée</Typography>
                        <Typography variant="body" style={{ color: C.textSecondary, marginBottom: spacing.md }}>La course a été annulée.</Typography>
                        <Button label="Compris" onPress={resetRide} fullWidth />
                    </Card>
                )}
            </KeyboardAvoidingView>

            {/* Floating FAB */}
            {rideStatus === 'idle' && !estimatedFare && (
                <TouchableOpacity
                    style={[styles.fab, { backgroundColor: C.surface, ...shadows.sm, bottom: insets.bottom + 100 }]}
                    onPress={() => mapRef.current?.setCamera({ centerCoordinate: [3.0588, 36.7538], zoomLevel: 14 })}
                >
                    <NavIcon size={22} color={C.primary} />
                </TouchableOpacity>
            )}
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    mapWrap: { flex: 1 },
    mapPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    idleHeader: {
        position: 'absolute',
        left: 20,
        right: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        zIndex: 10,
    },
    menuBtn: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    searchBar: {
        flex: 1,
        height: 52,
        borderRadius: 26,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
    },
    bottomOverlay: {
        position: 'absolute',
        left: 16,
        right: 16,
        zIndex: 20,
    },
    fab: {
        position: 'absolute',
        right: 20,
        width: 50,
        height: 50,
        borderRadius: 25,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 15,
    }
})
