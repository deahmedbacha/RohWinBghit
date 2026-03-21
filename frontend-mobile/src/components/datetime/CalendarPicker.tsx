import React, { memo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { colors, radius, spacing, fontFamilies, fontWeights, typography }  from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useTheme } from '../../context/ThemeContext';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const MONTHS = [
  'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre',
];
const DAYS_FR = ['L','M','M','J','V','S','D'];

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export interface CalendarPickerProps {
  /** Currently selected date, or null */
  selectedDate: Date | null;
  /** Minimum selectable date (defaults to today) */
  minDate?: Date;
  onChange: (date: Date) => void;
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
const getDaysInMonth = (year: number, month: number): number =>
  new Date(year, month + 1, 0).getDate();

const getFirstDayOfMonth = (year: number, month: number): number => {
  // 0=Sun, adjust so Mon=0
  return (new Date(year, month, 1).getDay() + 6) % 7;
};

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth()    === b.getMonth() &&
  a.getDate()     === b.getDate();

// ─────────────────────────────────────────────────────────────
// CalendarPicker — mirrors .cal-* classes from design-system.html
// ─────────────────────────────────────────────────────────────
const CalendarPicker = memo(({
  selectedDate,
  minDate,
  onChange,
}: CalendarPickerProps) => {
  const { colors: D, isDark } = useTheme();
  const today    = new Date();
  const min      = minDate ?? today;

  const [viewYear,  setViewYear]  = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay    = getFirstDayOfMonth(viewYear, viewMonth);

  const prevMonth = useCallback(() => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  }, [viewMonth]);

  const nextMonth = useCallback(() => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  }, [viewMonth]);

  const onDay = useCallback((day: number) => {
    const date = new Date(viewYear, viewMonth, day);
    if (date < min) return;
    onChange(date);
  }, [viewYear, viewMonth, min, onChange]);

  // Build grid cells
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // Pad to complete last row
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={styles.calendar}>
      <View style={styles.calHeader}>
        <TouchableOpacity onPress={prevMonth} style={[styles.navArrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]}>
          <ChevronLeft size={18} color={D.textPrimary} />
        </TouchableOpacity>
        <Typography variant="bodyBold" color={D.textPrimary}>
          {MONTHS[viewMonth]} {viewYear}
        </Typography>
        <TouchableOpacity onPress={nextMonth} style={[styles.navArrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]}>
          <ChevronRight size={18} color={D.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Week days header */}
      <View style={styles.weekRow}>
        {DAYS_FR.map((d, i) => (
          <Typography key={i} variant="micro" color={D.textMuted} style={styles.weekDay}>{d}</Typography>
        ))}
      </View>

      {/* Days grid */}
      <View style={styles.grid}>
        {cells.map((day, idx) => {
          if (day == null) return <View key={idx} style={styles.dayCell} />;

          const cellDate  = new Date(viewYear, viewMonth, day);
          const isPast    = cellDate < min && !isSameDay(cellDate, today);
          const isToday   = isSameDay(cellDate, today);
          const isSelected = selectedDate != null && isSameDay(cellDate, selectedDate);

          return (
            <TouchableOpacity
              key={idx}
              style={[
                styles.dayCell,
                styles.dayBtn,
                isSelected && { backgroundColor: D.primary },
                isPast && styles.dayPast,
                isToday && !isSelected && { borderWidth: 1.5, borderColor: D.primary },
              ]}
              onPress={isPast ? undefined : () => onDay(day)}
              disabled={isPast}
              activeOpacity={0.75}
            >
              <Typography 
                variant="bodyBold" 
                color={isSelected ? '#FFFFFF' : (isToday ? D.primary : (isPast ? D.textMuted : D.textPrimary))}
                style={[
                    isPast && { fontWeight: fontWeights.regular as any }
                ]}
              >
                {day}
              </Typography>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

CalendarPicker.displayName = 'CalendarPicker';

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  calendar: {
    borderRadius: radius.xl,
    padding: spacing.sp4,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sp4,
  },
  navArrow: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: spacing.sp2,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    letterSpacing: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%` as any,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  dayBtn: {
    borderRadius: 12,
  },
  dayPast: {
    opacity: 0.2,
  },
});

export default CalendarPicker;
