// screens/verification/IDCardCaptureScreen.tsx
// ML Kit on-device auto-capture — no manual button, no backend polling
import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Image, Alert, StatusBar, useWindowDimensions, Animated, Easing
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Zap, ZapOff, Camera as CameraIcon } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { spacing, shadows } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button, Card } from '../../components/index';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
// NOTE: expo-image-manipulator@55 is incompatible with expo SDK 54.
// We skip the resize step — ML Kit handles low-quality frames fine.
// ML Kit is a native module — unavailable in Expo Go.
// We lazy-load it so the app degrades to manual capture instead of crashing.
// FIXED: v5.0.1 exports `recognizeText` (not `scan`) and returns { text, blocks }
let mlkitScan: ((uri: string) => Promise<{ text: string; blocks: any[] }>) | null = null;
let ML_KIT_AVAILABLE = false;
try {
    const mlkit = require('@infinitered/react-native-mlkit-text-recognition');
    mlkitScan = mlkit.recognizeText ?? mlkit.scan ?? null;
    ML_KIT_AVAILABLE = typeof mlkitScan === 'function';
    if (!ML_KIT_AVAILABLE) {
        console.warn('[IDCard] ML Kit module loaded but no recognizeText export — manual capture only');
    }
} catch {
    console.warn('[IDCard] ML Kit not available — falling back to manual capture');
}
import http from '../../services/http';

type NavProp = NativeStackNavigationProp<any>;
type Step = 'front' | 'back';
type DetectionStatus = 'scanning' | 'detected' | 'captured' | 'transitioning';
type DocumentType = 'cin' | 'driver_license';

interface ParsedCardData {
    card_last_name?: string;
    card_first_name?: string;
    card_dob?: string;
    card_expiry?: string;
    card_number?: string;
}

// ─── MRZ / CIN Detection Helpers ──────────────────────────────
// Flexible MRZ: 20-36 alphanumeric+chevron chars (tolerates OCR noise)
const MRZ_LINE_RE = /^[A-Z0-9O<]{20,36}$/;
// Also match MRZ-like lines with minor OCR errors (spaces, lowercase)
const MRZ_FUZZY_RE = /[A-Z0-9O<]{15,}/i;
const CIN_NUMBER_RE = /\b\d{9}\b/;
// Also match 8-10 digit sequences (OCR might add/miss a digit)
const CIN_NUMBER_FUZZY_RE = /\b\d{8,10}\b/;

// Comprehensive French keywords found on Algerian CIN
const KEYWORDS_LATIN = [
    'REPUBLIQUE', 'ALGERIENNE', 'DEMOCRATIQUE', 'POPULAIRE',
    'CARTE', 'NATIONALE', 'IDENTITE',
    'NOM', 'PRENOM', 'PRENOMS', 'NEE', 'LE',
    'DATE', 'NAISSANCE', 'LIEU',
    'SEXE', 'MASCULIN', 'FEMININ',
    'DELIVRE', 'WILAYA', 'DAIRA', 'COMMUNE',
    'VALIDITE', 'EXPIRATION',
    'IDZZA', 'IDDZA', 'DZA',  // MRZ country codes
];

// Arabic keywords found on Algerian CIN
const KEYWORDS_ARABIC = [
    'بطاقة', 'التعريف', 'الوطنية',             // carte d'identité nationale
    'الجمهورية', 'الجزائرية', 'الديمقراطية', 'الشعبية', // RADP
    'اللقب', 'الاسم',                          // nom, prénom
    'تاريخ', 'الميلاد', 'مكان',                  // date, naissance, lieu
    'الجنس', 'ذكر', 'أنثى',                      // sexe
    'ولاية', 'دائرة', 'بلدية',                    // wilaya, daïra, commune
    'صالحة', 'إلى',                              // validité
];

// FIXED: Algerian CIN prints dates as YYYY.MM.DD — previous regex only matched DD.MM.YYYY
// Accept both: DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY  and  YYYY.MM.DD, YYYY-MM-DD, YYYY/MM/DD
const DATE_RE = /\b(?:\d{2}[.\/-]\d{2}[.\/-]\d{4}|\d{4}[.\/-]\d{2}[.\/-]\d{2})\b/;
// FIXED: 18-digit NIN (Numéro d'Identification National) — printed on every Algerian CIN
const NIN_18_RE = /\b\d{18}\b/;
// FIXED: Arabic unicode range — catches any Arabic script without needing exact keyword matches
const ARABIC_CHAR_RE = /[\u0600-\u06FF]/g;

