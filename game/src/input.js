// Keyboard and pointer input. Held keys give throttle and steering; one-shot
// presses (start, pause, car/track select) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted
// twice. Pointer position is tracked for the title-screen buttons.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_NEXT_CAR = 8;
export const ACTION_PREV_CAR = 16;
export const ACTION_NEXT_TRACK = 32;
export const ACTION_PREV_TRACK = 64;
export const ACTION_MUTE = 128;
export const ACTION_TITLE = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const HANDBRAKE = new Set(['Space']);
const CONFIRM = new Set(['Enter', 'NumpadEnter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const TITLE_KEY = new Set(['KeyT']);
const NEXT_CAR = new Set(['KeyE']);
const PREV_CAR = new Set(['KeyQ']);
const NEXT_TRACK = new Set(['KeyC']);
const PREV_TRACK = new Set(['KeyZ']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let handbrake = false;
  let actions = 0;
  const pointer = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (HANDBRAKE.has(event.code)) handbrake = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (TITLE_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_TITLE;
    } else if (NEXT_CAR.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NEXT_CAR;
    } else if (PREV_CAR.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PREV_CAR;
    } else if (NEXT_TRACK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NEXT_TRACK;
    } else if (PREV_TRACK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PREV_TRACK;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (HANDBRAKE.has(event.code)) handbrake = false;
  });
  // A key released while the tab is hidden never sends keyup.
  window.addEventListener('blur', () => {
    up = down = left = right = handbrake = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.clicked = true;
    pointer.clickX = pointer.x;
    pointer.clickY = pointer.y;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** { throttle: -1..1, steer: -1..1, handbrake: bool } for this frame. */
    drive() {
      return {
        throttle: (up ? 1 : 0) + (down ? -1 : 0),
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        handbrake,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Pointer state in CSS pixels, for the title buttons. */
    pointer() {
      return pointer;
    },
    /** Consume the click: true once per pointerdown. */
    takeClick() {
      const clicked = pointer.clicked;
      pointer.clicked = false;
      return clicked ? { x: pointer.clickX, y: pointer.clickY } : null;
    },
  };
}
