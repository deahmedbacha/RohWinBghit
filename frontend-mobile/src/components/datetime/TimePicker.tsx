import React, { memo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { colors, radius, spacing, fontFamilies, fontWeights, typography }  from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useTheme } from '../../context/ThemeContext';
import { ChevronUp, ChevronDown } from 'lucide-react-native';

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
  const { colors: D, isDark } = useTheme();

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
          <TouchableOpacity style={[styles.arrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]} onPress={incHours}>
            <ChevronUp size={18} color={D.textPrimary} />
          </TouchableOpacity>
          <Typography variant="h1" color={D.textPrimary}>{pad(value.hours)}</Typography>
          <TouchableOpacity style={[styles.arrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]} onPress={decHours}>
            <ChevronDown size={18} color={D.textPrimary} />
          </TouchableOpacity>
        </View>

        <Typography variant="h2" color={D.textLight} style={{ marginBottom: 12 }}>:</Typography>

        {/* Minutes */}
        <View style={styles.column}>
          <TouchableOpacity style={[styles.arrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]} onPress={incMinutes}>
            <ChevronUp size={18} color={D.textPrimary} />
          </TouchableOpacity>
          <Typography variant="h1" color={D.textPrimary}>{pad(value.minutes)}</Typography>
          <TouchableOpacity style={[styles.arrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]} onPress={decMinutes}>
            <ChevronDown size={18} color={D.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* AM / PM */}
        <View style={styles.periodContainer}>
          <TouchableOpacity
            style={[
                styles.periodBtn, 
                value.period === 'AM' && { backgroundColor: D.primary, borderColor: D.primary }
            ]}
            onPress={() => setPeriod('AM')}
          >
            <Typography 
                variant="captionBold" 
                color={value.period === 'AM' ? '#FFFFFF' : D.textSecondary}
            >
                AM
            </Typography>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
                styles.periodBtn, 
                value.period === 'PM' && { backgroundColor: D.primary, borderColor: D.primary }
            ]}
            onPress={() => setPeriod('PM')}
          >
            <Typography 
                variant="captionBold" 
                color={value.period === 'PM' ? '#FFFFFF' : D.textSecondary}
            >
                PM
            </Typography>
          </TouchableOpacity>
        </View>
      </View>

      {/* Presets */}
      {presets && presets.length > 0 && (
        <View style={styles.presets}>
          {presets.map((p, i) => (
            <TouchableOpacity
              key={i}
              style={[
                  styles.preset, 
                  p.hot && { borderColor: D.primary, backgroundColor: D.primary + '10' }
              ]}
              onPress={() => applyPreset(p.hours, p.minutes, p.period)}
              activeOpacity={0.75}
            >
              <Typography 
                variant="micro" 
                color={p.hot ? D.primary : D.textSecondary}
                style={{ fontWeight: fontWeights.bold as any }}
              >
                {p.label}
              </Typography>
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
    padding: spacing.sp2,
    gap: spacing.sp4,
  },
  spinner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sp4,
  },
  column: {
    alignItems: 'center',
    gap: spacing.sp2,
  },
  arrow: {
    width: 44,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodContainer: {
    gap: 8,
    marginLeft: spacing.sp2,
  },
  periodBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: 'rgba(0,0,0,0.03)',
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
    borderColor: 'rgba(0,0,0,0.1)',
  },
});

export default TimePicker;
