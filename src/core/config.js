// Every number that decides how the game feels lives here.
export const CFG = {
  gravity: 9.81,
  player: {
    headR: 0.13, bodyR: 0.2, bodyDrop: 0.42, eye: 0.62,   // bodyDrop + bodyR = eye height above the floor
    handR: 0.065, armLen: 1.05,
    // arm locomotion
    velWindow: 0.09,        // seconds of motion averaged into a launch
    launchMin: 0.35,        // slower than this and a release just lets go
    launchGain: 1.14,       // small reward for a clean push
    maxLaunch: 7.2, maxFall: 16, maxStep: 0.55,
    slip: 0.03,             // 0 = hands grip surfaces perfectly, 1 = ice
    unstick: 0.62,
    groundDrag: 5.5, airDrag: 0.04,
    snapTurn: Math.PI / 6,
    // desktop
    walk: 3.3, run: 5.2, accel: 26, airAccel: 7, jump: 4.6, climb: 1.9, sens: 0.0022, reach: 2.3,
  },
  hold: { force: 430, torque: 60, breakDist: 0.95, throwGain: 1.12, maxThrow: 13 },
  render: { dark: 0.62, fogDark: 0.4, lines: 540, pixelLines: 270, xrScale: 0.75, xrFov: 0.6, wobble: 1, affine: 0.7, fov: 78, maxLights: 8, maxSpots: 4 },
  net: { poseHz: 18, itemHz: 15, creatureHz: 10, maxPlayers: 8 },
};
