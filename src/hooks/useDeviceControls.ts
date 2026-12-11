import { useEffect, useRef, useState, useCallback } from 'react';

export type DeviceMode = 'AUTO' | 'DESKTOP' | 'MOBILE';

export interface UnifiedInputState {
moveX: number;
moveZ: number;
lookDeltaX: number;
lookDeltaY: number;
sprint: boolean;
crouch: boolean;
fire: boolean;
ads: boolean;
reloadPressed: boolean;
sonarPressed: boolean;
flashlightPressed: boolean;
interactPressed: boolean;
fireModePressed: boolean;
}

export interface DeviceTelemetry {
isTouchDevice: boolean;
effectiveMode: 'DESKTOP' | 'MOBILE';
isPortrait: boolean;
fov: number;
dpr: [number, number];
isPointerLocked: boolean;
}

export function useDeviceControls(
preferredMode: DeviceMode = 'AUTO',
isGameplayActive: boolean = false
) {
const [telemetry, setTelemetry] = useState<DeviceTelemetry>(() => {
const isTouch =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);
const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
const height = typeof window !== 'undefined' ? window.innerHeight : 720;
const effectiveMode =
  preferredMode === 'AUTO' ? (isTouch || width < 900 ? 'MOBILE' : 'DESKTOP') : preferredMode;

return {
  isTouchDevice: isTouch,
  effectiveMode,
  isPortrait: height > width,
  fov: effectiveMode === 'MOBILE' ? 85 : 75,
  dpr: effectiveMode === 'MOBILE' ? [1, 1.5] : [1, 2],
  isPointerLocked: false,
};
});

const inputRef = useRef<UnifiedInputState>({
moveX: 0,
moveZ: 0,
lookDeltaX: 0,
lookDeltaY: 0,
sprint: false,
crouch: false,
fire: false,
ads: false,
reloadPressed: false,
sonarPressed: false,
flashlightPressed: false,
interactPressed: false,
fireModePressed: false,
});

const keysPressed = useRef<Set<string>>(new Set());

useEffect(() => {
const evaluateDevice = () => {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const effectiveMode =
    preferredMode === 'AUTO'
      ? isTouch || width < 900
        ? 'MOBILE'
        : 'DESKTOP'
      : preferredMode;

  setTelemetry((prev) => ({
    ...prev,
    isTouchDevice: isTouch,
    effectiveMode,
    isPortrait: height > width,
    fov: effectiveMode === 'MOBILE' ? 85 : 75,
    dpr: effectiveMode === 'MOBILE' ? [1, 1.5] : [1, 2],
  }));
};

evaluateDevice();
window.addEventListener('resize', evaluateDevice);
window.addEventListener('orientationchange', evaluateDevice);
return () => {
  window.removeEventListener('resize', evaluateDevice);
  window.removeEventListener('orientationchange', evaluateDevice);
};
}, [preferredMode]);

