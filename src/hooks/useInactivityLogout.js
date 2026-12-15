import { useEffect, useRef } from 'react';
import { INACTIVITY_LOGOUT_MS } from '../constants/vault';

export function useInactivityLogout(userEmail, onLogout) {
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;

  useEffect(() => {
    if (!userEmail) return undefined;
    let timer;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        onLogoutRef.current('Signed out after 30 minutes of inactivity');
      }, INACTIVITY_LOGOUT_MS);
    };
    const opts = { passive: true, capture: true };
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    for (const e of events) window.addEventListener(e, reset, opts);
    reset();
    return () => {
      window.clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, reset, opts);
    };
  }, [userEmail]);
}
