// Keyboard and mouse: held keys for driving, edge-triggered presses
// for menus, and click spots the title screen registers.

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    click: null, // {x, y} in canvas pixels, consumed by the game loop
    clickQueue: [],
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickQueue.push({
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    });
  });
}

export function held(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

// Read the driving keys into one input object for physics.
export function driveInput(input) {
  return {
    throttle: held(input, 'KeyW', 'ArrowUp') ? 1 : 0,
    brake: held(input, 'KeyS', 'ArrowDown') ? 1 : 0,
    steer:
      (held(input, 'KeyA', 'ArrowLeft') ? -1 : 0) +
      (held(input, 'KeyD', 'ArrowRight') ? 1 : 0),
    handbrake: held(input, 'Space'),
  };
}

// One-shot presses, cleared at the end of each frame.
export function wasPressed(input, ...codes) {
  return codes.some((c) => input.pressed.has(c));
}

export function endFrame(input) {
  input.pressed.clear();
  input.click = input.clickQueue.shift() ?? null;
}
