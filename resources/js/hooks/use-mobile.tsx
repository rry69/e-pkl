import { useSyncExternalStore } from 'react';

const MOBILE_BREAKPOINT = 768;
// Sidebar switches to the off-canvas drawer below the desktop breakpoint.
const SIDEBAR_DRAWER_BREAKPOINT = 1280;
// Data tables switch to stacked cards below the desktop layout.
const COMPACT_BREAKPOINT = 1024;

function createMediaQuery(query: string) {
    const mql =
        typeof window === 'undefined' ? undefined : window.matchMedia(query);

    return {
        subscribe(callback: () => void) {
            if (!mql) {
                return () => {};
            }

            mql.addEventListener('change', callback);

            return () => {
                mql.removeEventListener('change', callback);
            };
        },
        getSnapshot: (): boolean => mql?.matches ?? false,
    };
}

const mobileQuery = createMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
const sidebarDrawerQuery = createMediaQuery(
    `(max-width: ${SIDEBAR_DRAWER_BREAKPOINT - 1}px)`,
);
const compactQuery = createMediaQuery(
    `(max-width: ${COMPACT_BREAKPOINT - 1}px)`,
);

function getServerSnapshot(): boolean {
    return false;
}

export function useIsMobile(): boolean {
    return useSyncExternalStore(
        mobileQuery.subscribe,
        mobileQuery.getSnapshot,
        getServerSnapshot,
    );
}

export function useIsSidebarDrawer(): boolean {
    return useSyncExternalStore(
        sidebarDrawerQuery.subscribe,
        sidebarDrawerQuery.getSnapshot,
        getServerSnapshot,
    );
}

export function useIsCompact(): boolean {
    return useSyncExternalStore(
        compactQuery.subscribe,
        compactQuery.getSnapshot,
        getServerSnapshot,
    );
}