function detectCIN(fullText: string): { detected: boolean; confidence: number } {
    const rawLines = fullText.split('\n');
    // Stripped lines for MRZ detection (no spaces)
    const strippedLines = rawLines.map(l => l.trim().replace(/\s/g, ''));
    let score = 0;

    // ── 1. MRZ detection (strongest signal — unique to ID documents) ──
    const strictMRZ = strippedLines.filter(l => MRZ_LINE_RE.test(l));
    const fuzzyMRZ = strippedLines.filter(l => MRZ_FUZZY_RE.test(l) && l.includes('<'));
    if (strictMRZ.length >= 2) score += 4;       // Two clean MRZ lines = almost certain
    else if (strictMRZ.length === 1) score += 2.5;
    else if (fuzzyMRZ.length >= 2) score += 2;   // Noisy but chevrons present
    else if (fuzzyMRZ.length === 1) score += 1;

    // ── 2. French keywords (printed on every Algerian CIN) ──
    const upperText = fullText.toUpperCase();
    const latinHits = KEYWORDS_LATIN.filter(kw => upperText.includes(kw)).length;
    if (latinHits >= 4) score += 3;       // Very strong: 4+ keywords
    else if (latinHits >= 2) score += 2;
    else if (latinHits === 1) score += 0.5;

    // ── 3. Arabic keywords ──
    const arabicHits = KEYWORDS_ARABIC.filter(kw => fullText.includes(kw)).length;
    if (arabicHits >= 3) score += 3;
    else if (arabicHits >= 2) score += 2;
    else if (arabicHits === 1) score += 1;

    // ── 4. CIN number (9-digit) or NIN (18-digit) ──
    if (CIN_NUMBER_RE.test(fullText)) score += 2;
    else if (CIN_NUMBER_FUZZY_RE.test(fullText)) score += 1;  // Close match
    // FIXED: Algerian CIN also prints an 18-digit NIN (Numéro d'Identification National)
    if (NIN_18_RE.test(fullText)) score += 1.5;

    // ── 5. Date patterns (DOB, expiry — always present on CIN) ──
    const dates = fullText.match(new RegExp(DATE_RE.source, 'g'));
    if (dates && dates.length >= 2) score += 1.5;  // DOB + expiry
    else if (dates && dates.length === 1) score += 0.5;

    // ── 6. DZA country code (appears in MRZ and sometimes printed) ──
    if (upperText.includes('DZA') || upperText.includes('IDZZA')) score += 1;

    // ── 7. FIXED: Arabic script presence (recto of Algerian CIN is mostly arabic) ──
    // Count arabic chars — catches cards even when MLKit misses keyword-level matches
    const arabicCharCount = (fullText.match(ARABIC_CHAR_RE) || []).length;
    if (arabicCharCount >= 15) score += 3;      // Strong arabic signal
    else if (arabicCharCount >= 8) score += 2;
    else if (arabicCharCount >= 3) score += 1;

    // Normalize: max possible ~15.5, threshold at 3/10 = 0.3
    const confidence = Math.min(score / 10, 1);
    const detected = confidence >= 0.30; // Lower threshold — we need 2 consecutive hits anyway

    if (score > 0) {
        console.log(`[CIN] score=${score.toFixed(1)} conf=${confidence.toFixed(2)} MRZ=${strictMRZ.length}/${fuzzyMRZ.length} latin=${latinHits} arabic=${arabicHits} arChars=${arabicCharCount} dates=${dates?.length || 0}`);
    }

    return { detected, confidence };
}

// ─── Algerian Driver's License Detection ──────────────────────
// Biometric "permis de conduire" card — same format as CIN but with
// license-specific keywords and vehicle categories instead of MRZ.
const KEYWORDS_LICENSE_LATIN = [
    'PERMIS', 'CONDUIRE', 'PERMIS DE CONDUIRE',
    'CATEGORIE', 'CATEGORIES',
    'DELIVRE', 'VALABLE', 'PREFECTURE',
];

const KEYWORDS_LICENSE_ARABIC = [
    'رخصة', 'السياقة', 'سياقة',     // permis de conduire
    'صنف', 'الأصناف',                // catégorie(s)
    'سارية', 'المفعول',              // validité
];

// Vehicle category tokens printed in the categories table (A1, A2, B, C1, C, D, E)
const LICENSE_CATEGORY_RE = /\b(A1|A2|C1|E\(B\)|E\(C\)|E\(D\))\b/;

function detectDriverLicense(fullText: string): { detected: boolean; confidence: number } {
    const upperText = fullText.toUpperCase();
    let score = 0;

    // ── 1. License-specific French keywords (strongest signal) ──
    const hasPermis = upperText.includes('PERMIS');
    const hasConduire = upperText.includes('CONDUIRE');
    if (hasPermis && hasConduire) score += 5;     // "PERMIS DE CONDUIRE" = almost certain
    else if (hasPermis || hasConduire) score += 2;

    const latinHits = KEYWORDS_LICENSE_LATIN.filter(kw => upperText.includes(kw)).length;
    if (latinHits >= 3) score += 2;
    else if (latinHits >= 2) score += 1;

    // ── 2. Arabic license keywords ──
    const hasRokhsa = fullText.includes('رخصة');
    const hasSiyaqa = fullText.includes('السياقة') || fullText.includes('سياقة');
    if (hasRokhsa && hasSiyaqa) score += 5;
    else if (hasRokhsa || hasSiyaqa) score += 2;

    const arabicHits = KEYWORDS_LICENSE_ARABIC.filter(kw => fullText.includes(kw)).length;
    if (arabicHits >= 3) score += 1.5;

    // ── 3. Vehicle categories ──
    if (LICENSE_CATEGORY_RE.test(upperText)) score += 1.5;

    // ── 4. Republic header (shared with CIN — weak corroboration only) ──
    const republicHits = ['REPUBLIQUE', 'ALGERIENNE', 'DEMOCRATIQUE', 'POPULAIRE']
        .filter(kw => upperText.includes(kw)).length;
    if (republicHits >= 2) score += 1;

    // ── 5. Dates (issue + expiry always printed) ──
    const dates = fullText.match(new RegExp(DATE_RE.source, 'g'));
    if (dates && dates.length >= 2) score += 1;
    else if (dates && dates.length === 1) score += 0.5;

    // ── 6. Arabic script presence ──
    const arabicCharCount = (fullText.match(ARABIC_CHAR_RE) || []).length;
    if (arabicCharCount >= 15) score += 1.5;
    else if (arabicCharCount >= 8) score += 1;

    const confidence = Math.min(score / 10, 1);
    // Require at least one license-specific signal — republic header + arabic
    // alone must not classify a CIN as a license
    const hasLicenseSignal = hasPermis || hasConduire || hasRokhsa || hasSiyaqa || LICENSE_CATEGORY_RE.test(upperText);
    const detected = hasLicenseSignal && confidence >= 0.30;

    if (score > 0) {
        console.log(`[PERMIS] score=${score.toFixed(1)} conf=${confidence.toFixed(2)} permis=${hasPermis} conduire=${hasConduire} arabic=${hasRokhsa}/${hasSiyaqa}`);
    }

    return { detected, confidence };
}

