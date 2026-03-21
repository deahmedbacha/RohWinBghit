import { useState, useCallback, useEffect } from 'react';
import { WaypointInput } from '../types';

interface UseWaypointsProps {
    initialPrice: number;
    initialWaypoints?: WaypointInput[];
    onWaypointsChange?: (waypoints: WaypointInput[]) => void;
}

export const useWaypoints = ({ initialPrice, initialWaypoints = [], onWaypointsChange }: UseWaypointsProps) => {
    const [waypoints, setWaypoints] = useState<WaypointInput[]>(initialWaypoints);
    const [basePrice, setBasePrice] = useState<number>(initialPrice);
    const [isRecalculating, setIsRecalculating] = useState(false);

    // Sync basePrice if initialPrice changes from outside
    useEffect(() => {
        if (initialPrice !== basePrice) {
            setBasePrice(initialPrice);
            recalculatePrices(waypoints, initialPrice);
        }
    }, [initialPrice]);

    const recalculatePrices = useCallback((currentWaypoints: WaypointInput[], totalTripPrice: number) => {
        if (currentWaypoints.length === 0) {
            setWaypoints([]);
            if (onWaypointsChange) onWaypointsChange([]);
            return;
        }

        setIsRecalculating(true);

        // Simple proportional calculation based on order for now.
        // In a real app, this might use distance matrix APIs.
        const segments = currentWaypoints.length + 1;
        const pricePerSegment = Math.round(totalTripPrice / segments);

        const updatedWaypoints = currentWaypoints.map((wp, index) => {
            // Price from origin to this waypoint
            const priceFromOrigin = pricePerSegment * (index + 1);
            return {
                ...wp,
                priceFromHere: totalTripPrice - priceFromOrigin, // Price from this WP to destination
                stopOrder: index + 1
            };
        });

        setWaypoints(updatedWaypoints);
        if (onWaypointsChange) {
            onWaypointsChange(updatedWaypoints);
        }

        // Hide recalculating badge after a short delay
        setTimeout(() => {
            setIsRecalculating(false);
        }, 2000);

    }, [onWaypointsChange]);

    const addWaypoint = useCallback((cityData: Partial<WaypointInput>) => {
        const newWaypoint: WaypointInput = {
            cityName: cityData.cityName || '',
            wilayaCode: cityData.wilayaCode,
            stopOrder: waypoints.length + 1,
            stopDurationMinutes: 15,
            priceFromHere: 0, // Will be recalculated
            latitude: cityData.latitude,
            longitude: cityData.longitude,
        };

        const newWaypoints = [...waypoints, newWaypoint];
        recalculatePrices(newWaypoints, basePrice);
    }, [waypoints, basePrice, recalculatePrices]);

    const updateWaypoint = useCallback((index: number, updates: Partial<WaypointInput>) => {
        const updated = [...waypoints];
        updated[index] = { ...updated[index], ...updates };
        setWaypoints(updated);

        // Only recalculate if price manually changed by user (optional feature) 
        // or keep it simple and just fire change event
        if (onWaypointsChange) {
            onWaypointsChange(updated);
        }
    }, [waypoints, onWaypointsChange]);

    const removeWaypoint = useCallback((index: number) => {
        const updated = waypoints.filter((_, i) => i !== index);
        // Re-index stopOrder
        const reindexed = updated.map((wp, i) => ({ ...wp, stopOrder: i + 1 }));
        recalculatePrices(reindexed, basePrice);
    }, [waypoints, basePrice, recalculatePrices]);

    const resetWaypoints = useCallback(() => {
        setWaypoints([]);
        setBasePrice(initialPrice);
        setIsRecalculating(false);
    }, [initialPrice]);

    return {
        waypoints,
        addWaypoint,
        updateWaypoint,
        removeWaypoint,
        resetWaypoints,
        isRecalculating,
    };
};
