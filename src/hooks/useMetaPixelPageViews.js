import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { trackMetaPageView } from '../lib/meta-pixel';

/**
 * Re-fires the Meta Pixel's PageView on every client-side navigation.
 *
 * initMetaPixel() already fires the PageView for the entry URL, so the
 * first render is skipped — otherwise the landing page would be counted
 * twice (and three times under StrictMode's double-invoked effects).
 *
 * Keyed on pathname + search, not the whole location: `?ref=CODE` and
 * `?signin=1` are stripped by App's effects and produce a new location
 * object each time, but a hash change (#section) is the same page as
 * far as Meta's audience-building is concerned.
 */
export function useMetaPixelPageViews() {
    const { pathname, search } = useLocation();
    const isFirstNavigation = useRef(true);

    useEffect(() => {
        if (isFirstNavigation.current) {
            isFirstNavigation.current = false;
            return;
        }
        trackMetaPageView();
    }, [pathname, search]);
}

export default useMetaPixelPageViews;
