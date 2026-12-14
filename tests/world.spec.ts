import {expect, test} from '@playwright/test';
import * as THREE from 'three';
import {createCharacter} from '../app/character';
import {isWalkable} from '../app/movement';
import {starsFor} from '../app/minigames/round';
import {CAMPUS_LIMIT_X, CAMPUS_LIMIT_Z, OUTDOOR_PROPS, groundHeight, placeOnGround, propBaseY} from '../app/terrain';

test('outdoor props sit on the snow and the player cannot leave the fence', () => {
  for (const prop of OUTDOOR_PROPS) {
    const object = new THREE.Object3D();
    placeOnGround(object, prop.x, prop.z, prop.lift);
    expect(Math.abs(object.position.y - groundHeight(prop.x, prop.z)), prop.id).toBeLessThan(0.02);
    expect(Math.abs(propBaseY(prop) - groundHeight(prop.x, prop.z)), prop.id).toBeLessThan(0.02);
    expect(prop.lift, prop.id).toBe(0);
  }
  expect(isWalkable(CAMPUS_LIMIT_X, 0, [])).toBe(true);
  expect(isWalkable(CAMPUS_LIMIT_Z, 0, [])).toBe(true);
  expect(isWalkable(CAMPUS_LIMIT_X + 0.05, 0, [])).toBe(false);
  expect(isWalkable(0, -(CAMPUS_LIMIT_Z + 0.05), [])).toBe(false);
  expect(isWalkable(-CAMPUS_LIMIT_X - 1, 4, [])).toBe(false);
});

test('the avatar feet rest on the ground', () => {
  const avatar = createCharacter();
  avatar.root.updateMatrixWorld(true);
  let lowest = Infinity;
  avatar.root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.computeBoundingBox();
    const box = node.geometry.boundingBox!.clone().applyMatrix4(node.matrixWorld);
    lowest = Math.min(lowest, box.min.y);
  });
  expect(lowest).toBeGreaterThan(-0.04);
  expect(lowest).toBeLessThan(0.06);
});

test('a finished round turns a score into stars', () => {
  expect(starsFor(0, 6)).toBe(0);
  expect(starsFor(2, 6)).toBe(1);
  expect(starsFor(4, 6)).toBe(2);
  expect(starsFor(6, 6)).toBe(3);
});
