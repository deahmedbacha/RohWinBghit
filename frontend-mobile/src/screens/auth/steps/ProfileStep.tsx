import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, StyleSheet, TextInput, Pressable, ScrollView, Modal, FlatList, ActivityIndicator } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, interpolateColor, interpolate, withRepeat, withSequence } from 'react-native-reanimated';
import { Check, ChevronDown, MapPin, Sparkles, User, Car, CreditCard, Search, X } from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, shadows, animation as animations } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography, Input, Button } from '../../../components/index';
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

const genderOptions = [
    { value: 'male' as const, label: 'Homme', icon: 'man' },
    { value: 'female' as const, label: 'Femme', icon: 'woman' },
];

const GenderPill: React.FC<{ value: Gender; label: string; icon: string; isSelected: boolean; onSelect: () => void; delay: number; colors: any }> = ({ value, label, icon, isSelected, onSelect, delay, colors }) => {
    const { triggerLight } = useHaptics();
    const borderProgress = useSharedValue(0);
    const scale = useSharedValue(1);
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateY.value = withSpring(0, { ...animations.springs.gentle });
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, [delay]);

    useEffect(() => {
        borderProgress.value = withTiming(isSelected ? 1 : 0, { duration: 150 });
    }, [isSelected]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }]
    }));

    const animatedStyle = useAnimatedStyle(() => ({
        borderColor: interpolateColor(borderProgress.value, [0, 1], [colors.border, colors.primary]),
        backgroundColor: interpolateColor(borderProgress.value, [0, 1], [colors.surface, colors.primary]),
        transform: [{ scale: scale.value }],
        ...(isSelected ? { ...shadows.md, shadowColor: colors.primary, shadowOpacity: 0.15 } : {}),
    }));

    return (
        <Animated.View style={[containerStyle, { flex: 1 }]}>
            <Pressable onPress={() => { triggerLight(); scale.value = withSequence(withSpring(0.95), withSpring(1)); onSelect(); }} style={{ flex: 1 }}>
                <Animated.View style={[styles.genderPill, animatedStyle, { borderWidth: 2 }]}>
                    <Ionicons name={icon as any} size={20} color={isSelected ? colors.white : colors.textPrimary} />
                    <Typography variant="bodyMedium" style={[styles.genderLabel, { color: isSelected ? colors.white : colors.textPrimary }]}>{label}</Typography>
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
    colors: any;
}> = ({ selectedWilaya, onClick, isOpen, delay, colors }) => {
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(20);
    const rotate = useSharedValue(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateY.value = withSpring(0, { ...animations.springs.gentle });
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, [delay]);

    useEffect(() => {
        rotate.value = withTiming(isOpen ? 180 : 0, { duration: 200 });
    }, [isOpen]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }]
    }));

    const iconStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotate.value}deg` }]
    }));

    return (
        <Animated.View style={[containerStyle, { marginBottom: spacing.lg }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.xs }}>
                <MapPin size={14} color={colors.primary} />
                <Typography variant="captionMedium" style={{ color: colors.textPrimary }}>
                    Wilaya <Typography style={{ color: colors.primary }}>*</Typography>
                </Typography>
            </View>
            <Pressable onPress={onClick} style={[styles.wilayaSelector, { backgroundColor: colors.surface, borderColor: selectedWilaya ? colors.primary : colors.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                    <View style={[styles.wilayaIconBadge, { backgroundColor: colors.primary + '15' }]}>
                        <MapPin size={20} color={colors.primary} />
                    </View>
                    <View>
                        <Typography variant="bodyMedium" style={{ color: selectedWilaya ? colors.textPrimary : colors.textSecondary, fontWeight: 'bold' }}>
                            {selectedWilaya ? `${selectedWilaya.code} - ${selectedWilaya.name}` : 'Sélectionnez votre wilaya'}
                        </Typography>
                        {selectedWilaya && <Typography variant="caption" style={{ color: colors.textSecondary }}>{selectedWilaya.name_ar}</Typography>}
                    </View>
                </View>
                <Animated.View style={iconStyle}>
                    <ChevronDown size={20} color={colors.textSecondary} />
                </Animated.View>
            </Pressable>
        </Animated.View>
    );
}

const DriverCheckbox: React.FC<{ checked: boolean; onChange: () => void; icon: React.ElementType; label: string; delay: number; colors: any; }> = ({ checked, onChange, icon: Icon, label, delay, colors }) => {
    const { triggerLight } = useHaptics();
    const opacity = useSharedValue(0);
    const translateX = useSharedValue(-20);
    const checkProgress = useSharedValue(0);
    const scale = useSharedValue(1);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 300 });
            translateX.value = withSpring(0, { ...animations.springs.gentle });
        }, delay * 1000);
        return () => clearTimeout(timer);
    }, [delay]);

    useEffect(() => {
        checkProgress.value = withTiming(checked ? 1 : 0, { duration: 200 });
    }, [checked]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateX: translateX.value }, { scale: scale.value }] as any,
        backgroundColor: interpolateColor(checkProgress.value, [0, 1], [colors.surface, colors.primary + '10']),
        borderColor: interpolateColor(checkProgress.value, [0, 1], [colors.border, colors.primary]),
    }));

    const checkmarkStyle = useAnimatedStyle(() => ({
        transform: [{ scale: checkProgress.value }],
        opacity: checkProgress.value
    }));

    const iconBgStyle = useAnimatedStyle(() => ({
        backgroundColor: interpolateColor(checkProgress.value, [0, 1], [colors.primary + '10', colors.primary]),
    }));

    return (
        <Pressable onPress={() => { triggerLight(); scale.value = withSequence(withSpring(0.98), withSpring(1)); onChange(); }} style={{ marginBottom: spacing.sm }}>
            <Animated.View style={[styles.driverCheckContainer, containerStyle, { borderWidth: 2 }]}>
                <Animated.View style={[styles.driverCheckBadge, { backgroundColor: checked ? colors.primary : 'transparent', borderColor: checked ? 'transparent' : colors.border, borderWidth: 2 }]}>
                    <Animated.View style={checkmarkStyle}>
                        <Check size={16} color={colors.white} strokeWidth={3} />
                    </Animated.View>
                </Animated.View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                    <Animated.View style={[styles.driverIconBadge, iconBgStyle]}>
                        <Icon size={20} color={checked ? colors.white : colors.primary} />
                    </Animated.View>
                    <Typography variant="bodyMedium" style={{ color: checked ? colors.textPrimary : colors.textSecondary, flex: 1 }}>{label}</Typography>
                </View>
            </Animated.View>
        </Pressable>
    )
}

const WilayaModal: React.FC<{ visible: boolean; onClose: () => void; onSelect: (wilaya: any) => void; selectedCode: string; colors: any }> = ({ visible, onClose, onSelect, selectedCode, colors }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const filteredWilayas = WILAYAS.filter(w => w.name.toLowerCase().includes(searchQuery.toLowerCase()) || w.code.includes(searchQuery) || w.name_ar.includes(searchQuery));

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                <View style={[styles.modalContent, { backgroundColor: colors.background, ...shadows.xl }]}>
                    <View style={styles.modalHeader}>
                        <Typography variant="h3" style={{ color: colors.textPrimary }}>Choisissez votre wilaya</Typography>
                        <Pressable onPress={onClose} style={[styles.closeButton, { backgroundColor: colors.primary + '15' }]}>
                            <X size={20} color={colors.primary} />
                        </Pressable>
                    </View>

                    <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Search size={20} color={colors.textSecondary} />
                        <TextInput 
                            style={[styles.searchInput, { color: colors.textPrimary }]} 
                            value={searchQuery} 
                            onChangeText={setSearchQuery} 
                            placeholder="Rechercher..." 
                            placeholderTextColor={colors.textSecondary} 
                        />
                    </View>

                    <FlatList
                        data={filteredWilayas}
                        keyExtractor={(item) => item.code}
                        renderItem={({ item }) => {
                            const isSelected = selectedCode === item.code;
                            return (
                                <Pressable onPress={() => { onSelect(item); onClose(); setSearchQuery(''); }} style={[styles.wilayaItem, isSelected && { backgroundColor: colors.primary + '10', borderColor: colors.primary, borderWidth: 1 }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                                        <View style={[styles.wilayaBadge, { backgroundColor: isSelected ? colors.primary : colors.primary + '15' }]}>
                                            <Typography style={{ color: isSelected ? colors.white : colors.primary, fontWeight: 'bold', fontSize: 16 }}>{item.code}</Typography>
                                        </View>
                                        <View>
                                            <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>{item.name}</Typography>
                                            <Typography variant="caption" style={{ color: colors.textSecondary }}>{item.name_ar}</Typography>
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
    const { colors } = useTheme();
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
        titleTranslateY.value = withSpring(0, { ...animations.springs.gentle });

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
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Animated.View style={[styles.backgroundOrb, orbStyle, { backgroundColor: colors.primary }]} pointerEvents="none" />

            <View style={styles.header}>
                <Animated.View style={[styles.headerBadge, { backgroundColor: colors.primary + '15' }, titleStyle]}>
                    <Sparkles size={14} color={colors.primary} />
                    <Typography variant="captionMedium" style={{ color: colors.primary }}>Dernière étape</Typography>
                </Animated.View>
                <Animated.View style={titleStyle}>
                    <Typography variant="h1" style={{ color: colors.textPrimary, marginBottom: spacing.xs, fontSize: 36, textAlign: 'center', letterSpacing: -0.5 }}>
                        Mon profil
                    </Typography>
                    <Typography variant="body" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                        Complétez votre profil pour commencer
                    </Typography>
                </Animated.View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <View style={{ marginBottom: spacing.md }}>
                    <Input
                        label="Prénom"
                        value={profile.firstName}
                        onChangeText={(v) => updateProfile('firstName', v)}
                        placeholder="Votre prénom"
                        leftIcon={<User size={18} color={colors.primary} />}
                        required
                        state={profile.firstName.length > 0 ? 'success' : 'default'}
                        style={{ marginBottom: spacing.lg }}
                    />
                    <Input
                        label="Nom"
                        value={profile.lastName}
                        onChangeText={(v) => updateProfile('lastName', v)}
                        placeholder="Votre nom"
                        leftIcon={<User size={18} color={colors.primary} />}
                        required
                        state={profile.lastName.length > 0 ? 'success' : 'default'}
                    />
                </View>

                <Animated.View style={{ marginBottom: spacing.lg }}>
                    <Typography variant="captionBold" style={{ color: colors.textPrimary, marginBottom: spacing.sm }}>Genre <Typography style={{ color: colors.primary }}>*</Typography></Typography>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        {genderOptions.map((opt, i) => (
                            <GenderPill key={opt.value} value={opt.value} label={opt.label} icon={opt.icon} isSelected={profile.gender === opt.value} onSelect={() => updateProfile('gender', opt.value)} delay={0.25 + i * 0.05} colors={colors} />
                        ))}
                    </View>
                </Animated.View>

                <WilayaSelector selectedWilaya={selectedWilayaObj} onClick={() => setShowWilayaModal(true)} isOpen={showWilayaModal} delay={0.35} colors={colors} />

                {selectedRole === 'driver' && (
                    <Animated.View style={[styles.driverConditionsBox, { backgroundColor: colors.surface, borderColor: colors.primary + '15' }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, gap: spacing.sm }}>
                            <Car size={20} color={colors.primary} />
                            <Typography variant="bodyBold" style={{ color: colors.textPrimary }}>Conditions chauffeur</Typography>
                        </View>
                        <DriverCheckbox checked={profile.hasCar} onChange={() => updateProfile('hasCar', !profile.hasCar)} icon={Car} label="J'ai ma propre voiture" delay={0.4} colors={colors} />
                        <DriverCheckbox checked={profile.hasLicenseTwoYears} onChange={() => updateProfile('hasLicenseTwoYears', !profile.hasLicenseTwoYears)} icon={CreditCard} label="Permis de conduire de plus de 2 ans" delay={0.45} colors={colors} />
                    </Animated.View>
                )}

                {error && <Typography variant="caption" style={{ color: colors.danger, textAlign: 'center', marginTop: spacing.md }}>{error}</Typography>}

                <Animated.View style={[{ marginTop: spacing.xxl }]}>
                    <Button
                        label="Créer mon compte"
                        onPress={handleSubmit}
                        loading={isLoading}
                        disabled={!isValid()}
                        variant="primary"
                        fullWidth
                        style={{ height: 60, borderRadius: radius.full }}
                    />
                </Animated.View>

                <View style={{ height: 40 }} />
            </ScrollView>

            <WilayaModal visible={showWilayaModal} onClose={() => setShowWilayaModal(false)} onSelect={(w) => updateProfile('wilayaCode', w.code)} selectedCode={profile.wilayaCode} colors={colors} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    backgroundOrb: { position: 'absolute', top: '10%', right: '-20%', width: 300, height: 300, borderRadius: 150 },
    header: { paddingTop: 60, paddingHorizontal: spacing.xxl, alignItems: 'center', marginBottom: spacing.lg, zIndex: 10 },
    headerBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, gap: spacing.xs, marginBottom: spacing.md },
    scrollContent: { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxxl },
    inputWrapperRelative: { position: 'relative' },
    input: { flex: 1, height: 56, fontSize: 16, paddingHorizontal: spacing.lg, fontWeight: '500' },
    inputCheck: { position: 'absolute', right: spacing.md, top: 16, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    genderPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 48, borderRadius: radius.full, gap: spacing.sm, paddingHorizontal: spacing.md },
    genderLabel: { fontWeight: '600' },
    wilayaSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderWidth: 2 },
    wilayaIconBadge: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    driverConditionsBox: { borderRadius: radius.xl, padding: spacing.lg, borderWidth: 2, marginTop: spacing.md },
    driverCheckContainer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.xl },
    driverCheckBadge: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    driverIconBadge: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    submitButton: { height: 60, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
    errorText: { textAlign: 'center', marginTop: spacing.md },
    modalOverlay: { flex: 1, justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: radius.xxxl, borderTopRightRadius: radius.xxxl, maxHeight: '80%', padding: spacing.xl },
    modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
    closeButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    searchContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, paddingHorizontal: spacing.md, marginBottom: spacing.lg, borderWidth: 1 },
    searchInput: { flex: 1, height: 50, marginLeft: spacing.sm, fontSize: 16 },
    wilayaList: { paddingBottom: spacing.xxxl },
    wilayaItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.xl, marginBottom: spacing.xs },
    wilayaBadge: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});

export default ProfileStep;
