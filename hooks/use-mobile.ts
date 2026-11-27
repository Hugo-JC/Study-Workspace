import * as React from 'react';

const MOBILE_BREAKPOINT = 768;

function subscribeMobile(callback: () => void) {
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getMobileSnapshot() {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

function subscribeCoarsePointer(callback: () => void) {
  const mql = window.matchMedia('(pointer: coarse)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getCoarsePointerSnapshot() {
  return window.matchMedia('(pointer: coarse)').matches;
}

function getFalseSnapshot() {
  return false;
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    getFalseSnapshot
  );
}

export function useIsCoarsePointer() {
  return React.useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    getFalseSnapshot
  );
}

/**
 * Tracks mobile software keyboard height using visualViewport so bottom
 * navigation hides cleanly and touch editor toolbars float right above keys.
 */
export function useVirtualKeyboardState() {
  const [state, setState] = React.useState<{
    open: boolean;
    offsetBottom: number;
  }>({ open: false, offsetBottom: 0 });

  React.useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      const diff = window.innerHeight - vv.height - vv.offsetTop;
      const open = diff > 140;
      setState({
        open,
        offsetBottom: open ? Math.max(0, Math.round(diff)) : 0,
      });
    };

    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  return state;
}
