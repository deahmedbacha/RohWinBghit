import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, Modal, FlatList, ActivityIndicator } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, interpolateColor, interpolate, withRepeat, withSequence } from 'react-native-reanimated';
import { Check, ChevronDown, MapPin, Sparkles, User, Car, CreditCard, Search, X } from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadows, radius, typography, spacing, animation as animations } from '../../../constants/theme';
import { useHaptics } from '../../../hooks/useHaptics';
import { Role, Gender, ProfileData } from './types';
import { WILAYAS } from '../../../constants/wilayas';

interface ProfileStepProps {
    profile: ProfileData;
    setProfile: (profile: ProfileData) => void;
    selectedRole: Role;
    phone: string;
    onNext: () => Promise<void>;
    isLoading: boolean;
}

// Gender options using Ionicons names
const genderOptions = [
    { value: 'male' as const, label: 'Homme', icon: 'man' },
    { value: 'female' as const, label: 'Femme', icon: 'woman' },
];

const AnimatedInput: React.FC<{
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    icon: React.ElementType;
    isRequired?: boolean;
    delay: number;
}> = ({ label, value, onChange, placeholder, icon: Icon, isRequired, delay }) => {
    const [isFocused, setIsFocused] = useState(false);
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);
    const focusProgress = useSharedValue(0);
    const checkScale = useSharedValue(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateY.value = withSpring(0, animations.springs.gentle);
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        focusProgress.value = withTiming(isFocused ? 1 : 0, { duration: 200 });
    }, [isFocused]);

    useEffect(() => {
        checkScale.value = withSpring(value.length > 0 && !isFocused ? 1 : 0, animations.springs.gentle);
    }, [value, isFocused]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }] as any
    }));

    const inputWrapperStyle = useAnimatedStyle(() => ({
        borderColor: interpolateColor(focusProgress.value, [0, 1], [value.length > 0 ? colors.primaryLighter : colors.primaryLighter, colors.primary]),
        shadowOpacity: interpolate(focusProgress.value, [0, 1], [0, 0.15]),
        shadowColor: colors.primary,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: interpolate(focusProgress.value, [0, 1], [0, 4]),
    }));

    const checkStyle = useAnimatedStyle(() => ({
        transform: [{ scale: checkScale.value }],
        opacity: checkScale.value
    }));

    return (
        <Animated.View style={[containerStyle, { marginBottom: spacing.lg }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.xs }}>
                <Icon size={14} color={colors.primary} />
                <Text style={[typography.captionMedium, { color: colors.textPrimary }]}>
                    {label} {isRequired && <Text style={{ color: colors.primary }}>*</Text>}
                </Text>
            </View>
            <Animated.View style={[{ backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 2 }, inputWrapperStyle]}>
                <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    placeholder={placeholder}
                    placeholderTextColor={colors.textSecondary}
                />
                <Animated.View style={[checkStyle, styles.inputCheck]}>
                    <Check size={14} color={colors.white} strokeWidth={3} />
                </Animated.View>
            </Animated.View>
        </Animated.View>
    );
};

const GenderPill: React.FC<{ value: Gender; label: string; icon: string; isSelected: boolean; onSelect: () => void; delay: number }> = ({ value, label, icon, isSelected, onSelect, delay }) => {
    const { triggerLight } = useHaptics();
    const borderProgress = useSharedValue(0);
    const scale = useSharedValue(1);
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateY.value = withSpring(0, animations.springs.gentle);
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        borderProgress.value = withTiming(isSelected ? 1 : 0, { duration: 150 });
    }, [isSelected]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }] as any
    }));

    const animatedStyle = useAnimatedStyle(() => ({
        borderColor: interpolateColor(borderProgress.value, [0, 1], [colors.primaryLighter, colors.primary]),
        backgroundColor: interpolateColor(borderProgress.value, [0, 1], [colors.surface, colors.primary]),
        transform: [{ scale: scale.value }],
        shadowColor: colors.primary,
        shadowOpacity: interpolate(borderProgress.value, [0, 1], [0.05, 0.2]),
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: interpolate(borderProgress.value, [0, 1], [1, 4]),
    }));

    return (
        <Animated.View style={[containerStyle, { flex: 1 }]}>
            <Pressable onPress={() => { triggerLight(); scale.value = withSequence(withSpring(0.95), withSpring(1)); onSelect(); }} style={{ flex: 1 }}>
                <Animated.View style={[styles.genderPill, animatedStyle, { borderWidth: 2 }]}>
                    <Ionicons name={icon as any} size={20} color={isSelected ? colors.white : colors.textPrimary} />
                    <Text style={[typography.bodyMedium, styles.genderLabel, isSelected && { color: colors.white }]}>{label}</Text>
                </Animated.View>
            </Pressable>
        </Animated.View>
    );
};

