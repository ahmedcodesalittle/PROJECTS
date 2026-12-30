import type { Color } from 'chess.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { prefersReducedMotion } from '@/lib/animation';
import { type View, homeView, overheadView, placeCamera } from './framing';
import type { Timeline } from './timeline';

const SWING = 'cubic-bezier(.5, 0, .15, 1)';

/** The camera: where it starts, how far it may be moved, and how it travels between the two sides. */
export class Rig {
  private controls: OrbitControls;
  aspect = 1;
  halfWidth = 4.3;
  facing: Color = 'w';
  private moved = false;

  constructor(
    private camera: THREE.PerspectiveCamera,
    element: HTMLElement,
    private timeline: Timeline,
    wake: () => void,
    private onMoved: (moved: boolean) => void,
  ) {
    this.controls = new OrbitControls(camera, element);
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.7;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = 1.3;
    this.controls.enabled = false;
    this.controls.addEventListener('change', wake);
    this.controls.addEventListener('start', () => {
      this.moved = true;
      onMoved(true);
    });
  }

  dispose() {
    this.controls.dispose();
  }

  /** Off while a piece is being dragged, so the board does not turn with it. */
  allowOrbit(allowed: boolean) {
    this.controls.enabled = allowed && !this.timeline.busy;
  }

  setFrame(aspect: number, halfWidth: number) {
    this.aspect = aspect;
    this.halfWidth = halfWidth;
    if (!this.moved && !this.timeline.busy) this.settle(homeView(this));
  }

  startOverhead(facing: Color) {
    this.facing = facing;
    this.apply(overheadView(this));
  }

  goHome(facing = this.facing, duration = 640) {
    const crossing = facing !== this.facing;
    this.facing = facing;
    this.moved = false;
    this.onMoved(false);
    this.swing(homeView(this), crossing ? 760 : duration);
  }

  goOverhead(then: () => void) {
    this.swing(overheadView(this), 420, then);
  }

  /** A line of sight from a point on the screen. */
  sightFrom(clientX: number, clientY: number, box: DOMRect): THREE.Raycaster {
    const point = new THREE.Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      -((clientY - box.top) / box.height) * 2 + 1,
    );
    const caster = new THREE.Raycaster();
    caster.setFromCamera(point, this.camera);
    return caster;
  }

  private current(): View {
    const spherical = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    return { tilt: spherical.phi, turn: spherical.theta, distance: spherical.radius, target: this.controls.target.clone() };
  }

  private apply(view: View) {
    this.controls.target.copy(view.target);
    placeCamera(this.camera, view);
  }

  private settle(view: View) {
    this.apply(view);
    this.controls.minAzimuthAngle = view.turn - 1.15;
    this.controls.maxAzimuthAngle = view.turn + 1.15;
    this.controls.minDistance = view.distance * 0.55;
    this.controls.maxDistance = view.distance * 1.12;
    this.controls.enabled = true;
  }

  private swing(to: View, duration: number, then?: () => void) {
    this.timeline.finish();
    const from = this.current();
    this.controls.enabled = false;
    // Always the same way round the table, whichever side it starts from.
    let turned = to.turn - from.turn;
    if (Math.abs(turned) > Math.PI + 0.01) turned -= Math.sign(turned) * Math.PI * 2;
    this.timeline.play({
      duration: prefersReducedMotion() ? 1 : duration,
      easing: SWING,
      step: (t) => {
        this.apply({
          tilt: THREE.MathUtils.lerp(from.tilt, to.tilt, t),
          turn: from.turn + turned * t,
          distance: THREE.MathUtils.lerp(from.distance, to.distance, t),
          target: from.target.clone().lerp(to.target, t),
        });
        if (t < 1) return;
        if (then) then();
        else this.settle(to);
      },
    });
  }
}
