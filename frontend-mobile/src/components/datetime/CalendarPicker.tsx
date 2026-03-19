import React, { memo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { colors }  from '../../theme/colors';
import { radius }  from '../../theme/radius';
import { spacing } from '../../theme/spacing';
import { fontFamilies, fontWeights } from '../../theme/typography';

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
      {/* Header */}
      <View style={styles.calHeader}>
        <TouchableOpacity onPress={prevMonth} style={styles.navArrow}>
          <Text style={styles.navArrowText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.calTitle}>
          {MONTHS[viewMonth]} {viewYear}
        </Text>
        <TouchableOpacity onPress={nextMonth} style={styles.navArrow}>
          <Text style={styles.navArrowText}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Week days header */}
      <View style={styles.weekRow}>
        {DAYS_FR.map((d, i) => (
          <Text key={i} style={styles.weekDay}>{d}</Text>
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
                isSelected && styles.daySel,
                isPast && styles.dayPast,
                isToday && !isSelected && styles.dayToday,
              ]}
              onPress={isPast ? undefined : () => onDay(day)}
              disabled={isPast}
              activeOpacity={0.75}
            >
              <Text style={[
                styles.dayNum,
                isPast    && styles.dayNumPast,
                isSelected && styles.dayNumSel,
                isToday && !isSelected && styles.dayNumToday,
              ]}>
                {day}
              </Text>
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
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.sp4,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sp3,
  },
  navArrow: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.n100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrowText: {
    fontSize: 20,
    color: colors.n700,
    lineHeight: 24,
  },
  calTitle: {
    fontSize: 14,
    fontWeight: fontWeights.bold,
    color: colors.n800,
    fontFamily: fontFamilies.primary,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: fontWeights.bold,
    color: colors.n400,
    fontFamily: fontFamilies.primary,
    letterSpacing: 0.5,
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
    borderRadius: radius.full,
  },
  dayPast: {
    opacity: 0.35,
  },
  dayToday: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  daySel: {
    backgroundColor: colors.primary,
  },
  dayNum: {
    fontSize: 13,
    fontWeight: fontWeights.bold,
    color: colors.n900,
    fontFamily: fontFamilies.primary,
  },
  dayNumPast: {
    color: colors.n400,
    fontWeight: fontWeights.regular,
  },
  dayNumSel: {
    color: colors.white,
    fontWeight: fontWeights.extraBold,
  },
  dayNumToday: {
    color: colors.primary,
  },
});

export default CalendarPicker;
