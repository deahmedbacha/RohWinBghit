// __mocks__/rideStore.mock.ts
export const mockSetSocketConnected = jest.fn();
export const useRideStore = jest.fn((selector: any) =>
  selector({ setSocketConnected: mockSetSocketConnected })
);

// __mocks__/userStore.mock.ts  — copier dans fichier séparé
// export const mockRefreshVerificationStatus = jest.fn().mockResolvedValue(undefined);
// export const useUserStore = jest.fn(() => ({
//   refreshVerificationStatus: mockRefreshVerificationStatus,
// }));