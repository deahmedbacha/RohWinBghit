/**
 * RohWinBghit Design System v3.0
 * Single barrel export for all components
 *
 * Usage:
 *   import { TripCard, Button, Input, BottomNav } from '@/components';
 *   import { CalendarPicker, TimePicker } from '@/components';
 */

// ── Cards ───────────────────────────────────────────────────
export { default as TripCard } from './cards/TripCard';
export type { TripCardProps }  from './cards/TripCard';

// ── UI ──────────────────────────────────────────────────────
export { default as Button } from './ui/Button';
export type { ButtonProps, ButtonVariant, ButtonSize } from './ui/Button';

export { default as Input } from './ui/Input';
export type { InputProps, InputState } from './ui/Input';

// ── Navigation ──────────────────────────────────────────────
export { default as BottomNav } from './navigation/BottomNav';
export type { BottomNavProps, NavTab } from './navigation/BottomNav';

// ── Date & Time ─────────────────────────────────────────────
export { default as CalendarPicker } from './datetime/CalendarPicker';
export type { CalendarPickerProps }  from './datetime/CalendarPicker';

export { default as TimePicker } from './datetime/TimePicker';
export type { TimePickerProps, TimeValue } from './datetime/TimePicker';
