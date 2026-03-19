import React, { memo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { colors }  from '../../theme/colors';
import { radius }  from '../../theme/radius';
import { spacing } from '../../theme/spacing';
import { fontFamilies, fontWeights } from '../../theme/typography';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export interface TimeValue {
  hours:   number; // 1-12
  minutes: number; // 0-55 (step 5)
  period:  'AM' | 'PM';
}

export interface TimePickerProps {
  value: TimeValue;
  onChange: (v: TimeValue) => void;
  /** Quick presets (optional) */
  presets?: Array<{ label: string; hours: number; minutes: number; period: 'AM' | 'PM'; hot?: boolean }>;
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, '0');

// ─────────────────────────────────────────────────────────────
// TimePicker — mirrors the .tp-* layout from design-system.html
// ─────────────────────────────────────────────────────────────
const TimePicker = memo(({ value, onChange, presets }: TimePickerProps) => {

  const incHours = useCallback(() => {
    const h = (value.hours % 12) + 1;
    onChange({ ...value, hours: h === 0 ? 12 : h });
  }, [value, onChange]);

  const decHours = useCallback(() => {
    const h = value.hours - 1;
    onChange({ ...value, hours: h === 0 ? 12 : h });
  }, [value, onChange]);

  const incMinutes = useCallback(() => {
    onChange({ ...value, minutes: (value.minutes + 5) % 60 });
  }, [value, onChange]);

  const decMinutes = useCallback(() => {
    onChange({ ...value, minutes: (value.minutes - 5 + 60) % 60 });
  }, [value, onChange]);

  const setPeriod = useCallback((period: 'AM' | 'PM') => {
    onChange({ ...value, period });
  }, [value, onChange]);

  const applyPreset = useCallback((
    h: number, m: number, p: 'AM' | 'PM'
  ) => {
    onChange({ hours: h, minutes: m, period: p });
  }, [onChange]);

  return (
    <View style={styles.wrapper}>
      {/* Time spinner */}
      <View style={styles.spinner}>
        {/* Hours */}
        <View style={styles.column}>
          <TouchableOpacity style={styles.arrow} onPress={incHours}>
            <Text style={styles.arrowText}>▲</Text>
          </TouchableOpacity>
          <Text style={styles.digit}>{pad(value.hours)}</Text>
          <TouchableOpacity style={styles.arrow} onPress={decHours}>
            <Text style={styles.arrowText}>▼</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.colon}>:</Text>

        {/* Minutes */}
        <View style={styles.column}>
          <TouchableOpacity style={styles.arrow} onPress={incMinutes}>
            <Text style={styles.arrowText}>▲</Text>
          </TouchableOpacity>
          <Text style={styles.digit}>{pad(value.minutes)}</Text>
          <TouchableOpacity style={styles.arrow} onPress={decMinutes}>
            <Text style={styles.arrowText}>▼</Text>
          </TouchableOpacity>
        </View>

        {/* AM / PM */}
        <View style={styles.periodContainer}>
          <TouchableOpacity
            style={[styles.periodBtn, value.period === 'AM' && styles.periodActive]}
            onPress={() => setPeriod('AM')}
          >
            <Text style={[styles.periodText, value.period === 'AM' && styles.periodTextActive]}>AM</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.periodBtn, value.period === 'PM' && styles.periodActive]}
            onPress={() => setPeriod('PM')}
          >
            <Text style={[styles.periodText, value.period === 'PM' && styles.periodTextActive]}>PM</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Presets */}
      {presets && presets.length > 0 && (
        <View style={styles.presets}>
          {presets.map((p, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.preset, p.hot && styles.presetHot]}
              onPress={() => applyPreset(p.hours, p.minutes, p.period)}
              activeOpacity={0.75}
            >
              <Text style={[styles.presetText, p.hot && styles.presetTextHot]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
});

TimePicker.displayName = 'TimePicker';

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.sp4,
    gap: spacing.sp3,
  },
  spinner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sp2,
  },
  column: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  arrow: {
    width: 40,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.n100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    fontSize: 12,
    color: colors.n600,
  },
  digit: {
    fontSize: 42,
    fontWeight: fontWeights.extraBold,
    color: colors.n900,
    fontFamily: fontFamilies.primary,
    letterSpacing: -1,
    minWidth: 64,
    textAlign: 'center',
  },
  colon: {
    fontSize: 36,
    fontWeight: fontWeights.bold,
    color: colors.n300,
    marginBottom: 8,
    fontFamily: fontFamilies.primary,
  },
  periodContainer: {
    gap: 6,
    marginLeft: spacing.sm,
  },
  periodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.n200,
    backgroundColor: colors.white,
  },
  periodActive: {
    backgroundColor: colors.primaryPale,
    borderWidth: 1.5,
    borderColor: colors.primaryLight,
  },
  periodText: {
    fontSize: 12,
    fontWeight: fontWeights.bold,
    color: colors.n500,
    fontFamily: fontFamilies.primary,
  },
  periodTextActive: {
    color: colors.primaryDark,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  preset: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.n200,
    backgroundColor: colors.white,
  },
  presetHot: {
    borderColor: colors.primaryLight,
    backgroundColor: colors.primaryPale,
  },
  presetText: {
    fontSize: 11,
    fontWeight: fontWeights.bold,
    color: colors.n700,
    fontFamily: fontFamilies.primary,
  },
  presetTextHot: {
    color: colors.primaryDark,
  },
});

export default TimePicker;
