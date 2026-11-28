import * as THREE from 'three';
import type { Instance } from '../../core/sim/types';
import type { World } from '../../core/sim/World';

export interface ViewCtx {
  world: World;
  dt: number;
  time: number;
  view: (id: string) => View | undefined;
}

export interface SlotPlacement {
  parent: THREE.Object3D;
  pos: THREE.Vector3;
  rotY?: number;
  rot?: THREE.Euler;
  visible?: boolean;
}

/** Representación 3D de una instancia de la simulación. Solo LEE el estado. */
export interface View {
  obj: THREE.Object3D;
  /** Punto donde se ancla el indicador de interacción (coordenadas de mundo). */
  focusPoint(out: THREE.Vector3): THREE.Vector3;
  /** Zócalos: dónde y cómo se coloca el ocupante. */
  placeOccupant?(occ: Instance, occView: View): SlotPlacement;
  /** Contenedores: ubicación del i-ésimo objeto guardado. */
  contentSlot?(i: number, n: number, item: Instance): SlotPlacement;
  /** ¿Los objetos del contenedor se ven/alcanzan? */
  contentsVisible?(inst: Instance): boolean;
  update?(inst: Instance, ctx: ViewCtx): void;
  /** Transformación al sostenerlo en la mano derecha. */
  hold?: { pos: [number, number, number]; rot: [number, number, number]; scale?: number };
  /** Encuadre de "vista cercana" para tareas delicadas. */
  closeUp?(): { pos: THREE.Vector3; look: THREE.Vector3 } | null;
  /** Objeto 3D usado para apuntar con el ratón en vista cercana. */
  pick?: THREE.Object3D;
  /** Altura de la etiqueta flotante. */
  labelY?: number;
}

/** Vista vacía: un ancla invisible (zócalos, puntos de interés). */
export function anchorView(offset = new THREE.Vector3()): View {
  const obj = new THREE.Group();
  return {
    obj,
    focusPoint: (out) => obj.getWorldPosition(out).add(offset),
  };
}

/** Utilidad: punto de foco = posición de mundo + desplazamiento vertical. */
export function focusAbove(obj: THREE.Object3D, dy: number) {
  return (out: THREE.Vector3) => obj.getWorldPosition(out).add(new THREE.Vector3(0, dy, 0));
}
