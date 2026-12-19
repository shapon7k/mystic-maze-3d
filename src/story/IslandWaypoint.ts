/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { WAYPOINT_REACHED, getWaypoint, setWaypoint } from '../map/mapController';

/**
 * THE WAYPOINT BEAM (session S10 of Docs/city-map-plan.md): a tall red light over the waypoint the player set on the full map (src/map), so he can
 * steer to it in the 3D world. It pulses a little, stands on the ground (`heightAt`) and goes away when the hero gets within WAYPOINT_REACHED
 * metres (the waypoint is then removed, as in the map's "Remove waypoint"). One small mesh group; nothing is built while there is no waypoint.
 */

export const BEAM_HEIGHT = 180;

export interface IslandWaypoint {
  group: THREE.Group;
  /** The hero's position: removes the waypoint when he is there. */
  focus(x: number, z: number): void;
  update(t: number): void;
  dispose(): void;
}

export function createWaypointBeam(heightAt: (x: number, z: number) => number): IslandWaypoint {
  const group = new THREE.Group();
  group.name = 'Waypoint';
  group.visible = false;
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2d20, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd0cc, transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, BEAM_HEIGHT, 12, 1, true), beamMat);
  beam.position.y = BEAM_HEIGHT / 2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.2, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  group.add(beam, ring);
  group.frustumCulled = false;
  beam.frustumCulled = false;
  let at: { x: number; z: number } | null = null;

  const place = () => {
    const w = getWaypoint();
    if (!w) {
      at = null;
      group.visible = false;
      return;
    }
    if (!at || at.x !== w.x || at.z !== w.z) {
      at = { x: w.x, z: w.z };
      group.position.set(w.x, heightAt(w.x, w.z), w.z);
    }
    group.visible = true;
  };

  return {
    group,
    focus(x, z) {
      const w = getWaypoint();
      if (w && Math.hypot(w.x - x, w.z - z) <= WAYPOINT_REACHED) setWaypoint(null);
    },
    update(t) {
      place();
      if (!group.visible) return;
      beamMat.opacity = 0.45 + 0.12 * Math.sin(t * 3);
      ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3));
    },
    dispose() {
      beam.geometry.dispose();
      ring.geometry.dispose();
      beamMat.dispose();
      ringMat.dispose();
    },
  };
}