// Accept either document: returns which one matched best
function detectDocument(fullText: string): { detected: boolean; confidence: number; type: DocumentType } {
    const cin = detectCIN(fullText);
    const license = detectDriverLicense(fullText);

    // License keywords are more specific — prefer it when both pass
    if (license.detected && (!cin.detected || license.confidence >= cin.confidence)) {
        return { ...license, type: 'driver_license' };
    }
    return { ...cin, type: 'cin' };
}

// Verso (back) of Algerian CIN has different content: address, barcode, QR, etc.
// The license back carries the vehicle categories table + dates.
function detectVerso(fullText: string, docType: DocumentType = 'cin'): { detected: boolean; confidence: number } {
    const upperText = fullText.toUpperCase();
    let score = 0;

    // License back: categories table (A1/A2/B/C1...) with issue/expiry dates per row
    if (docType === 'driver_license') {
        if (LICENSE_CATEGORY_RE.test(upperText)) score += 3;
        const catHits = ['CATEGORIE', 'صنف'].filter(kw => upperText.includes(kw) || fullText.includes(kw)).length;
        if (catHits >= 1) score += 2;
    }

    // Back-side specific French keywords
    const backKeywords = ['ADRESSE', 'DOMICILE', 'WILAYA', 'DAIRA', 'COMMUNE', 'DELIVRE', 'VALIDITE', 'EXPIRATION'];
    const backHits = backKeywords.filter(kw => upperText.includes(kw)).length;
    if (backHits >= 3) score += 4;
    else if (backHits >= 2) score += 3;
    else if (backHits === 1) score += 1.5;

    // Back-side Arabic keywords
    const backArabic = ['العنوان', 'السكن', 'ولاية', 'دائرة', 'بلدية', 'صالحة', 'إلى', 'صادرة'];
    const arabicHits = backArabic.filter(kw => fullText.includes(kw)).length;
    if (arabicHits >= 3) score += 3;
    else if (arabicHits >= 2) score += 2;
    else if (arabicHits === 1) score += 1;

    // Same CIN number / date patterns also appear on back
    if (CIN_NUMBER_RE.test(fullText) || CIN_NUMBER_FUZZY_RE.test(fullText)) score += 1.5;
    const dates = fullText.match(new RegExp(DATE_RE.source, 'g'));
    if (dates && dates.length >= 1) score += 1;

    // MRZ can also appear on the back
    const strippedLines = fullText.split('\n').map(l => l.trim().replace(/\s/g, ''));
    const mrzLike = strippedLines.filter(l => MRZ_LINE_RE.test(l) || (MRZ_FUZZY_RE.test(l) && l.includes('<')));
    if (mrzLike.length >= 1) score += 2;

    // Also accept if the front-side detection passes (card might be angled showing both sides)
    const frontResult = docType === 'driver_license' ? detectDriverLicense(fullText) : detectCIN(fullText);
    if (frontResult.detected) score += 2;

    // Any substantial text on the back is still an ID card
    if (fullText.length > 80) score += 0.5;

    const confidence = Math.min(score / 8, 1);
    const detected = confidence >= 0.25; // Lower threshold for verso — it has less distinctive text

    if (score > 0) {
        console.log(`[VERSO] score=${score.toFixed(1)} conf=${confidence.toFixed(2)} backHits=${backHits} arabic=${arabicHits} mrz=${mrzLike.length}`);
    }

    return { detected, confidence };
}

// FIXED: convert MRZ 2-digit year to full DD/MM/YYYY (century inference)
function formatMRZDate(yymmdd: string, kind: 'dob' | 'expiry'): string | undefined {
    if (!/^\d{6}$/.test(yymmdd)) return undefined;
    const yy = parseInt(yymmdd.substring(0, 2), 10);
    const mm = yymmdd.substring(2, 4);
    const dd = yymmdd.substring(4, 6);
    const currentYY = new Date().getFullYear() % 100;
    // DOB: year > currentYY+5 → 1900s; expiry: assume 20xx unless very old
    let yyyy: number;
    if (kind === 'dob') {
        yyyy = yy > currentYY + 5 ? 1900 + yy : 2000 + yy;
    } else {
        yyyy = yy < 80 ? 2000 + yy : 1900 + yy;
    }
    return `${dd}/${mm}/${String(yyyy)}`;
}