useEffect(() => {
if (telemetry.effectiveMode !== 'DESKTOP') return;

const updateMovementAxes = () => {
  const keys = keysPressed.current;
  const forward = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
  const backward = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
  const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;

  inputRef.current.moveZ = forward - backward;
  inputRef.current.moveX = right - left;
  inputRef.current.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
};

const onKeyDown = (e: KeyboardEvent) => {
  if (!isGameplayActive) return;
  keysPressed.current.add(e.code);
  updateMovementAxes();

  if (e.code === 'KeyC') inputRef.current.crouch = !inputRef.current.crouch;
  if (e.code === 'KeyR') inputRef.current.reloadPressed = true;
  if (e.code === 'KeyQ') inputRef.current.sonarPressed = true;
  if (e.code === 'KeyF') inputRef.current.flashlightPressed = true;
  if (e.code === 'KeyE') inputRef.current.interactPressed = true;
  if (e.code === 'KeyB') inputRef.current.fireModePressed = true;
};

const onKeyUp = (e: KeyboardEvent) => {
  keysPressed.current.delete(e.code);
  updateMovementAxes();
};

const onMouseMove = (e: MouseEvent) => {
  if (document.pointerLockElement && isGameplayActive) {
    inputRef.current.lookDeltaX += e.movementX * 0.0022;
    inputRef.current.lookDeltaY += e.movementY * 0.0022;
  }
};

const onMouseDown = (e: MouseEvent) => {
  if (!isGameplayActive || !document.pointerLockElement) return;
  if (e.button === 0) inputRef.current.fire = true;
  if (e.button === 2) inputRef.current.ads = true;
};

const onMouseUp = (e: MouseEvent) => {
  if (e.button === 0) inputRef.current.fire = false;
  if (e.button === 2) inputRef.current.ads = false;
};

const onPointerLockChange = () => {
  const locked = Boolean(document.pointerLockElement);
  setTelemetry((prev) => ({ ...prev, isPointerLocked: locked }));
  if (!locked) {
    keysPressed.current.clear();
    inputRef.current.fire = false;
    inputRef.current.ads = false;
    inputRef.current.moveX = 0;
    inputRef.current.moveZ = 0;
  }
};

const onContextMenu = (e: MouseEvent) => {
  if (isGameplayActive) e.preventDefault();
};

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
window.addEventListener('mousemove', onMouseMove);
window.addEventListener('mousedown', onMouseDown);
window.addEventListener('mouseup', onMouseUp);
window.addEventListener('contextmenu', onContextMenu);
document.addEventListener('pointerlockchange', onPointerLockChange);

return () => {
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mousedown', onMouseDown);
  window.removeEventListener('mouseup', onMouseUp);
  window.removeEventListener('contextmenu', onContextMenu);
  document.removeEventListener('pointerlockchange', onPointerLockChange);
};
}, [telemetry.effectiveMode, isGameplayActive]);

const setVirtualMoveStick = useCallback((x: number, z: number, autoSprint: boolean) => {
inputRef.current.moveX = Math.max(-1, Math.min(1, x));
inputRef.current.moveZ = Math.max(-1, Math.min(1, z));
inputRef.current.sprint = autoSprint;
}, []);

const addVirtualLookDelta = useCallback((dx: number, dy: number) => {
inputRef.current.lookDeltaX += dx * 0.0045;
inputRef.current.lookDeltaY += dy * 0.0045;
}, []);

const triggerVirtualAction = useCallback(
(
  action:
    | 'fire'
    | 'ads'
    | 'crouch'
    | 'reload'
    | 'sonar'
    | 'flashlight'
    | 'interact'
    | 'fireMode',
  activeState?: boolean
) => {
  switch (action) {
    case 'fire':
      inputRef.current.fire = Boolean(activeState);
      break;
    case 'ads':
      inputRef.current.ads =
        activeState !== undefined ? activeState : !inputRef.current.ads;
      break;
    case 'crouch':
      inputRef.current.crouch = !inputRef.current.crouch;
      break;
    case 'reload':
      inputRef.current.reloadPressed = true;
      break;
    case 'sonar':
      inputRef.current.sonarPressed = true;
      break;
    case 'flashlight':
      inputRef.current.flashlightPressed = true;
      break;
    case 'interact':
      inputRef.current.interactPressed = true;
      break;
    case 'fireMode':
      inputRef.current.fireModePressed = true;
      break;
  }
},
[]
);

const consumeFrameImpulses = useCallback(() => {
inputRef.current.lookDeltaX = 0;
inputRef.current.lookDeltaY = 0;
inputRef.current.reloadPressed = false;
inputRef.current.sonarPressed = false;
inputRef.current.flashlightPressed = false;
inputRef.current.interactPressed = false;
inputRef.current.fireModePressed = false;
}, []);

const requestDesktopPointerLock = useCallback(() => {
if (telemetry.effectiveMode === 'DESKTOP' && document.body.requestPointerLock) {
  document.body.requestPointerLock();
}
}, [telemetry.effectiveMode]);

return {
inputRef,
telemetry,
setVirtualMoveStick,
addVirtualLookDelta,
triggerVirtualAction,
consumeFrameImpulses,
requestDesktopPointerLock,
};
}
