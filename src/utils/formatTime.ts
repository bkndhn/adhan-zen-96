/**
 * Shared time formatting utility for Adhan Zen 96
 * Ensures consistent 12-hour AM/PM display across the entire app
 */

/**
 * Convert any time string to 12-hour AM/PM format
 * Handles: "HH:MM", "HH:MM:SS", "H:MM", already-formatted "H:MM AM/PM", empty strings
 */
export function formatTime12h(time: string | undefined | null): string {
    if (!time || typeof time !== 'string') return '';

    const trimmed = time.trim();
    if (!trimmed) return '';

    // Already in 12h format
    if (/\d{1,2}:\d{2}\s*(AM|PM|am|pm)/i.test(trimmed)) {
        return trimmed.toUpperCase().replace(/(AM|PM)/i, (m) => ` ${m.toUpperCase()}`).replace(/\s+/g, ' ').trim();
    }

    // Parse HH:MM or HH:MM:SS or H:MM
    const parts = trimmed.split(':');
    if (parts.length < 2) return trimmed;

    let h = parseInt(parts[0], 10);
    const m = parts[1].padStart(2, '0');

    if (isNaN(h)) return trimmed;

    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;

    return `${h}:${m} ${ampm}`;
}

/**
 * Parse a time string (HH:MM or H:MM AM/PM) into total minutes since midnight
 */
export function parseTimeToMinutes(time: string): number {
    if (!time) return 0;

    const trimmed = time.trim();

    // Handle AM/PM format
    const ampmMatch = trimmed.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (ampmMatch) {
        let h = parseInt(ampmMatch[1], 10);
        const m = parseInt(ampmMatch[2], 10);
        const period = ampmMatch[3].toUpperCase();
        if (period === 'AM' && h === 12) h = 0;
        if (period === 'PM' && h !== 12) h += 12;
        return h * 60 + m;
    }

    // Handle 24h format
    const parts = trimmed.split(':');
    if (parts.length >= 2) {
        const h = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
    }

    return 0;
}

/**
 * Format a time difference as human-readable string
 */
export function formatTimeDiff(oldTime: string, newTime: string): string {
    const old12 = formatTime12h(oldTime);
    const new12 = formatTime12h(newTime);
    return `${old12} → ${new12}`;
}
