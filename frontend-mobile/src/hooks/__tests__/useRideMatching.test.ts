/**
 * __tests__/useRideMatching.test.ts
 *
 * Tests unitaires isolés pour useRideMatching (Frontend Mobile)
 * Vérifie l'état initial, les émissions Socket et les réceptions des events backends.
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useRideMatching } from '../useRideMatching';
import { socketSend, socketOn, socketOff } from '../useSocket';
import { useRideStore } from '../../store/rideStore';

// Mocks
jest.mock('../useSocket', () => ({
    socketSend: jest.fn(),
    socketOn: jest.fn(),
    socketOff: jest.fn(),
}));

jest.mock('../../store/rideStore', () => ({
    useRideStore: jest.fn(),
}));

describe('Hook useRideMatching', () => {
    let mockEvents: Record<string, Function> = {};

    beforeEach(() => {
        jest.clearAllMocks();
        mockEvents = {};
        
        // Simuler le socket connecté par défaut
        (useRideStore as unknown as jest.Mock).mockImplementation((selector: any) => selector({ socketConnected: true }));

        // Simuler socketOn pour pouvoir trigger des events
        (socketOn as jest.Mock).mockImplementation((event: string, callback: Function) => {
            mockEvents[event] = callback;
        });
    });

    describe('État initial et setup', () => {
        it('hook appelé avec enabled=true → initialise les listeners et retourne l\'état par défaut', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));

            expect(result.current.rideStatus).toBe('idle');
            expect(result.current.rideId).toBeNull();
            expect(result.current.wsStatus).toBe('connected');
            
            // Vérifie que les listeners ont été attachés
            expect(socketOn).toHaveBeenCalledWith('ride:searching', expect.any(Function));
            expect(socketOn).toHaveBeenCalledWith('ride:matched', expect.any(Function));
            expect(socketOn).toHaveBeenCalledWith('app:error', expect.any(Function));
        });

        it('hook appelé avec enabled=false → ne bind aucun listener Socket', () => {
            renderHook(() => useRideMatching({ role: 'passenger', enabled: false }));
            expect(socketOn).not.toHaveBeenCalled();
        });

        it('démontage du hook → appelle socketOff pour nettoyer tous les listeners', () => {
            const { unmount } = renderHook(() => useRideMatching({ role: 'passenger' }));
            
            unmount();
            
            expect(socketOff).toHaveBeenCalledWith('ride:searching', expect.any(Function));
            expect(socketOff).toHaveBeenCalledWith('ride:matched', expect.any(Function));
        });
    });

    describe('Actions Passager (cas nominaux)', () => {
        it('requestRide → émet "ride:request" et passe en "searching"', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));

            act(() => {
                result.current.requestRide({
                    pickupLat: 36.7, pickupLng: 3.0, dropoffLat: 36.8, dropoffLng: 3.1,
                    pickupAddress: 'A', dropoffAddress: 'B', distanceMeters: 10, durationSeconds: 5, paymentMethod: 'cash'
                });
            });

            expect(socketSend).toHaveBeenCalledWith('ride:request', expect.objectContaining({ pickupLat: 36.7 }));
            expect(result.current.rideStatus).toBe('searching');
        });

        it('réception "ride:matched" → set le driver et passe en "matched"', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));

            act(() => {
                mockEvents['ride:matched']?.({
                    rideId: 'ride-123',
                    driver: { id: 'd1', firstName: 'Test', lastName: 'Driver', rating: 4.8, phone: '0555000000' },
                    vehicle: { make: 'Dacia' },
                    fare: 500,
                    fareFormatted: '500 DA'
                });
            });

            expect(result.current.rideStatus).toBe('matched');
            expect(result.current.driverInfo?.firstName).toBe('Test');
            expect(result.current.driverInfo?.lastName).toBe('Driver');
            expect(result.current.fareInfo?.fare).toBe(500);
        });

        it('réception "ride:no_drivers" → passe en "no_drivers" avec message d\'erreur', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));

            act(() => {
                mockEvents['ride:no_drivers']?.({});
            });

            expect(result.current.rideStatus).toBe('no_drivers');
            expect(result.current.error).toContain('Aucun chauffeur disponible');
        });
    });

    describe('Actions Chauffeur (cas nominaux)', () => {
        it('réception "ride:offer" → peuple offerInfo pour affichage de la carte d\'offre', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'driver' }));

            act(() => {
                mockEvents['ride:offer']?.({ rideId: 'offer-1', fareDA: 600 });
            });

            expect(result.current.offerInfo).toBeDefined();
            expect(result.current.offerInfo?.rideId).toBe('offer-1');
        });

        it('acceptOffer → émet "ride:accept"', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'driver' }));

            act(() => result.current.acceptOffer('offer-1'));
            expect(socketSend).toHaveBeenCalledWith('ride:accept', { rideId: 'offer-1' });
        });

        it('réception "ride:confirmed" → vide l\'offre et passe au statut "driver_arriving"', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'driver' }));

            // On simule une offre d'abord
            act(() => { mockEvents['ride:offer']?.({ rideId: 'offer-1' }); });
            expect(result.current.offerInfo).not.toBeNull();

            // Puis confirmation backend
            act(() => { mockEvents['ride:confirmed']?.({ rideId: 'offer-1' }); });
            expect(result.current.offerInfo).toBeNull();
            expect(result.current.rideId).toBe('offer-1');
            expect(result.current.rideStatus).toBe('driver_arriving');
        });
    });

    describe('Cas d\'erreur et cycle de vie de la course', () => {
        it('réception "error" ou "app:error" → peuple result.current.error', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));
            
            const consoleWarnMock = jest.spyOn(console, 'warn').mockImplementation(() => {});

            act(() => {
                mockEvents['app:error']?.({ message: 'Course déjà prise' });
            });

            expect(result.current.error).toBe('Course déjà prise');
            consoleWarnMock.mockRestore();
        });

        it('réception "ride:cancelled" par le chauffeur', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));

            act(() => {
                mockEvents['ride:cancelled']?.({ by: 'driver' });
            });

            expect(result.current.rideStatus).toBe('cancelled');
            expect(result.current.error).toContain('le chauffeur');
        });
        
        it('resetRide → remet à zéro tout l\'état local (après note du chauffeur par ex)', () => {
            const { result } = renderHook(() => useRideMatching({ role: 'passenger' }));

            act(() => {
                mockEvents['ride:matched']?.({ rideId: '123', driver: { id: 'd2', firstName: 'Bob', lastName: 'Smith', rating: 5, phone: '0555000001' }, fare: 100 });
            });
            expect(result.current.rideStatus).toBe('matched');
            expect(result.current.driverInfo).not.toBeNull();
            
            act(() => result.current.resetRide());
            
            expect(result.current.rideStatus).toBe('idle');
            expect(result.current.driverInfo).toBeNull();
            expect(result.current.fareInfo).toBeNull();
            expect(result.current.rideId).toBeNull();
        });
    });

});
