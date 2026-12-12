/**
 * The 3D girl on the Skin Care loading screen: a clay-style girl who opens six medicube products one after another and
 * rubs a little of each into her cheek (one 22 s seamless loop, `Animation`). Camera, lights and tone mapping are the
 * ones the model was made for (README of the model package: 85 mm lens, 20° to her left and 5° above), so the live view
 * matches the rendered still that shows until it is ready (public/images/skin-care-girl-3d.webp).
 *
 * Three changes from the package's example page keep it light enough to share the GPU with the product wheel, which
 * loads at the same time (measured on an Intel Iris Xe laptop GPU, first visit, shader caches empty):
 *  - no shadow pass: her contact shadow is the loading screen's own soft floor glow;
 *  - the clear parts (tube cap arches, the pipette, two creams) are plainly see-through instead of using
 *    KHR_materials_transmission, which makes three.js draw the whole scene a second time on every frame with ten more
 *    shader programs, compiled on the first frame (1.6 s);
 *  - the five products she is not holding (animated to scale 0) are skipped instead of drawn.
 * Together: 18 shader programs instead of 44, first frame 0.2 s instead of 4 s, 112,000 triangles per frame instead of
 * 591,000. Side by side with the package's version the picture is practically the same.
 *
 * The model (public/models/skin-care/girl-loading.glb) is Draco-compressed; the decoder is self-hosted in public/draco/
 * (the copy that ships with three.js). Loaded on the client only (dynamic import).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/** Vertical field of view of the 85 mm lens on a 24 mm-high sensor. */
const FOV = 16.07;
/** Narrowest stage (width / height) that shows the whole figure at FOV; narrower stages widen the view instead. */
export const MIN_ASPECT = 0.75;

export class GirlScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, MIN_ASPECT, 0.05, 20);
  private env: THREE.Texture;
  private mixer: THREE.AnimationMixer | null = null;
  private clock = new THREE.Clock();
  private running = false;
  /** The six `Product_*` nodes; the one in her hand has scale 0.75, the others 0. */
  private products: THREE.Object3D[] = [];

  /** Null when the browser cannot give a WebGL context. */
  static create(canvas: HTMLCanvasElement): GirlScene | null {
    try {
      return new GirlScene(canvas);
    } catch {
      return null;
    }
  }

  private constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.55;

    const distance = 1.771;
    const azimuth = THREE.MathUtils.degToRad(20);
    const elevation = THREE.MathUtils.degToRad(5);
    this.camera.position.set(
      distance * Math.sin(azimuth) * Math.cos(elevation),
      0.215 + distance * Math.sin(elevation),
      distance * Math.cos(azimuth) * Math.cos(elevation),
    );
    this.camera.lookAt(0, 0.215, 0);

    // Soft key light from the front left, a cool fill from the right, a rim light from behind.
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-0.55, 0.75, 0.6);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7);
    fill.position.set(0.7, 0.3, 0.5);
    const rim = new THREE.DirectionalLight(0xffffff, 1.1);
    rim.position.set(0.3, 0.6, -0.8);
    this.scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0xd8dce6, 0.6));
  }

  /** Builds the girl from the downloaded model and compiles every shader, so the first frames do not stutter. */
  async load(model: ArrayBuffer) {
    const draco = new DRACOLoader().setDecoderPath("/draco/").setDecoderConfig({ type: "wasm" });
    try {
      const gltf = await new GLTFLoader().setDRACOLoader(draco).parseAsync(model, "/models/skin-care/");
      gltf.scene.traverse((o) => {
        if (/^Product_(?!Hold)/.test(o.name)) this.products.push(o);
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          const glass = m as THREE.MeshPhysicalMaterial;
          if (!(glass.transmission > 0)) continue;
          glass.opacity = 1 - 0.7 * glass.transmission;
          glass.transmission = 0;
          glass.transparent = true;
          glass.depthWrite = false;
        }
      });
      this.scene.add(gltf.scene);
      this.mixer = new THREE.AnimationMixer(gltf.scene);
      this.mixer.clipAction(gltf.animations[0]).setLoop(THREE.LoopRepeat, Infinity).play();
      this.mixer.setTime(0); // frame 0 is the still shown until now
      // Every product is still visible here, so all of their shaders are compiled now, not at the first swap.
      await this.renderer.compileAsync(this.scene, this.camera);
      this.hideUnheld();
      this.renderer.render(this.scene, this.camera);
    } finally {
      draco.dispose();
    }
  }

  private hideUnheld() {
    for (const p of this.products) p.visible = p.scale.x > 1e-4;
  }

  /** Matches the drawing buffer to the stage (CSS pixels); narrow stages widen the view so she is never cut off. */
  resize(width: number, height: number) {
    if (!width || !height) return;
    // At most 2x, and 1.5x on phones (their GPUs fill many more pixels per CSS pixel).
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2));
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < MIN_ASPECT ? (FOV * MIN_ASPECT) / aspect : FOV;
    this.camera.updateProjectionMatrix();
    if (!this.running) this.renderer.render(this.scene, this.camera);
  }

  start() {
    if (this.running || !this.mixer) return;
    this.running = true;
    this.clock.getDelta(); // no jump after a pause
    this.renderer.setAnimationLoop(() => {
      this.mixer?.update(Math.min(this.clock.getDelta(), 0.1));
      this.hideUnheld();
      this.renderer.render(this.scene, this.camera);
    });
  }

  stop() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  /** Frees the GPU for the product wheel once the loading screen has gone. */
  dispose() {
    this.stop();
    this.mixer?.stopAllAction();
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
    this.renderer.forceContextLoss();
  }
}