function parseMRZ(fullText: string): ParsedCardData {
    const strippedLines = fullText.split('\n').map(l => l.trim().replace(/\s/g, ''));
    const rawLines = fullText.split('\n').map(l => l.trim());
    const mrzLines = strippedLines.filter(l => MRZ_LINE_RE.test(l));
    const data: ParsedCardData = {};

    // ── Extract 9-digit CIN number ──
    const idMatch = fullText.match(CIN_NUMBER_RE);
    if (idMatch) data.card_number = idMatch[0];

    // ── Strategy 1a: TD1 MRZ (Algerian CIN — 3 lines of 30 chars) ──
    // FIXED: previous parser assumed TD3 passport layout and extracted the
    // card number as surname + read DOB/expiry from wrong offsets.
    // TD1 layout:
    //   Line 1: [type(2)][state(3)][doc_number(9)][check(1)][optional(15)]
    //   Line 2: [DOB(6)][check(1)][sex(1)][expiry(6)][check(1)][nat(3)][optional(11)][composite(1)]
    //   Line 3: [SURNAME]<<[GIVEN_NAMES]<<<...
    const isTD1 =
        mrzLines.length >= 3 &&
        mrzLines[0].length >= 15 &&
        /^[I][A-Z<]/.test(mrzLines[0]);

    if (isTD1) {
        const [line1, line2, line3] = mrzLines;

        // Doc number from line 1 (positions 5-13)
        const docNum = line1.substring(5, 14).replace(/</g, '').trim();
        if (docNum && /^[A-Z0-9]{6,12}$/.test(docNum)) {
            // Prefer printed 9-digit CIN if found elsewhere; else use MRZ doc number
            if (!data.card_number) data.card_number = docNum;
        }

        // DOB + expiry from line 2
        if (line2.length >= 15) {
            const dobStr = line2.substring(0, 6);
            const expiryStr = line2.substring(8, 14);
            const dob = formatMRZDate(dobStr, 'dob');
            const exp = formatMRZDate(expiryStr, 'expiry');
            if (dob) data.card_dob = dob;
            if (exp) data.card_expiry = exp;
        }

        // Names from line 3
        const nameParts = line3.split('<<').filter(Boolean);
        if (nameParts[0]) {
            data.card_last_name = nameParts[0].replace(/</g, ' ').trim();
        }
        if (nameParts[1]) {
            data.card_first_name = nameParts[1].replace(/</g, ' ').trim();
        }
    }
    // ── Strategy 1b: TD3 MRZ (passport — 2 lines of 44 chars) ──
    else if (mrzLines.length >= 2) {
        const line1 = mrzLines[0];
        const line2 = mrzLines[1];

        // Line 1: P<COUNTRY<<SURNAME<<GIVEN_NAMES<<<...
        const nameSection = line1.substring(5);
        const nameParts = nameSection.split('<<').filter(Boolean);
        if (nameParts.length >= 1) {
            data.card_last_name = nameParts[0].replace(/</g, ' ').trim();
        }
        if (nameParts.length >= 2) {
            data.card_first_name = nameParts[1].replace(/</g, ' ').trim();
        }

        // Line 2: [doc(9)][check][nat(3)][DOB(6)][check][sex][expiry(6)][check]...
        if (line2.length >= 27) {
            const dobStr = line2.substring(13, 19);
            const expiryStr = line2.substring(21, 27);
            const dob = formatMRZDate(dobStr, 'dob');
            const exp = formatMRZDate(expiryStr, 'expiry');
            if (dob) data.card_dob = dob;
            if (exp) data.card_expiry = exp;
            if (!data.card_number) {
                data.card_number = line2.substring(0, 9).replace(/</g, '');
            }
        }
    }

    // ── Strategy 2: Parse human-readable fields (ML Kit reads these better than MRZ) ──
    for (let i = 0; i < rawLines.length; i++) {
        const line = rawLines[i];
        const upper = line.toUpperCase();

        // "NOM: LASTNAME" or "NOM LASTNAME" or line after "NOM"
        if (!data.card_last_name && (upper.includes('NOM') || line.includes('اللقب'))) {
            const afterColon = line.split(/[:;]/)[1]?.trim();
            if (afterColon && afterColon.length >= 2) {
                data.card_last_name = afterColon;
            } else if (i + 1 < rawLines.length && rawLines[i + 1].length >= 2) {
                data.card_last_name = rawLines[i + 1].trim();
            }
        }

        // "PRENOM: FIRSTNAME"
        if (!data.card_first_name && (upper.includes('PRENOM') || line.includes('الاسم'))) {
            const afterColon = line.split(/[:;]/)[1]?.trim();
            if (afterColon && afterColon.length >= 2) {
                data.card_first_name = afterColon;
            } else if (i + 1 < rawLines.length && rawLines[i + 1].length >= 2) {
                data.card_first_name = rawLines[i + 1].trim();
            }
        }

        // Extract dates from visible text
        const dateMatch = line.match(/\d{2}[.\/-]\d{2}[.\/-]\d{4}/);
        if (dateMatch) {
            if (!data.card_dob && (upper.includes('NAISSANCE') || upper.includes('NEE') || line.includes('الميلاد'))) {
                data.card_dob = dateMatch[0];
            } else if (!data.card_expiry && (upper.includes('VALID') || upper.includes('EXPIR') || line.includes('صالحة'))) {
                data.card_expiry = dateMatch[0];
            } else if (!data.card_dob) {
                data.card_dob = dateMatch[0]; // First date = likely DOB
            } else if (!data.card_expiry) {
                data.card_expiry = dateMatch[0]; // Second date = likely expiry
            }
        }
    }

    console.log('[CIN Parse]', JSON.stringify(data));
    return data;
}

