import * as THREE from 'three';

type Options = {
  onPick: (x: number, y: number) => void;
  onChange: () => void;
  onHover: (x: number, y: number) => void;
};
/** Fixed-elevation, horizontal-only orbit. No inertia, pitch or roll. */
export class StableCamera {
  private yaw = Math.atan2(93, 108);
  private desiredYaw = this.yaw;
  private center = new THREE.Vector3(0, 0, -16);
  private desiredCenter = this.center.clone();
  private scale = 1;
  private desiredScale = 1;
  private readonly elevation = 0.6;
  private pointer = new Map<number, { x: number; y: number }>();
  private lastX = 0;
  private pinch = 0;
  private startX = 0;
  private startY = 0;
  private didDrag = false;
  private downId: number | null = null;
  private events: Array<[string, EventListener]> = [];
  private reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private change = true;
  constructor(
    private camera: THREE.OrthographicCamera,
    private element: HTMLCanvasElement,
    private options: Options,
    private home: [number, number] = [0, -16],
    private readonly radius = 295,
  ) {
    this.center.set(home[0], 0, home[1]);
    this.desiredCenter.copy(this.center);
    this.apply();
    this.on('pointerdown', (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.element.setPointerCapture(e.pointerId);
      this.pointer.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointer.size === 1) {
        this.downId = e.pointerId;
        this.startX = this.lastX = e.clientX;
        this.startY = e.clientY;
        this.didDrag = false;
        this.pinch = 0;
        this.element.style.cursor = 'grabbing';
      } else {
        this.didDrag = true;
        this.pinch = this.distance();
      }
    });
    this.on('pointermove', (e: PointerEvent) => {
      if (!this.pointer.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && e.buttons === 0)
          this.options.onHover(e.clientX, e.clientY);
        return;
      }
      this.pointer.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointer.size > 1) {
        const d = this.distance();
        if (this.pinch > 0 && d > 0) this.zoom(d / this.pinch);
        this.pinch = d;
        this.didDrag = true;
        return;
      }
      if (Math.hypot(e.clientX - this.startX, e.clientY - this.startY) > 5) this.didDrag = true;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      // Drag only affects azimuth. Vertical displacement is ignored.
      if (this.didDrag && Math.abs(e.clientX - this.startX) > 3 && dx !== 0) {
        this.desiredYaw -= Math.max(-60, Math.min(60, dx)) * 0.0037;
        this.mark();
      }
    });
    const finish = (e: PointerEvent, cancel = false) => {
      if (!this.pointer.has(e.pointerId)) return;
      const pick =
        !cancel && !this.didDrag && this.pointer.size === 1 && this.downId === e.pointerId;
      this.pointer.delete(e.pointerId);
      if (this.pointer.size === 1) {
        const p = [...this.pointer.values()][0];
        this.lastX = p.x;
        this.didDrag = true;
        this.pinch = 0;
      } else if (!this.pointer.size) {
        this.downId = null;
        this.element.style.cursor = 'grab';
      }
      if (pick) this.options.onPick(e.clientX, e.clientY);
    };
    this.on('pointerup', (e: PointerEvent) => finish(e));
    this.on('pointercancel', (e: PointerEvent) => finish(e, true));
    this.on('lostpointercapture', (e: PointerEvent) => finish(e, true));
    this.on('wheel', (e: WheelEvent) => {
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 14 : e.deltaY;
      this.zoom(Math.exp(-Math.max(-140, Math.min(140, d)) * 0.0015));
    });
  }
  private on<T extends Event>(event: string, cb: (e: T) => void) {
    const fn = cb as EventListener;
    this.element.addEventListener(event, fn, { passive: false });
    this.events.push([event, fn]);
  }
  private distance() {
    const [a, b] = [...this.pointer.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  private apply() {
    const r = Math.cos(this.elevation) * this.radius;
    this.camera.position.set(
      this.center.x + Math.sin(this.yaw) * r,
      this.center.y + Math.sin(this.elevation) * this.radius,
      this.center.z + Math.cos(this.yaw) * r,
    );
    this.camera.lookAt(this.center);
    this.camera.zoom = this.scale;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
  private mark() {
    this.change = true;
    this.options.onChange();
  }
  zoom(factor: number) {
    const mobile = this.element.clientWidth < 760 || matchMedia('(pointer: coarse)').matches;
    this.desiredScale = THREE.MathUtils.clamp(this.desiredScale * factor, 0.82, mobile ? 8 : 5.2);
    this.mark();
  }
  rotate(radians: number) {
    this.desiredYaw += radians;
    this.mark();
  }
  reset() {
    const base = Math.atan2(93, 108);
    this.desiredYaw = base + Math.round((this.yaw - base) / (2 * Math.PI)) * 2 * Math.PI;
    this.desiredCenter.set(this.home[0], 0, this.home[1]);
    this.desiredScale = 1;
    this.mark();
  }
  focus(x: number, z: number, height = 3.2) {
    this.desiredCenter.set(x, height, z);
    this.desiredScale = this.element.clientWidth < 650 ? 2.5 : 2.22;
    this.mark();
  }
  update(dt: number) {
    if (!this.change) return false;
    const elapsed = Math.max(0.008, Math.min(0.09, dt));
    const yawEase = this.reduce ? 1 : 1 - Math.exp(-elapsed * 17);
    const focusEase = this.reduce ? 1 : 1 - Math.exp(-elapsed * 7.5);
    this.yaw += (this.desiredYaw - this.yaw) * yawEase;
    this.center.lerp(this.desiredCenter, focusEase);
    this.scale += (this.desiredScale - this.scale) * focusEase;
    if (
      Math.abs(this.yaw - this.desiredYaw) < 0.0008 &&
      this.center.distanceTo(this.desiredCenter) < 0.045 &&
      Math.abs(this.scale - this.desiredScale) < 0.002
    ) {
      this.yaw = this.desiredYaw;
      this.center.copy(this.desiredCenter);
      this.scale = this.desiredScale;
      this.change = false;
    }
    this.apply();
    return true;
  }
  get moving() {
    return this.change || this.pointer.size > 0;
  }
  dispose() {
    this.events.forEach(([e, fn]) => this.element.removeEventListener(e, fn));
    this.pointer.clear();
  }
}
