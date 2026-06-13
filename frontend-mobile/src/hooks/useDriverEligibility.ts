// hooks/useDriverEligibility.ts
// A driver may only publish trips when their identity is verified AND
// they own at least one admin-verified vehicle. Mirrors the server-side
// gate in trips.controller.create (IDENTITY_NOT_VERIFIED / NO_VERIFIED_VEHICLE).
import { useQuery } from '@tanstack/react-query';
import { useUserStore } from '../store/userStore';
import { vehiclesApi } from '../services/api';

export interface DriverEligibility {
    loading: boolean;
    identityVerified: boolean;
    hasVehicle: boolean;
    hasVerifiedVehicle: boolean;
    canPublish: boolean;
}

export function useDriverEligibility(): DriverEligibility {
    const identityStatus = useUserStore(s => s.identityStatus);

    const { data, isLoading } = useQuery({
        queryKey: ['driver-vehicles'],
        queryFn: async () => {
            const res = await vehiclesApi.getMyVehicles();
            return res.data?.data ?? res.data ?? [];
        },
    });

    const vehicles: any[] = Array.isArray(data) ? data : [];
    const identityVerified = identityStatus === 'verified' || identityStatus === 'approved';
    const hasVehicle = vehicles.length > 0;
    const hasVerifiedVehicle = vehicles.some(v => v.is_verified || v.isVerified);

    return {
        loading: isLoading,
        identityVerified,
        hasVehicle,
        hasVerifiedVehicle,
        canPublish: identityVerified && hasVerifiedVehicle,
    };
}