// ─── Progress Steps Component ─────────────────────────────────
const ProgressBar = ({ step }: { step: Step }) => {
    const { colors: C } = useTheme();
    const steps = [
        { key: 'front', label: 'Recto' },
        { key: 'back', label: 'Verso' },
        { key: 'face', label: 'Visage' },
    ];
    const currentIdx = step === 'front' ? 0 : 1;

    return (
        <View style={progressStyles.container}>
            {steps.map((s, i) => {
                const isActive = i === currentIdx;
                const isDone = i < currentIdx;
                const bg = isDone ? C.success : isActive ? C.primary : 'rgba(255,255,255,0.2)';
                return (
                    <View key={s.key} style={progressStyles.stepRow}>
                        <View style={[progressStyles.dot, { backgroundColor: bg }]}>
                            {isDone && <Text style={progressStyles.check}>✓</Text>}
                        </View>
                        <Text style={[progressStyles.label, { color: isActive || isDone ? '#FFF' : 'rgba(255,255,255,0.5)' }]}>
                            {s.label}
                        </Text>
                        {i < steps.length - 1 && (
                            <View style={[progressStyles.line, { backgroundColor: isDone ? C.success : 'rgba(255,255,255,0.15)' }]} />
                        )}
                    </View>
                );
            })}
        </View>
    );
};

// ─── Animated Corner Component ────────────────────────────────
const AnimatedCorner = ({ pos, color, size = 28 }: { pos: 'TL' | 'TR' | 'BL' | 'BR'; color: string; size?: number }) => {
    const T = 3;
    const posMap: Record<string, any> = {
        TL: { top: -T, left: -T, borderTopWidth: T, borderLeftWidth: T, borderTopLeftRadius: 14 },
        TR: { top: -T, right: -T, borderTopWidth: T, borderRightWidth: T, borderTopRightRadius: 14 },
        BL: { bottom: -T, left: -T, borderBottomWidth: T, borderLeftWidth: T, borderBottomLeftRadius: 14 },
        BR: { bottom: -T, right: -T, borderBottomWidth: T, borderRightWidth: T, borderBottomRightRadius: 14 },
    };
    return <View style={[{ position: 'absolute', width: size, height: size, borderColor: color }, posMap[pos]]} />;
};