const WilayaSelector: React.FC<{
    selectedWilaya: any;
    onClick: () => void;
    isOpen: boolean;
    delay: number;
}> = ({ selectedWilaya, onClick, isOpen, delay }) => {
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);
    const rotate = useSharedValue(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateY.value = withSpring(0, animations.springs.gentle);
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        rotate.value = withTiming(isOpen ? 180 : 0, { duration: 200 });
    }, [isOpen]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }] as any
    }));

    const iconStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotate.value}deg` }]
    }));

    return (
        <Animated.View style={[containerStyle, { marginBottom: spacing.lg }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.xs }}>
                <MapPin size={14} color={colors.primary} />
                <Text style={[typography.captionMedium, { color: colors.textPrimary }]}>
                    Wilaya <Text style={{ color: colors.primary }}>*</Text>
                </Text>
            </View>
            <Pressable onPress={onClick} style={[styles.wilayaSelector, { borderColor: selectedWilaya ? colors.primary : colors.primaryLighter }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                    <View style={styles.wilayaIconBadge}>
                        <MapPin size={20} color={colors.primary} />
                    </View>
                    <View>
                        <Text style={[typography.bodyMedium, { color: selectedWilaya ? colors.textPrimary : colors.textSecondary, fontWeight: 'bold' }]}>
                            {selectedWilaya ? `${selectedWilaya.code} - ${selectedWilaya.name}` : 'Sélectionnez votre wilaya'}
                        </Text>
                        {selectedWilaya && <Text style={[typography.caption, { color: colors.textSecondary }]}>{selectedWilaya.name_ar}</Text>}
                    </View>
                </View>
                <Animated.View style={iconStyle}>
                    <ChevronDown size={20} color={colors.textSecondary} />
                </Animated.View>
            </Pressable>
        </Animated.View>
    );
}

const DriverCheckbox: React.FC<{ checked: boolean; onChange: () => void; icon: React.ElementType; label: string; delay: number; }> = ({ checked, onChange, icon: Icon, label, delay }) => {
    const { triggerLight } = useHaptics();
    const opacity = useSharedValue(0);
    const translateX = useSharedValue(-20);
    const checkProgress = useSharedValue(0);
    const scale = useSharedValue(1);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateX.value = withSpring(0, animations.springs.gentle);
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        checkProgress.value = withTiming(checked ? 1 : 0, { duration: 200 });
    }, [checked]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateX: translateX.value }, { scale: scale.value }] as any,
        backgroundColor: interpolateColor(checkProgress.value, [0, 1], [colors.surface, colors.primaryLighter]),
        borderColor: interpolateColor(checkProgress.value, [0, 1], [colors.primaryLighter, colors.primary]),
    }));

    const checkmarkStyle = useAnimatedStyle(() => ({
        transform: [{ scale: checkProgress.value }],
        opacity: checkProgress.value
    }));

    const iconBgStyle = useAnimatedStyle(() => ({
        backgroundColor: interpolateColor(checkProgress.value, [0, 1], [colors.primaryLighter, colors.primary]),
    }));

    return (
        <Pressable onPress={() => { triggerLight(); scale.value = withSequence(withSpring(0.98), withSpring(1)); onChange(); }} style={{ marginBottom: spacing.sm }}>
            <Animated.View style={[styles.driverCheckContainer, containerStyle]}>
                <Animated.View style={[styles.driverCheckBadge, { backgroundColor: checked ? colors.primary : 'transparent', borderColor: checked ? 'transparent' : colors.primaryLighter }]}>
                    <Animated.View style={checkmarkStyle}>
                        <Check size={16} color={colors.white} strokeWidth={3} />
                    </Animated.View>
                </Animated.View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                    <Animated.View style={[styles.driverIconBadge, iconBgStyle]}>
                        <Icon size={20} color={checked ? colors.white : colors.primary} />
                    </Animated.View>
                    <Text style={[typography.bodyMedium, { color: checked ? colors.textPrimary : colors.textSecondary, flex: 1 }]}>{label}</Text>
                </View>
            </Animated.View>
        </Pressable>
    )
}

const WilayaModal: React.FC<{ visible: boolean; onClose: () => void; onSelect: (wilaya: any) => void; selectedCode: string; }> = ({ visible, onClose, onSelect, selectedCode }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const filteredWilayas = WILAYAS.filter(w => w.name.toLowerCase().includes(searchQuery.toLowerCase()) || w.code.includes(searchQuery) || w.name_ar.includes(searchQuery));

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={[typography.h3, styles.modalTitle]}>Choisissez votre wilaya</Text>
                        <Pressable onPress={onClose} style={styles.closeButton}>
                            <X size={20} color={colors.primary} />
                        </Pressable>
                    </View>

                    <View style={styles.searchContainer}>
                        <Search size={20} color={colors.textSecondary} />
                        <TextInput style={styles.searchInput} value={searchQuery} onChangeText={setSearchQuery} placeholder="Rechercher..." placeholderTextColor={colors.textSecondary} />
                    </View>

                    <FlatList
                        data={filteredWilayas}
                        keyExtractor={(item) => item.code}
                        renderItem={({ item, index }) => {
                            const isSelected = selectedCode === item.code;
                            return (
                                <Pressable onPress={() => { onSelect(item); onClose(); setSearchQuery(''); }} style={[styles.wilayaItem, isSelected && styles.wilayaItemSelected]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                        <View style={[styles.wilayaBadge, isSelected && styles.wilayaBadgeSelected]}>
                                            <Text style={[styles.wilayaBadgeText, isSelected && { color: colors.white }]}>{item.code}</Text>
                                        </View>
                                        <View>
                                            <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>{item.name}</Text>
                                            <Text style={[typography.caption, { color: colors.textSecondary }]}>{item.name_ar}</Text>
                                        </View>
                                    </View>
                                    {isSelected && <Check size={20} color={colors.primary} strokeWidth={3} />}
                                </Pressable>
                            )
                        }}
                        contentContainerStyle={styles.wilayaList}
                    />
                </View>
            </View>
        </Modal>
    );
};

const ProfileStep: React.FC<ProfileStepProps> = ({ profile, setProfile, selectedRole, phone, onNext, isLoading }) => {
    const { triggerMedium, triggerSuccess, triggerLight } = useHaptics();
    const [showWilayaModal, setShowWilayaModal] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(20);
    const orbScale = useSharedValue(1);
    const orbOpacity = useSharedValue(0.1);

    const isValid = useCallback(() => {
        const baseValid = profile.firstName.trim() !== '' && profile.lastName.trim() !== '' && profile.gender !== '' && profile.wilayaCode !== '';
        if (selectedRole === 'driver') {
            return baseValid && profile.hasCar && profile.hasLicenseTwoYears;
        }
        return baseValid;
    }, [profile, selectedRole]);

    useEffect(() => {
        titleOpacity.value = withTiming(1, { duration: 400 });
        titleTranslateY.value = withSpring(0, animations.springs.gentle);

        orbScale.value = withRepeat(withTiming(1.2, { duration: 4000 }), -1, true);
        orbOpacity.value = withRepeat(withTiming(0.25, { duration: 4000 }), -1, true);
    }, []);

    const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ translateY: titleTranslateY.value }] }));
    const orbStyle = useAnimatedStyle(() => ({ transform: [{ scale: orbScale.value }], opacity: orbOpacity.value }));
    const buttonScale = useSharedValue(1);

    const updateProfile = useCallback((field: keyof ProfileData, value: any) => {
        setProfile({ ...profile, [field]: value });
        setError(null);
    }, [profile, setProfile]);

    const handleSubmit = async () => {
        if (!isValid() || isLoading) return;
        triggerMedium();
        setError(null);
        buttonScale.value = withSequence(withSpring(0.95), withSpring(1));

        try {
            await onNext();
            triggerSuccess();
        } catch (err: any) {
            triggerLight();
            setError(err?.message || 'Erreur lors de la création du compte');
        }
    };

    const selectedWilayaObj = WILAYAS.find(w => w.code === profile.wilayaCode);

    return (
        <View style={styles.container}>
            <Animated.View style={[styles.backgroundOrb, orbStyle]} pointerEvents="none" />

            <View style={styles.header}>
                <Animated.View style={[styles.headerBadge, titleStyle]}>
                    <Sparkles size={14} color={colors.primary} />
                    <Text style={[typography.captionMedium, { color: colors.primary }]}>Dernière étape</Text>
                </Animated.View>
                <Animated.Text style={[typography.h1, { color: colors.textPrimary, marginBottom: spacing.xs, fontSize: 36, letterSpacing: -0.5 }, titleStyle]}>
                    Mon profil
                </Animated.Text>
                <Animated.Text style={[typography.body, { color: colors.textSecondary }, titleStyle]}>
                    Complétez votre profil pour commencer
                </Animated.Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <View>
                    <AnimatedInput label="Prénom" value={profile.firstName} onChange={(v) => updateProfile('firstName', v)} placeholder="Votre prénom" icon={User} isRequired delay={0.1} />
                    <AnimatedInput label="Nom" value={profile.lastName} onChange={(v) => updateProfile('lastName', v)} placeholder="Votre nom" icon={User} isRequired delay={0.15} />
                </View>

                <Animated.View style={{ marginBottom: spacing.lg }}>
                    <Text style={[typography.captionMedium, { color: colors.textPrimary, marginBottom: spacing.sm }]}>Genre <Text style={{ color: colors.primary }}>*</Text></Text>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        {genderOptions.map((opt, i) => (
                            <GenderPill key={opt.value} value={opt.value} label={opt.label} icon={opt.icon} isSelected={profile.gender === opt.value} onSelect={() => updateProfile('gender', opt.value)} delay={0.25 + i * 0.05} />
                        ))}
                    </View>
                </Animated.View>

                <WilayaSelector selectedWilaya={selectedWilayaObj} onClick={() => setShowWilayaModal(true)} isOpen={showWilayaModal} delay={0.35} />

                {selectedRole === 'driver' && (
                    <Animated.View style={styles.driverConditionsBox}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, gap: spacing.sm }}>
                            <Car size={20} color={colors.primary} />
                            <Text style={[typography.bodyBold, { color: colors.textPrimary }]}>Conditions chauffeur</Text>
                        </View>
                        <DriverCheckbox checked={profile.hasCar} onChange={() => updateProfile('hasCar', !profile.hasCar)} icon={Car} label="J'ai ma propre voiture" delay={0.4} />
                        <DriverCheckbox checked={profile.hasLicenseTwoYears} onChange={() => updateProfile('hasLicenseTwoYears', !profile.hasLicenseTwoYears)} icon={CreditCard} label="Permis de conduire de plus de 2 ans" delay={0.45} />
                    </Animated.View>
                )}

                {error && <Text style={styles.errorText}>{error}</Text>}

                <Animated.View style={[{ marginTop: spacing.xl, transform: [{ scale: buttonScale }] }]}>
                    <Pressable
                        onPress={handleSubmit}
                        disabled={!isValid() || isLoading}
                        style={({ pressed }) => [
                            styles.submitButton,
                            (!isValid() || isLoading) && styles.submitButtonDisabled,
                        ]}
                    >
                        {isLoading ? <ActivityIndicator color={colors.white} /> : (
                            <Text style={[typography.bodyBold, { color: colors.white, fontSize: 18 }]}>Créer mon compte →</Text>
                        )}
                    </Pressable>
                </Animated.View>

                <View style={{ height: 40 }} />
            </ScrollView>

            <WilayaModal visible={showWilayaModal} onClose={() => setShowWilayaModal(false)} onSelect={(w) => updateProfile('wilayaCode', w.code)} selectedCode={profile.wilayaCode} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    backgroundOrb: { position: 'absolute', top: '10%', right: '-20%', width: 300, height: 300, borderRadius: 150, backgroundColor: colors.primary },
    header: { paddingTop: 60, paddingHorizontal: spacing.xxl, alignItems: 'center', marginBottom: spacing.lg, zIndex: 10 },
    headerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLighter, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, gap: spacing.xs, marginBottom: spacing.md },
    scrollContent: { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxxl },

    input: { flex: 1, height: 56, fontSize: 16, color: colors.textPrimary, paddingHorizontal: spacing.lg, fontWeight: '500' },
    inputCheck: { position: 'absolute', right: spacing.md, top: 16, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },

    genderPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 48, borderRadius: radius.full, gap: spacing.sm, paddingHorizontal: spacing.md },
    genderLabel: { fontWeight: '600' },

    wilayaSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderWidth: 2 },
    wilayaIconBadge: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center' },

    driverConditionsBox: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 2, borderColor: colors.primaryLighter, marginTop: spacing.md },
    driverCheckContainer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.xl, borderWidth: 2 },
    driverCheckBadge: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    driverIconBadge: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },

    submitButton: { height: 60, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.md, elevation: 4 },
    submitButtonDisabled: { backgroundColor: colors.textDisabled, elevation: 0 },

    errorText: { color: colors.danger, textAlign: 'center', marginTop: spacing.md },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: colors.background, borderTopLeftRadius: radius.xxxl, borderTopRightRadius: radius.xxxl, maxHeight: '80%', padding: spacing.xl, ...shadows.xl },
    modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
    modalTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: 'bold' },
    closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center' },
    searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.md, marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.border },
    searchInput: { flex: 1, height: 50, marginLeft: spacing.sm, fontSize: 16, color: colors.textPrimary },
    wilayaList: { paddingBottom: spacing.xxxl },
    wilayaItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.xl },
    wilayaItemSelected: { backgroundColor: colors.primaryLighter, borderWidth: 1, borderColor: colors.primary },
    wilayaBadge: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center' },
    wilayaBadgeSelected: { backgroundColor: colors.primary },
    wilayaBadgeText: { color: colors.primary, fontWeight: 'bold', fontSize: 16 },
});

export default ProfileStep;
