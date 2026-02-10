/**
 * Formats a date string or object into DD/MM/YYYY format.
 * @param {string|Date} date - The date to format.
 * @param {string} fallback - Fallback string if date is invalid (default: '-').
 * @returns {string} Formatted date string.
 */
export const formatDate = (date, fallback = '-') => {
    if (!date) return fallback;
    try {
        const d = new Date(date);
        if (isNaN(d.getTime())) return fallback;

        return d.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch (err) {
        return fallback;
    }
};

/**
 * Formats time to 12-hour format with AM/PM
 * @param {string|Date} date 
 * @returns {string}
 */
export const formatTime = (date) => {
    if (!date) return '';
    try {
        return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    } catch (e) { return ''; }
};

/**
 * Formats date and time
 */
export const formatDateTime = (date) => {
    if (!date) return '-';
    return `${formatDate(date)} ${formatTime(date)}`;
};
