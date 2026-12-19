import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

/**
 * Hold a fast-changing value (search typing) until the user pauses,
 * so the server only gets one request per burst of keystrokes.
 */
export function useDebouncedValue<T>(value: T, delay = 250): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);

    return debounced;
}

/**
 * Reload only the listed props when the filter query changes.
 * The server skips every other prop (dialog option lists, shared
 * auth/notifications), so search, filters, and pagination stay
 * instant and do not re-query unrelated data on every keystroke.
 */
export function useInstantFilters(
    url: string,
    query: Record<string, string>,
    only: string[],
) {
    const key = JSON.stringify(query);
    const onlyKey = only.join(',');
    const lastKey = useRef(key);

    useEffect(() => {
        if (lastKey.current === key) {
            return;
        }
        lastKey.current = key;

        router.get(url, JSON.parse(key) as Record<string, string>, {
            only: onlyKey.split(','),
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }, [key, url, onlyKey]);
}
