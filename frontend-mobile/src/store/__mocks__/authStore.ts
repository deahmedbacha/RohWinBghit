// __mocks__/authStore.mock.ts
export const useAuthStore = jest.fn((selector: any) =>
  selector({ accessToken: 'mock-token-xyz' })
);
// Expose getState pour useVerificationV2 qui appelle useAuthStore.getState()
(useAuthStore as any).getState = () => ({ accessToken: 'mock-token-xyz' });