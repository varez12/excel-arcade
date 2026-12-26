import { useEffect, useState } from 'react';

const SEP_KEY = 'ea_arg_sep';
const INPUT_KEY = 'ea_input_mode';

let state = {
  sep: safeRead(SEP_KEY) === ';' ? ';' : ',',
  inputMode: safeRead(INPUT_KEY) === 'type' ? 'type' : 'chip',
};

const listeners = new Set();

function safeRead(key) {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeWrite(key, val) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
  } catch {
    // Abaikan jika penyimpanan diblokir browser
  }
}

function emit() {
  listeners.forEach((fn) => fn(state));
}

export function getArgSep() {
  return state.sep;
}

export function setArgSep(next) {
  const val = next === ';' ? ';' : ',';
  if (state.sep === val) return;
  state = { ...state, sep: val };
  safeWrite(SEP_KEY, val);
  emit();
}

export function getInputMode() {
  return state.inputMode;
}

export function setInputMode(next) {
  const val = next === 'type' ? 'type' : 'chip';
  if (state.inputMode === val) return;
  state = { ...state, inputMode: val };
  safeWrite(INPUT_KEY, val);
  emit();
}

export function usePrefs() {
  const [snap, setSnap] = useState(state);
  useEffect(() => {
    listeners.add(setSnap);
    setSnap(state);
    return () => listeners.delete(setSnap);
  }, []);
  return {
    sep: snap.sep,
    inputMode: snap.inputMode,
    setSep: setArgSep,
    setInputMode,
  };
}
