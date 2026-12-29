import React, { useState, useEffect, useRef } from 'react';

const LAST_ACTIVITY_KEY = 'rn_last_activity';
const PASSWORD_KEY = 'rn_app_password';
const DEFAULT_PASSWORD = '1981';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export const SecurityLockWall: React.FC = () => {
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;

    // Ensure password exists in localStorage
    if (!localStorage.getItem(PASSWORD_KEY)) {
      localStorage.setItem(PASSWORD_KEY, DEFAULT_PASSWORD);
    }

    const last = localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!last) {
      // First time opening the app: lock immediately and require password
      return true;
    }

    const elapsed = Date.now() - Number(last);
    return elapsed >= TWENTY_FOUR_HOURS_MS;
  });

  const [inputVal, setInputVal] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Check on tab focus / visibilitychange if 24 hours elapsed
  useEffect(() => {
    const checkElapsed = () => {
      const last = localStorage.getItem(LAST_ACTIVITY_KEY);
      if (last) {
        const elapsed = Date.now() - Number(last);
        if (elapsed >= TWENTY_FOUR_HOURS_MS) {
          setIsLocked(true);
        }
      }
    };

    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkElapsed();
      }
    });
    window.addEventListener('focus', checkElapsed);

    return () => {
      window.removeEventListener('focus', checkElapsed);
    };
  }, []);

  // While unlocked, keep last activity timestamp fresh during user interactions
  useEffect(() => {
    if (isLocked) return;

    let lastUpdated = Date.now();
    localStorage.setItem(LAST_ACTIVITY_KEY, lastUpdated.toString());

    const updateActivity = () => {
      const now = Date.now();
      // Throttle writes to once every 30 seconds
      if (now - lastUpdated > 30 * 1000) {
        lastUpdated = now;
        localStorage.setItem(LAST_ACTIVITY_KEY, now.toString());
      }
    };

    window.addEventListener('pointerdown', updateActivity, { passive: true });
    window.addEventListener('keydown', updateActivity, { passive: true });
    window.addEventListener('scroll', updateActivity, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', updateActivity);
      window.removeEventListener('keydown', updateActivity);
      window.removeEventListener('scroll', updateActivity);
    };
  }, [isLocked]);

  // Keep focus on input when locked
  useEffect(() => {
    if (isLocked) {
      setInputVal('');
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isLocked]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputVal(value);

    const savedPassword = localStorage.getItem(PASSWORD_KEY) || DEFAULT_PASSWORD;

    // Auto check if password is correct - instant unlock with no buttons
    if (value === savedPassword) {
      const now = Date.now();
      localStorage.setItem(LAST_ACTIVITY_KEY, now.toString());
      setIsLocked(false);
      setInputVal('');
    }
  };

  if (!isLocked) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[999999] bg-[#000000] flex items-center justify-center p-0 m-0 select-none cursor-default"
      style={{ touchAction: 'none' }}
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex flex-col items-center justify-center p-0 m-0 w-full max-w-xs">
        {/* Stark non-user friendly password input: no buttons, no enter button, auto-unlocks upon correct password */}
        <input
          ref={inputRef}
          type="password"
          value={inputVal}
          onChange={handleChange}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          className="w-48 bg-black text-white text-center text-sm font-mono border border-neutral-800 rounded-none px-3 py-2 outline-none focus:border-neutral-600 focus:ring-0 transition-none"
        />
      </div>
    </div>
  );
};
