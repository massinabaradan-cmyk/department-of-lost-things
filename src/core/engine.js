// Renderer, WebXR session and the frame loop.
import * as THREE from 'three';
import { CFG } from './config.js';
import { G } from './g.js';
import { U } from '../render/psx.js';
export class Engine {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); this.canvas = canvas;
    r.xr.enabled = true; r.xr.setFramebufferScaleFactor(CFG.render.xrScale); r.xr.setReferenceSpaceType('local-floor'); r.info.autoReset = true; r.sortObjects = true;
    G.scene = this.scene = new THREE.Scene(); G.camera = this.camera = new THREE.PerspectiveCamera(CFG.render.fov, 1, .04, 90); this.lines = CFG.render.lines; this.wobble = 1; this.frameMs = 16; this.last = 0; this.manual = false;
    addEventListener('resize', () => this.resize()); this.resize(); r.xr.addEventListener('sessionstart', () => { G.xr = true; this.applySnap(); G.events.emit('xr', true); }); r.xr.addEventListener('sessionend', () => { G.xr = false; this.resize(); G.events.emit('xr', false); });
  }
  resize() { if (this.renderer.xr.isPresenting) return; const w = innerWidth || 640, h = innerHeight || 400, k = Math.min(devicePixelRatio || 1, this.lines / h); this.renderer.setPixelRatio(1); this.renderer.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false); this.camera.aspect = w / h; this.camera.fov = CFG.render.fov; this.camera.updateProjectionMatrix(); this.applySnap(); }
  /** Vertex grid: about one low-res pixel on a monitor, much finer in a headset where every wobble happens twice. */
  applySnap() { if (!this.wobble) { U.uSnap.value.set(0, 0); return; } if (G.xr) U.uSnap.value.set(620, 620).divideScalar(Math.max(.15, this.wobble * .8)); else { const h = this.lines / 2 / Math.max(.05, this.wobble); U.uSnap.value.set(h * (this.camera.aspect || 1.6), h); } }
  async xrSupported() { try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { return false; } }
  async enterXR() { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor', 'layers'] }); await this.renderer.xr.setSession(s); try { this.renderer.xr.setFoveation(CFG.render.xrFov); } catch { /* optional */ } try { const rates = s.supportedFrameRates; if (rates?.length && s.updateTargetFrameRate) await s.updateTargetFrameRate([...rates].filter((x) => x <= 90).pop() ?? rates[0]); } catch { /* optional */ } return s; }
  async exitXR() { await this.renderer.xr.getSession()?.end(); }
  start(tick) {
    this.tick = tick; this.renderer.setAnimationLoop((t, frame) => { if (this.manual && !frame) return; const dt = Math.min(.05, Math.max(.001, (t - this.last) / 1000 || .016)); this.last = t; this.frame(dt, frame); });
  }
  frame(dt, frame = null, draw = true) {
    const t0 = performance.now(); if (G.xr && frame) G.input.readXR(frame, this.renderer.xr.getReferenceSpace()); G.dt = dt; G.time += dt; U.uTime.value = G.time; this.tick(dt); if (draw) { this.renderer.render(this.scene, this.camera); } this.frameMs += (performance.now() - t0 - this.frameMs) * .05; G.input.endFrame();
  }
  /** colour used where nothing is drawn; takes the same gamma-space numbers as the shaders */
  clearTo(v, k = 1) { this.renderer.setClearColor(new THREE.Color().setRGB(v.x * k, v.y * k, v.z * k, THREE.SRGBColorSpace), 1); }
}
