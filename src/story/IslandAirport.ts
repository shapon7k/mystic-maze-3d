/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { loadCityModel } from './CityModels';
import { mergeStaticByMaterial } from './mergeModel';
import { AIRPORT } from './AirportBuilder';
import { islandAirportPlan } from './islandAirportPlan';

/**
 * THE ISLAND AIRPORT, drawn (session S9): the glTF Airport of the old city (assets/city/airport) on the island's `airport` lot, and the
 * parked propeller plane the hero can climb into (a `plane` prop like the old city's: StoryDirector's flight code is generic). Terminal, tower,
 * hangar, trucks, planes and trees are solid from the start (their colliders join the shared array, as the old city's do); the model itself
 * loads in the background.
 */

interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface IslandAirport {
  group: THREE.Group;
  /** The parked propeller plane (a Group with userData.heading / userData.prop, visible once the model is loaded). */
  plane: THREE.Group;
  centre: [number, number];
  rects: number[][];
  landmarks: { id: string; label: string; x: number; z: number; icon: string }[];
  dispose(): void;
}

export function createIslandAirport(colliders: Collider[]): IslandAirport {
  const plan = islandAirportPlan();
  colliders.push(...plan.colliders);
  const group = new THREE.Group();
  group.name = 'IslandAirport';
  let dead = false;
  const geos: THREE.BufferGeometry[] = [];

  const plane = new THREE.Group();
  plane.name = 'Plane';
  plane.position.set(plan.plane.x, AIRPORT.y + 0.05, plan.plane.z);
  plane.rotation.y = plan.plane.heading;
  plane.userData.heading = plan.plane.heading;
  plane.visible = false;
  group.add(plane);
  void loadCityModel('plane').then((m) => {
    if (!m || dead) return;
    const o = m.clone();
    o.rotation.y = Math.PI; // the model's nose is +Z, the car convention is -Z
    geos.push(...mergeStaticByMaterial(o, (n) => n.name === 'Propeller').geometries);
    plane.add(o);
    plane.userData.prop = o.getObjectByName('Propeller');
    plane.visible = true;
  });
  void loadCityModel('airport').then((m) => {
    if (!m || dead) return;
    const o = m.clone();
    o.name = 'Airport';
    o.scale.setScalar(AIRPORT.scale);
    o.position.set(plan.centre[0], AIRPORT.y, plan.centre[1]);
    geos.push(...mergeStaticByMaterial(o).geometries); // S10 B2: about 50 meshes become one per material
    group.add(o);
  });

  return {
    group,
    plane,
    centre: plan.centre,
    rects: plan.rects,
    landmarks: [{ id: 'plane', label: 'Airport', x: plan.plane.x, z: plan.plane.z, icon: '\u2708' }],
    dispose() {
      dead = true; // the models' own geometry belongs to the cache; the merged copies are ours
      geos.forEach((g) => g.dispose());
      group.removeFromParent();
    },
  };
}
