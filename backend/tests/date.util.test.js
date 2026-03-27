const DateUtil = require('../src/utils/date.util');
const moment = require('moment');

describe('DateUtil Utility', () => {
    
    test('format should return default format DD/MM/YYYY', () => {
        const date = new Date('2025-05-15');
        expect(DateUtil.format(date)).toBe('15/05/2025');
    });

    test('formatDateTime should return DD/MM/YYYY HH:mm', () => {
        const date = new Date('2025-05-15T10:30:00');
        expect(DateUtil.formatDateTime(date)).toBe('15/05/2025 10:30');
    });

    test('formatDuration should handle min and h cases', () => {
        expect(DateUtil.formatDuration(45)).toBe('45 min');
        expect(DateUtil.formatDuration(60)).toBe('1 h');
        expect(DateUtil.formatDuration(125)).toBe('2h 5m');
    });

    test('isToday and isTomorrow', () => {
        const today = new Date();
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);
        
        expect(DateUtil.isToday(today)).toBe(true);
        expect(DateUtil.isTomorrow(tomorrow)).toBe(true);
    });

    test('isPast and isFuture', () => {
        const past = new Date('2000-01-01');
        const future = new Date('2099-01-01');
        
        expect(DateUtil.isPast(past)).toBe(true);
        expect(DateUtil.isFuture(future)).toBe(true);
    });

    test('diff helpers', () => {
        const d1 = new Date('2025-01-02');
        const d2 = new Date('2025-01-01');
        
        expect(DateUtil.diffInDays(d1, d2)).toBe(1);
        expect(DateUtil.diffInHours(d1, d2)).toBe(24);
    });

    test('getTripDateDisplay should return relative labels', () => {
        const today = new Date();
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);
        const other = new Date('2025-12-25');
        
        expect(DateUtil.getTripDateDisplay(today)).toBe("Aujourd'hui");
        expect(DateUtil.getTripDateDisplay(tomorrow)).toBe("Demain");
        expect(DateUtil.getTripDateDisplay(other)).toBeDefined();
    });

    test('getAvailableTripDates returns 30 entries', () => {
        const dates = DateUtil.getAvailableTripDates();
        expect(dates.length).toBe(30);
        expect(dates[0].label).toBe("Aujourd'hui");
    });

    test('getTimeSlots returns 48 entries', () => {
        const slots = DateUtil.getTimeSlots();
        expect(slots.length).toBe(48);
        expect(slots[0].value).toBe('00:00');
    });
});
