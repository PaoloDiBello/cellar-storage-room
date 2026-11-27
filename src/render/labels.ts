import * as THREE from 'three';
import type { LabelSpec, ViewId } from '../types';

interface Entry {
  el: HTMLDivElement;
  spec: LabelSpec;
}

const projected = new THREE.Vector3();

/** DOM labels anchored to world positions, projected every frame. */
export class LabelLayer {
  private entries: Entry[] = [];
  private visible = true;

  constructor(private readonly host: HTMLElement) {}

  set(specs: readonly LabelSpec[]): void {
    this.clear();
    for (const spec of specs) {
      const el = document.createElement('div');
      el.className = spec.className ? `lbl ${spec.className}` : 'lbl';
      el.textContent = spec.text;
      this.host.appendChild(el);
      this.entries.push({ el, spec });
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.host.style.display = visible ? '' : 'none';
  }

  clear(): void {
    for (const entry of this.entries) entry.el.remove();
    this.entries = [];
  }

  update(camera: THREE.Camera, width: number, height: number, view: ViewId): void {
    if (!this.visible) return;
    for (const { el, spec } of this.entries) {
      const hidden =
        (spec.vertical === true && view === 'plan') ||
        (spec.planOnly === true && view !== 'plan') ||
        spec.hideIn === view;
      if (hidden) {
        el.style.display = 'none';
        continue;
      }
      projected.set(...spec.position).project(camera);
      if (projected.z > 1) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = '';
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      el.style.transform = `translate(-50%,-50%) translate(${x}px, ${y}px)`;
    }
  }
}
