'use client';

import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useTranslations } from 'next-intl';

import type { SavingsInput } from '@/shared/savings/types';

import { BuckyOrbLayers, CoachPanel, CoachToggle } from './CoachPanel';

type CoachState = {
  open: boolean;
  toggle: () => void;
  close: () => void;
  /** What the calculator currently shows, when it is on screen. */
  inputRef: { current: SavingsInput | null };
};

const CoachContext = createContext<CoachState | null>(null);

/** Keeps the coach and its conversation alive across pages. */
export function CoachProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<SavingsInput | null>(null);
  const toggle = useCallback(() => setOpen((current) => !current), []);
  const close = useCallback(() => setOpen(false), []);

  const value = useMemo(() => ({ open, toggle, close, inputRef }), [open, toggle, close]);
  return <CoachContext.Provider value={value}>{children}</CoachContext.Provider>;
}

function useCoach(): CoachState {
  const coach = useContext(CoachContext);
  if (!coach) throw new Error('useCoach must be used inside CoachProvider');
  return coach;
}

/** Lets the coach save the calculator's unsaved input before it answers. */
export function useShareCoachInput(input: SavingsInput, enabled: boolean) {
  const { inputRef } = useCoach();

  useEffect(() => {
    if (!enabled) return;
    inputRef.current = input;
    return () => {
      inputRef.current = null;
    };
  }, [input, enabled, inputRef]);
}

/** The chat panel, plus the floating button that opens it on tablets and desktops. */
export function Coach() {
  const { open, toggle, close, inputRef } = useCoach();
  const getInput = useCallback(() => inputRef.current, [inputRef]);

  return (
    <>
      <CoachPanel getInput={getInput} open={open} onClose={close} />
      <CoachToggle open={open} onToggle={toggle} />
    </>
  );
}

/** Raised centre button of the phone tab bar. */
export function CoachTab() {
  const t = useTranslations('coach');
  const { open, toggle } = useCoach();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-controls="coach-panel"
      className={`relative flex h-full w-full flex-col items-center justify-end pb-2 text-[11px] font-medium transition-colors ${
        open ? 'text-secondary' : 'text-stone-500 hover:text-stone-900'
      }`}
    >
      <span
        aria-hidden="true"
        className={`bucky-orb absolute -top-5 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center overflow-hidden rounded-full text-2xl ${
          open ? 'bucky-orb-active' : ''
        }`}
      >
        <BuckyOrbLayers />
        <span className="relative drop-shadow-[0_0_8px_rgba(200,255,230,0.95)]">🦫</span>
      </span>
      {t('title')}
    </button>
  );
}