// ─── Main Screen ──────────────────────────────────────────────
export const IDCardCaptureScreen = () => {
    const { colors: C, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<NavProp>();
    const [permission, requestPermission] = useCameraPermissions();
    const { width: W, height: H } = useWindowDimensions();

    const FRAME_W = W * 0.88;
    const FRAME_H = FRAME_W * (54 / 85.6);
    const FRAME_TOP = Math.max(0, (H - FRAME_H) / 2 - 60);
    const FRAME_LEFT = (W - FRAME_W) / 2;

    // ── State ──
    const [step, setStep] = useState<Step>('front');
    const [detectionStatus, setDetectionStatus] = useState<DetectionStatus>('scanning');
    const [statusText, setStatusText] = useState('Placez le RECTO de votre CIN ou permis de conduire');
    const [docType, setDocType] = useState<DocumentType | null>(null);
    const [frontUri, setFrontUri] = useState<string | null>(null);
    const [backUri, setBackUri] = useState<string | null>(null);
    const [parsedData, setParsedData] = useState<ParsedCardData>({});
    const [torchOn, setTorchOn] = useState(false);
    const [showFallback, setShowFallback] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [previewUri, setPreviewUri] = useState<string | null>(null);

    // ── Refs ──
    const cameraRef = useRef<CameraView>(null);
    const isMountedRef = useRef(true);
    const isProcessingRef = useRef(false);
    const capturedRef = useRef(false); // hard stop flag — once true, scan loop dies
    const confirmCountRef = useRef(0); // require 2 consecutive detections before capture
    const docTypeRef = useRef<DocumentType>('cin'); // detected document type (cin | driver_license)

    // ── Animations ──
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const flipProgress = useRef(new Animated.Value(0)).current;

    const user = useAuthStore(state => state.user);
    const role = user?.role || 'passenger';

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    // Pulse animation for the frame when detected
    useEffect(() => {
        if (detectionStatus === 'detected') {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.02, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [detectionStatus]);

    // ── Fallback timeout (or immediate if no ML Kit) ──
    useEffect(() => {
        if (detectionStatus === 'captured' || detectionStatus === 'transitioning') return;
        if (!ML_KIT_AVAILABLE) {
            // No native module → show manual capture button immediately
            setShowFallback(true);
            return;
        }
        setShowFallback(false);
        const timer = setTimeout(() => {
            if (isMountedRef.current && detectionStatus === 'scanning') {
                setShowFallback(true);
            }
        }, 15000); // Show manual button after 15s if auto-detect fails
        return () => clearTimeout(timer);
    }, [step, detectionStatus]);

    // Reset capturedRef when step changes (e.g. moving from front → back)
    useEffect(() => {
        capturedRef.current = false;
    }, [step]);

    // ── Main scan loop (800ms) — only runs when ML Kit is available ──
    useEffect(() => {
        if (!ML_KIT_AVAILABLE) return; // no native module → manual capture only
        if (detectionStatus === 'captured' || detectionStatus === 'transitioning' || isUploading) return;

        let active = true;

        const scanFrame = async () => {
            // Hard stop: if we already captured, never scan again
            if (capturedRef.current) return;
            if (!active || isProcessingRef.current || !cameraRef.current || !isMountedRef.current) return;

            isProcessingRef.current = true;
            try {
                // Take a medium-quality photo for ML Kit OCR
                // (0.4 = readable text, fast enough for 800ms loop)
                // NOTE: expo-image-manipulator@55 is incompatible with SDK 54,
                // so we control size via quality only — no resize step.
                const photo = await cameraRef.current.takePictureAsync({
                    quality: 0.4,
                    skipProcessing: true,
                });
                if (!photo || !active || !isMountedRef.current || capturedRef.current) return;

                // Run ML Kit text recognition directly on the photo
                const results = await mlkitScan!(photo.uri);
                if (!active || !isMountedRef.current || capturedRef.current) return;

                // FIXED: v5 returns { text, blocks }; legacy was Block[]. Support both.
                const fullText = Array.isArray(results)
                    ? results.map((block: any) => block.text || '').join('\n')
                    : (results?.text ?? (results?.blocks ?? []).map((b: any) => b.text || '').join('\n'));
                console.log(`[MLKit] Recognized ${fullText.length} chars`);
                // FIXED: diagnostic — show first 200 chars so we can see what OCR actually reads
                if (fullText.length > 0) {
                    console.log(`[MLKit RAW] ${JSON.stringify(fullText.substring(0, 200))}`);
                }

                // Use front detector for recto, verso detector for back
                let detected: boolean;
                let confidence: number;
                if (step === 'front') {
                    const result = detectDocument(fullText);
                    detected = result.detected;
                    confidence = result.confidence;
                    if (detected) {
                        docTypeRef.current = result.type;
                        setDocType(result.type);
                    }
                } else {
                    const result = detectVerso(fullText, docTypeRef.current);
                    detected = result.detected;
                    confidence = result.confidence;
                }

                if (detected) {
                    confirmCountRef.current += 1;
                    const docLabel = docTypeRef.current === 'driver_license' ? 'Permis détecté' : 'CIN détectée';
                    setStatusText(step === 'front' ? `${docLabel}...` : 'Verso détecté...');
                    setDetectionStatus('detected');

                    // Require 2 consecutive positive detections to auto-capture
                    if (confirmCountRef.current >= 2) {
                        // ── HARD STOP: set capturedRef immediately so no more scans fire ──
                        capturedRef.current = true;
                        active = false;

                        console.log(`[MLKit] Auto-capture! confidence=${confidence.toFixed(2)}`);
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        setDetectionStatus('captured');

                        // Parse MRZ data from the recognized text
                        if (step === 'front') {
                            const card = parseMRZ(fullText);
                            setParsedData(prev => ({ ...prev, ...card }));
                        }

                        // Take a HIGH-quality final capture for upload
                        const finalPhoto = await cameraRef.current!.takePictureAsync({
                            quality: 0.9,
                            skipProcessing: false,
                        });

                        if (finalPhoto && isMountedRef.current) {
                            if (step === 'front') {
                                setFrontUri(finalPhoto.uri);
                                setStatusText('✓ Recto capturé');
                                // Transition to verso after a brief delay
                                setTimeout(() => {
                                    if (isMountedRef.current) {
                                        setDetectionStatus('transitioning');
                                        setTimeout(() => {
                                            if (isMountedRef.current) {
                                                setStep('back');
                                                setDetectionStatus('scanning');
                                                setStatusText(docTypeRef.current === 'driver_license'
                                                    ? 'Placez le VERSO de votre permis dans le cadre'
                                                    : 'Placez le VERSO de votre CIN dans le cadre');
                                                confirmCountRef.current = 0;
                                                // capturedRef will be reset by the step useEffect
                                            }
                                        }, 2500);
                                    }
                                }, 1000);
                            } else {
                                setBackUri(finalPhoto.uri);
                                setStatusText('✓ Verso capturé');
                                // Both sides done → upload
                                setTimeout(() => {
                                    if (isMountedRef.current) {
                                        uploadBothSides(frontUri!, finalPhoto.uri);
                                    }
                                }, 800);
                            }
                        }
                    }
                } else {
                    confirmCountRef.current = 0;
                    if (!capturedRef.current) {
                        setDetectionStatus('scanning');
                        setStatusText(step === 'front'
                            ? 'Placez le RECTO de votre CIN ou permis de conduire'
                            : (docTypeRef.current === 'driver_license'
                                ? 'Placez le VERSO de votre permis dans le cadre'
                                : 'Placez le VERSO de votre CIN dans le cadre')
                        );
                    }
                }
            } catch (err: any) {
                console.warn('[MLKit] scan error:', err.message);
            } finally {
                isProcessingRef.current = false;
            }
        };

        const interval = setInterval(scanFrame, 800);
        // Kick off one after a short delay
        const kickoff = setTimeout(scanFrame, 500);

        return () => {
            active = false;
            clearInterval(interval);
            clearTimeout(kickoff);
        };
    }, [step, detectionStatus, isUploading, frontUri]);

    // ── Upload both sides + parsed data ──
    const uploadBothSides = async (recto: string, verso: string) => {
        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append('cin_recto', {
                uri: recto,
                type: 'image/jpeg',
                name: 'recto.jpg',
            } as any);
            formData.append('cin_verso', {
                uri: verso,
                type: 'image/jpeg',
                name: 'verso.jpg',
            } as any);

            // Append parsed card data
            if (parsedData.card_last_name) formData.append('card_last_name', parsedData.card_last_name);
            if (parsedData.card_first_name) formData.append('card_first_name', parsedData.card_first_name);
            if (parsedData.card_dob) formData.append('card_dob', parsedData.card_dob);
            if (parsedData.card_expiry) formData.append('card_expiry', parsedData.card_expiry);
            if (parsedData.card_number) formData.append('card_number', parsedData.card_number);
            formData.append('document_type', docTypeRef.current);

            await http.post('/verification/upload-cin', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 120_000,
            });

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            navigation.navigate('FaceCapture');
        } catch (err: any) {
            const serverMsg = err.response?.data?.message;
            console.error('[Upload] CIN error:', serverMsg || err.message);

            // Complete dossier already submitted — nothing left to upload here
            if (err.response?.status === 400 && serverMsg?.includes('déjà en attente')) {
                navigation.navigate('VerificationPending');
                return;
            }

            Alert.alert('Erreur', serverMsg || "Impossible d'envoyer la pièce d'identité. Réessayez.");
            // Allow retry
            setDetectionStatus('scanning');
            setStep('front');
            setFrontUri(null);
            setBackUri(null);
            confirmCountRef.current = 0;
        } finally {
            setIsUploading(false);
        }
    };

    // ── Manual fallback capture ──
    const manualCapture = useCallback(async () => {
        if (!cameraRef.current) return;
        // Stop ML Kit scan loop immediately to prevent race condition
        capturedRef.current = true;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
            if (!photo || !isMountedRef.current) return;

            setDetectionStatus('captured');
            if (step === 'front') {
                setFrontUri(photo.uri);
                setStatusText('✓ Recto capturé');
                setTimeout(() => {
                    if (isMountedRef.current) {
                        setDetectionStatus('transitioning');
                        setShowFallback(false);
                        setTimeout(() => {
                            if (isMountedRef.current) {
                                setStep('back');
                                setDetectionStatus('scanning');
                                setStatusText('Placez le VERSO de votre pièce dans le cadre');
                                confirmCountRef.current = 0;
                            }
                        }, 2500);
                    }
                }, 800);
            } else {
                setBackUri(photo.uri);
                setStatusText('✓ Verso capturé');
                setTimeout(() => {
                    if (isMountedRef.current) {
                        uploadBothSides(frontUri!, photo.uri);
                    }
                }, 800);
            }
        } catch {
            Alert.alert('Erreur', 'Capture échouée. Réessayez.');
        }
    }, [step, frontUri]);

    // ── Derived values ──
    const frameColor = useMemo(() => {
        switch (detectionStatus) {
            case 'detected': return '#22c55e';
            case 'captured': return '#22c55e';
            case 'transitioning': return '#22c55e';
            default: return '#FFFFFF';
        }
    }, [detectionStatus]);

    const statusColor = useMemo(() => {
        switch (detectionStatus) {
            case 'detected': return '#22c55e';
            case 'captured': return '#22c55e';
            case 'scanning': return '#FFFFFF';
            case 'transitioning': return '#FACC15';
            default: return '#FFFFFF';
        }
    }, [detectionStatus]);

    // ── Permission screen ──
    if (!permission?.granted) {
        return (
            <View style={[styles.center, { backgroundColor: C.background }]}>
                <View style={[styles.iconBox, { backgroundColor: C.primary + '15' }]}>
                    <CameraIcon size={40} color={C.primary} />
                </View>
                <Typography variant="h3" style={{ color: C.textPrimary, marginBottom: spacing.md, textAlign: 'center' }}>
                    Permission caméra requise
                </Typography>
                <Typography variant="body" style={{ color: C.textSecondary, marginBottom: spacing.xl, textAlign: 'center' }}>
                    Nous avons besoin de votre caméra pour scanner votre pièce d'identité.
                </Typography>
                <Button
                    label="Autoriser l'accès"
                    onPress={requestPermission}
                    fullWidth
                    size="lg"
                />
            </View>
        );
    }

    // ── Flip transition overlay ──
    if (detectionStatus === 'transitioning') {
        return (
            <View style={[styles.root, { backgroundColor: '#0A0A0A' }]}>
                <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
                <View style={styles.transitionOverlay}>
                    <View style={styles.flipIconContainer}>
                        <Animated.View style={[styles.flipCard, {
                            transform: [
                                { perspective: 1000 },
                                { rotateY: flipProgress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }
                            ]
                        }]}>
                            <View style={styles.flipCardInner}>
                                <Text style={styles.flipEmoji}>🪪</Text>
                            </View>
                        </Animated.View>
                    </View>
                    <Typography variant="h3" style={{ color: '#FFF', marginTop: 30, textAlign: 'center' }}>
                        Retournez votre carte
                    </Typography>
                    <Typography variant="body" style={{ color: 'rgba(255,255,255,0.6)', marginTop: 10, textAlign: 'center' }}>
                        {docType === 'driver_license' ? 'Présentez le verso de votre permis' : 'Présentez le verso de votre CIN'}
                    </Typography>
                    <ProgressBar step="back" />
                </View>
            </View>
        );
    }

    // ── Camera screen ──
    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torchOn}
                animateShutter={false}
            />

            {/* Dark overlay bands */}
            <View style={[styles.band, { top: 0, height: FRAME_TOP }]} />
            <View style={[styles.band, { top: FRAME_TOP + FRAME_H, bottom: 0 }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, left: 0, width: FRAME_LEFT }]} />
            <View style={[styles.band, { top: FRAME_TOP, height: FRAME_H, right: 0, width: FRAME_LEFT }]} />

            {/* Card frame guide */}
            <Animated.View style={[styles.frame, {
                width: FRAME_W, height: FRAME_H,
                top: FRAME_TOP, left: FRAME_LEFT,
                borderColor: frameColor,
                transform: [{ scale: pulseAnim }],
            }]}>
                <AnimatedCorner pos="TL" color={frameColor} />
                <AnimatedCorner pos="TR" color={frameColor} />
                <AnimatedCorner pos="BL" color={frameColor} />
                <AnimatedCorner pos="BR" color={frameColor} />

                {detectionStatus === 'captured' && (
                    <View style={styles.checkOverlay}>
                        <Text style={styles.bigCheck}>✓</Text>
                    </View>
                )}
            </Animated.View>

            {/* Header */}
            <View style={[styles.header, { paddingTop: Math.max(insets.top, 50) + 15 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
                    <ChevronLeft color="#FFF" size={26} />
                </TouchableOpacity>

                <ProgressBar step={step} />

                <TouchableOpacity onPress={() => setTorchOn(t => !t)} style={styles.headerBtn}>
                    {torchOn ? <Zap color="#FACC15" size={22} /> : <ZapOff color="#FFF" size={22} />}
                </TouchableOpacity>
            </View>

            {/* Status indicator */}
            <View style={styles.statusContainer}>
                <View style={[styles.statusPill, { borderColor: statusColor + '40' }]}>
                    {detectionStatus === 'scanning' && (
                        <View style={[styles.scanDot, { backgroundColor: statusColor }]} />
                    )}
                    {detectionStatus === 'detected' && (
                        <Text style={{ color: statusColor, fontSize: 14, marginRight: 8 }}>⬤</Text>
                    )}
                    {detectionStatus === 'captured' && (
                        <Text style={{ color: statusColor, fontSize: 16, marginRight: 8 }}>✓</Text>
                    )}
                    <Typography variant="bodyMedium" style={{ color: statusColor }}>
                        {statusText}
                    </Typography>
                </View>
            </View>

            {/* Footer — only shows fallback button or uploading state */}
            <View style={[styles.footer, { paddingBottom: insets.bottom + 30 }]}>
                {isUploading && (
                    <View style={styles.uploadingPill}>
                        <Typography variant="bodyMedium" style={{ color: '#FFF' }}>
                            Envoi en cours...
                        </Typography>
                    </View>
                )}

                {showFallback && !isUploading && detectionStatus === 'scanning' && (
                    <View>
                        <Typography variant="caption" style={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginBottom: 12 }}>
                            Détection automatique impossible
                        </Typography>
                        <Button
                            label="Capturer manuellement"
                            onPress={manualCapture}
                            fullWidth
                            size="lg"
                            leftIcon={<CameraIcon size={20} color="#FFF" />}
                        />
                    </View>
                )}

                {!showFallback && !isUploading && detectionStatus === 'scanning' && (
                    <View style={styles.tipsRow}>
                        <Typography variant="caption" style={{ color: 'rgba(255,255,255,0.5)' }}>
                            Capture automatique • Fond uni • Bonne lumière
                        </Typography>
                    </View>
                )}
            </View>
        </View>
    );
};

