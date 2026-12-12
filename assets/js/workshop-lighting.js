import { torontoSky } from './sky-time.js';

export const lightingKey = 'mina-workshop.lighting';

// One preference for the room, the skyline and every bench. Automatic mode
// follows Toronto daylight until the visitor makes an explicit choice.
export function workshopLighting(host = window) {
  let mode, memoryOnly = false;
  function sync() {
    if (memoryOnly) return;
    try {
      const saved = host.localStorage.getItem(lightingKey);
      mode = saved === 'night' || saved === 'day' ? saved : undefined;
    } catch {
      memoryOnly = true;
    }
  }
  function select(night) {
    mode = night ? 'night' : 'day';
    try {
      host.localStorage.setItem(lightingKey, mode);
    } catch {
      // Keep the selection for this document if storage is blocked or full.
      memoryOnly = true;
    }
  }
  function current(date) {
    const local = torontoSky(date);
    return { mode, clock: local.clock, darkness: mode ? Number(mode === 'night') : local.darkness };
  }
  sync();
  return { select, sync, current };
}
