import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

/**
 * Centered Date Formatting Utility
 */

export const formatDateDDMonth = (date: string | Date | undefined | null) => {
    if (!date) return '';
    try {
        const d = typeof date === 'string' ? new Date(date) : date;
        // DD MMMM (e.g., 03 septembre)
        return format(d, 'dd MMMM', { locale: fr });
    } catch (e) {
        console.error('[DateUtils] Invalid date:', date);
        return '';
    }
};

export const formatTimeHHmm = (date: string | Date | undefined | null) => {
    if (!date) return '--:--';
    try {
        const d = typeof date === 'string' ? new Date(date) : date;
        return format(d, 'HH:mm');
    } catch (e) {
        return '--:--';
    }
};
