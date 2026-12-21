// Adaptive rendering profile for the procedural 3D city.
// Keep the game visually consistent while reducing GPU cost on entry-level devices.
const finitePositive = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
};

export function getWorldRenderProfile({ devicePixelRatio = 1, hardwareConcurrency = 8, deviceMemory = 8 } = {}) {
  const cores = finitePositive(hardwareConcurrency, 8);
  const memory = finitePositive(deviceMemory, 8);
  const lowPower = cores <= 4 || memory <= 4;
  const pixelRatio = Math.min(finitePositive(devicePixelRatio, 1), lowPower ? 1.25 : 1.75);

  return {
    tier: lowPower ? 'balanced' : 'high',
    pixelRatio,
    shadowMapSize: lowPower ? 1024 : 2048,
    antialias: !lowPower,
  };
}
