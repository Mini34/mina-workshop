const clamp01 = n => Math.max(0, Math.min(1, n));

export function planCameraTravel(start, end, { room = false } = {}) {
  const distance = start.position.distanceTo(end.position);
  const turn = start.quaternion.angleTo(end.quaternion);
  const crossing = room ? clamp01((Math.abs(end.position.x - start.position.x) - .55) / 3) : 0;
  const midpointDepth = (start.position.z + end.position.z) / 2;
  const aisle = Math.max(0, 1.65 - midpointDepth) * crossing;
  const lift = room ? Math.max(0, Math.min(.28, (distance - .7) * .10)) : 0;
  const startFocus = start.position.distanceTo(start.aim);
  const endFocus = end.position.distanceTo(end.aim);
  const ray = start.position.clone();

  return {
    duration: room ? Math.round(880 + Math.min(1100, distance * 128 + turn * 210)) : 410,
    apply(camera, aim, progress) {
      if (progress >= 1) {
        camera.position.copy(end.position);
        camera.quaternion.copy(end.quaternion);
        camera.fov = end.fov;
        aim.copy(end.aim);
        return;
      }

      const t = clamp01(progress);
      // Ease to rest at the original pose and again at the exact authored shot.
      const travel = t * t * t * (t * (t * 6 - 15) + 10);
      const curve = Math.sin(Math.PI * travel) ** 2;
      camera.position.lerpVectors(start.position, end.position, travel);
      camera.position.z += aisle * curve;
      camera.position.y += lift * curve;
      camera.quaternion.slerpQuaternions(start.quaternion, end.quaternion, travel);
      camera.fov = start.fov + (end.fov - start.fov) * travel;

      // Track focus on the shot's optical axis, including during an interruption.
      const focus = startFocus + (endFocus - startFocus) * travel;
      ray.set(0, 0, -1).applyQuaternion(camera.quaternion);
      aim.copy(camera.position).addScaledVector(ray, focus);
    },
  };
}
