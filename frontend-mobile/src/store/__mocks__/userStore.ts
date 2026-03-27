// __mocks__/userStore.mock.ts
export const mockRefreshVerificationStatus = jest.fn().mockResolvedValue(undefined);
export const useUserStore = jest.fn(() => ({
  refreshVerificationStatus: mockRefreshVerificationStatus,
}));