export type KeyRole = 'alpha' | 'mod' | 'accent' | 'space';

export type KeyRowProfile = 0 | 1 | 2 | 3 | 4;

export interface KeyDef {
  code: string;
  label: string;
  subLabel?: string;
  width: number; // in u units
  row: KeyRowProfile;
  x: number; // center X in u units from left edge of keybed (0..16)
  role: KeyRole;
  homing?: boolean;
  stabilized?: boolean;
  align?: 'center' | 'left' | 'right';
}

interface RawKey {
  code: string;
  label: string;
  sub?: string;
  w?: number;
  role?: KeyRole;
  homing?: boolean;
  stab?: boolean;
  align?: 'center' | 'left' | 'right';
  gapBefore?: number;
}

export const BOARD_UNITS_X = 16;
export const BOARD_UNITS_Z = 5;

const ROWS: RawKey[][] = [
  // Row 0 (R1 profile - Esc, Numbers, Backspace, Del) -> 16u
  [
    { code: 'Escape', label: 'esc', role: 'accent' },
    { code: 'Digit1', label: '1', sub: '!' },
    { code: 'Digit2', label: '2', sub: '@' },
    { code: 'Digit3', label: '3', sub: '#' },
    { code: 'Digit4', label: '4', sub: '$' },
    { code: 'Digit5', label: '5', sub: '%' },
    { code: 'Digit6', label: '6', sub: '^' },
    { code: 'Digit7', label: '7', sub: '&' },
    { code: 'Digit8', label: '8', sub: '*' },
    { code: 'Digit9', label: '9', sub: '(' },
    { code: 'Digit0', label: '0', sub: ')' },
    { code: 'Minus', label: '-', sub: '_' },
    { code: 'Equal', label: '=', sub: '+' },
    { code: 'Backspace', label: '⌫', w: 2, role: 'mod', stab: true, align: 'right' },
    { code: 'Delete', label: 'del', role: 'mod' },
  ],
  // Row 1 (R2 profile - Tab, QWERTY, \, Home) -> 16u
  [
    { code: 'Tab', label: 'tab', w: 1.5, role: 'mod', align: 'left' },
    { code: 'KeyQ', label: 'Q' },
    { code: 'KeyW', label: 'W' },
    { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
    { code: 'BracketLeft', label: '[', sub: '{' },
    { code: 'BracketRight', label: ']', sub: '}' },
    { code: 'Backslash', label: '\\', sub: '|', w: 1.5, role: 'mod' },
    { code: 'Home', label: 'home', role: 'mod' },
  ],
  // Row 2 (R3 profile - Caps, ASDF, Enter, PgUp) -> 16u
  [
    { code: 'CapsLock', label: 'caps', w: 1.75, role: 'mod', align: 'left' },
    { code: 'KeyA', label: 'A' },
    { code: 'KeyS', label: 'S' },
    { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F', homing: true },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J', homing: true },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';', sub: ':' },
    { code: 'Quote', label: "'", sub: '"' },
    { code: 'Enter', label: 'enter', w: 2.25, role: 'accent', stab: true, align: 'right' },
    { code: 'PageUp', label: 'pgup', role: 'mod' },
  ],
  // Row 3 (R4 profile - LShift, ZXCV, RShift, Up, PgDn) -> 16u
  [
    { code: 'ShiftLeft', label: 'shift', w: 2.25, role: 'mod', stab: true, align: 'left' },
    { code: 'KeyZ', label: 'Z' },
    { code: 'KeyX', label: 'X' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
    { code: 'Comma', label: ',', sub: '<' },
    { code: 'Period', label: '.', sub: '>' },
    { code: 'Slash', label: '/', sub: '?' },
    { code: 'ShiftRight', label: 'shift', w: 1.75, role: 'mod', align: 'right' },
    { code: 'ArrowUp', label: '▲', role: 'mod' },
    { code: 'PageDown', label: 'pgdn', role: 'mod' },
  ],
  // Row 4 (R4 bottom profile - Mods, Space 6.25u, 0.5u CNC brass blocker, Arrows) -> 16u
  [
    { code: 'ControlLeft', label: 'ctrl', w: 1.25, role: 'mod' },
    { code: 'MetaLeft', label: '⌘', w: 1.25, role: 'mod' },
    { code: 'AltLeft', label: 'alt', w: 1.25, role: 'mod' },
    { code: 'Space', label: '', w: 6.25, role: 'space', stab: true },
    { code: 'AltRight', label: 'alt', w: 1.25, role: 'mod' },
    { code: 'Fn', label: 'fn', w: 1.25, role: 'mod' },
    { code: 'ArrowLeft', label: '◀', role: 'mod', gapBefore: 0.5 },
    { code: 'ArrowDown', label: '▼', role: 'mod' },
    { code: 'ArrowRight', label: '▶', role: 'mod' },
  ],
];

export const KEY_LAYOUT: KeyDef[] = [];

ROWS.forEach((rowKeys, rowIndex) => {
  let cursor = 0;
  for (const rk of rowKeys) {
    if (rk.gapBefore) cursor += rk.gapBefore;
    const width = rk.w ?? 1;
    KEY_LAYOUT.push({
      code: rk.code,
      label: rk.label,
      subLabel: rk.sub,
      width,
      row: rowIndex as KeyRowProfile,
      x: cursor + width * 0.5,
      role: rk.role ?? 'alpha',
      homing: rk.homing,
      stabilized: rk.stab,
      align: rk.align ?? 'center',
    });
    cursor += width;
  }
});

// Position of the 0.5u blocker accent between Fn and Left Arrow (Row 4)
export const BLOCKER_UNIT_X = 12.75; // 12.5 .. 13.0
export const BLOCKER_UNIT_W = 0.5;
