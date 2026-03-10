export type Step = 'onboarding' | 'role' | 'phone' | 'otp' | 'profile' | 'identity' | 'success';
export type Role = 'passenger' | 'driver' | null;
export type Gender = 'male' | 'female' | 'other' | '';

export interface ProfileData {
    firstName: string;
    lastName: string;
    gender: string;
    dateOfBirth?: string;
    wilayaCode: string;
    hasCar: boolean;
    hasLicenseTwoYears: boolean;
}
