// Keyboard and mouse input, read every frame. The game asks for the actions
// pressed since the last frame (takeActions) and the held direction (jump/slide
// are edge-triggered through the action flags, so a held key never double-fires).

export const ACTION_JUMP = 1;
export const ACTION_SLIDE = 2;
export const ACTION_DASH = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_MUTE = 32;

const KEY_ACTIONS = {
  Space: ACTION_JUMP | ACTION_CONFIRM,
  ArrowUp: ACTION_JUMP,
  KeyW: ACTION_JUMP,
  ArrowDown: ACTION_SLIDE,
  KeyS: ACTION_SLIDE,
  ShiftLeft: ACTION_DASH,
  ShiftRight: ACTION_DASH,
  KeyX: ACTION_DASH,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  let queued = 0;
  const held = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseClicked = false;

  function queue(action) {
    queued |= action;
  }

  window.addEventListener('keydown', (event) => {
    const action = KEY_ACTIONS[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (!event.repeat) queue(action);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }

  canvas.addEventListener('pointermove', updateMouse);
  canvas.addEventListener('pointerdown', (event) => {
    updateMouse(event);
    mouseClicked = true;
    // A click during play is a jump; on menus it is a confirm.
    queue(ACTION_JUMP | ACTION_CONFIRM);
  });
  // Never let the page scroll or select text while playing.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    takeClick() {
      const clicked = mouseClicked;
      mouseClicked = false;
      return clicked;
    },
    get mouse() {
      return { x: mouseX, y: mouseY };
    },
    get slideHeld() {
      return held.has('ArrowDown') || held.has('KeyS');
    },
  };
}