// ─── Styles ───────────────────────────────────────────────────
const progressStyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        marginHorizontal: 10,
    },
    stepRow: { flexDirection: 'row', alignItems: 'center' },
    dot: {
        width: 22, height: 22, borderRadius: 11,
        alignItems: 'center', justifyContent: 'center',
    },
    check: { color: '#FFF', fontSize: 11, fontWeight: '700' },
    label: { fontSize: 11, fontWeight: '600', marginLeft: 4, marginRight: 4 },
    line: { width: 20, height: 2, borderRadius: 1, marginHorizontal: 2 },
});

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
    iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },

    band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.65)' },
    frame: { position: 'absolute', borderWidth: 1.5, borderRadius: 16 },

    checkOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(34,197,94,0.15)', borderRadius: 14,
    },
    bigCheck: { fontSize: 60, color: '#22c55e' },

    header: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
    },
    headerBtn: {
        width: 44, height: 44, borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center', justifyContent: 'center',
    },

    statusContainer: {
        position: 'absolute', bottom: 180, left: 0, right: 0,
        alignItems: 'center',
    },
    statusPill: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 30, borderWidth: 1,
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    scanDot: {
        width: 8, height: 8, borderRadius: 4, marginRight: 10,
    },

    footer: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingHorizontal: spacing.xl,
    },
    tipsRow: { alignItems: 'center', marginBottom: 10 },
    uploadingPill: {
        alignSelf: 'center',
        paddingHorizontal: 24, paddingVertical: 12,
        borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)',
        marginBottom: 10,
    },

    // Transition screen
    transitionOverlay: {
        flex: 1, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: 40,
    },
    flipIconContainer: { width: 120, height: 80 },
    flipCard: { width: 120, height: 80 },
    flipCardInner: {
        width: 120, height: 80, borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    },
    flipEmoji: { fontSize: 40 },
});

export default IDCardCaptureScreen;
