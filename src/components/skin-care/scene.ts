/**
 * Skin care wheel: the products sit on a large invisible wheel below the centre of the stage. The product at the
 * centre stands upright at full size; its neighbours are smaller, lower and tilted outwards (one wheel step = 20°), and
 * the next ones are cut off by the edges of the stage. Turning the wheel moves every product one slot and turns each
 * one a little on its own axis, as in the reference video.
 *
 * The React component animates the public numbers (`pos`, `intro[i]`, `detail`) with GSAP; this class reads them on
 * every frame, places the products and renders. Loaded on the client only (dynamic import).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { WHEEL_STEP_DEG } from "./models";

const STEP = THREE.MathUtils.degToRad(WHEEL_STEP_DEG);

type Item = {
  pivot: THREE.Group; // placed on the wheel (position, tilt, scale)
  spin: THREE.Group; // turns around the product's own vertical axis
  materials: THREE.Material[];
  transparent: boolean;
};

const ease = (t: number) => t * t * (3 - 2 * t);

export class SkinCareWheel {
  /** Wheel position in products: 0 = first product at the centre. Animated by the component. */
  pos = 0;
  /** Entrance progress per product, 0 (hidden, turned away, low) to 1 (in place). */
  intro: number[] = [];
  /** Detail view progress, 0 (wheel) to 1 (only `focus`, lowered and larger). */
  detail = 0;
  /** Product shown in the detail view. */
  focus = 0;
  /** Called every frame with the current wheel position (the component turns the ring text with it). */
  onFrame?: (pos: number) => void;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  private items: Item[] = [];
  private env: THREE.Texture;
  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private frameId = 0;
  private running = false;
  private view = { w: 1, h: 1, size: 1, gap: 1, radius: 1, centerY: 0, narrow: false, aspect: 1 };

  constructor(
    private canvas: HTMLCanvasElement,
    private still: boolean, // reduced motion: no idle sway
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.env;
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(2, 4, 6);
    this.scene.add(key, new THREE.AmbientLight(0xffffff, 0.35));
    this.camera.position.set(0, 0, 10);
  }

  get count() {
    return this.items.length;
  }

  /**
   * Loads every model, centres it and scales it to the same visual size (tall tubes and wide jars alike). The files are
   * meshopt-compressed with WebP textures (scripts/pack-models.mjs).
   */
  async load(urls: string[]) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltfs = await Promise.all(urls.map((u) => loader.loadAsync(u)));
    this.items = gltfs.map((g, index) => {
      const root = g.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      root.position.sub(box.getCenter(new THREE.Vector3()));
      const fit = new THREE.Group();
      fit.add(root);
      fit.scale.setScalar(1 / Math.max(size.y, Math.max(size.x, size.z) * 1.3));
      const spin = new THREE.Group();
      spin.add(fit);
      const pivot = new THREE.Group();
      pivot.add(spin);
      pivot.userData.index = index;
      const materials: THREE.Material[] = [];
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (materials.includes(m)) continue;
          // Remember the authored values: fading multiplies the opacity and only temporarily turns transparency on.
          m.userData.baseOpacity = m.opacity;
          m.userData.wasTransparent = m.transparent;
          m.userData.baseDepthWrite = m.depthWrite;
          materials.push(m);
        }
      });
      this.scene.add(pivot);
      return { pivot, spin, materials, transparent: false };
    });
    this.intro = this.items.map(() => 0);
    this.layout();
  }

  /**
   * Does the slow first-frame work up front: compiles every shader (including the glass pass), uploads every texture to
   * the GPU and draws one frame. Called while the loading screen is still up, so the wheel never stalls when it appears.
   */
  async prepare() {
    const hidden = this.items.filter((it) => !it.pivot.visible);
    hidden.forEach((it) => (it.pivot.visible = true)); // compile() only looks at visible objects
    await this.renderer.compileAsync(this.scene, this.camera);
    hidden.forEach((it) => (it.pivot.visible = false));
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
        for (const v of Object.values(m)) if (v instanceof THREE.Texture) this.renderer.initTexture(v);
    });
    // Draw every product once fully shown and once half faded (the entrance uses both states), so the geometry is on
    // the GPU and both shader variants exist, then put the entrance state back.
    const saved = [...this.intro];
    for (const p of [1, 0.5]) {
      this.intro = saved.map(() => p);
      this.render();
    }
    this.intro = saved;
    this.render();
  }

  /** Matches the drawing buffer and the wheel geometry to the stage size (CSS pixels). */
  resize(width: number, height: number) {
    if (!width || !height) return;
    // At most 2x, and 1.5x on phones (their GPUs fill many more pixels per CSS pixel).
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.layout();
    if (!this.running) this.render();
  }

  private layout() {
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.position.z;
    const w = h * this.camera.aspect;
    // Centre product about 46% of the stage height on wide screens; on phones it is limited by the width and the wheel
    // sits higher, so the product does not float in empty space under the nav.
    const narrow = w / h < 0.9;
    const size = Math.min(0.46 * h, (narrow ? 0.68 : 0.62) * w);
    // Neighbours a quarter of the width away on desktop; on phones they sit half off the edges of the screen.
    const gap = narrow ? 0.5 * w : Math.max(0.27 * w, size * 0.95);
    this.view = { w, h, size, gap, radius: gap / Math.sin(STEP), centerY: (narrow ? 0.12 : 0.03) * h, narrow, aspect: w / h };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.clock.getDelta();
    const loop = () => {
      if (!this.running) return;
      this.render();
      this.frameId = requestAnimationFrame(loop);
    };
    this.frameId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  /** Index of the product under a pointer position (CSS pixels relative to the canvas), or -1. */
  hit(x: number, y: number): number {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const visible = this.items.filter((it, i) => this.opacity(i) > 0.5).map((it) => it.pivot);
    const found = this.raycaster.intersectObjects(visible, true)[0];
    let o: THREE.Object3D | null = found?.object ?? null;
    while (o && o.userData.index === undefined) o = o.parent;
    return o ? (o.userData.index as number) : -1;
  }

  /** Offset of product `i` from the centre slot, wrapped into [-n/2, n/2) so the wheel always looks full. */
  private offset(i: number) {
    const n = this.items.length;
    return ((((i - this.pos) % n) + n + n / 2) % n) - n / 2;
  }

  private opacity(i: number) {
    const d = ease(Math.min(1, Math.max(0, this.detail)));
    const intro = Math.min(1, this.intro[i] ?? 0);
    return i === this.focus ? intro : intro * (1 - d);
  }

  private render() {
    const t = this.clock.getElapsedTime();
    const { h, size, radius, centerY, narrow, aspect } = this.view;
    const d = ease(Math.min(1, Math.max(0, this.detail)));
    this.items.forEach((it, i) => {
      const o = this.offset(i);
      const a = Math.abs(o);
      const theta = o * STEP;
      const p = Math.min(1, this.intro[i] ?? 0);
      let x = radius * Math.sin(theta);
      let y = centerY - radius * (1 - Math.cos(theta)) - (1 - p) * 0.22 * h;
      let scale = size * (1 - 0.28 * Math.min(a, 1) - 0.06 * Math.max(0, a - 1)) * (0.88 + 0.12 * p);
      let tilt = -theta;
      // Turned away while entering, then a slight turn while travelling along the wheel, plus a slow idle sway.
      let yaw = (1 - p) * Math.PI + o * 0.55 + (this.still ? 0 : Math.sin(t * 0.6 + i * 1.7) * 0.07);
      if (i === this.focus) {
        // Detail view (reference frames 474-496): the product straightens, turns once and moves down while growing,
        // then settles large at the bottom centre, cut off by the bottom edge, in front of its title. The wider the
        // stage, the larger it gets (it must stay clear of the buy panel). On phones it stays above the buy panel.
        const grow = narrow ? -0.12 : 0.15 + 0.4 * Math.min(1, Math.max(0, (aspect - 1.2) / 0.6));
        x *= 1 - d;
        y += ((narrow ? 0.07 : -0.36) * h - y) * d;
        scale *= 1 + grow * d;
        tilt *= 1 - d;
        yaw += this.still ? 0 : Math.sin(d * Math.PI) * 0.9 + d * Math.sin(t * 0.45) * 0.18;
      } else {
        y -= d * 0.35 * h;
      }
      it.pivot.position.set(x, y, -a * 0.12 * size);
      it.pivot.rotation.set(0, 0, tilt);
      it.pivot.scale.setScalar(scale);
      it.spin.rotation.y = yaw;
      const op = this.opacity(i);
      it.pivot.visible = op > 0.01;
      const transparent = op < 0.999;
      if (transparent !== it.transparent) {
        it.transparent = transparent;
        for (const m of it.materials) {
          m.transparent = transparent || m.userData.wasTransparent === true;
          m.needsUpdate = true;
        }
      }
      for (const m of it.materials) {
        m.opacity = (m.userData.baseOpacity as number) * op;
        m.depthWrite = (m.userData.baseDepthWrite as boolean) && op > 0.6;
      }
    });
    this.onFrame?.(this.pos);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
        m.dispose();
      }
    });
    this.env.dispose();
    this.renderer.dispose();
  }
}
