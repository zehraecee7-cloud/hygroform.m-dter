import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Load a source-scale GLB/GLTF under a parent scaled by 70 (the default worldRoot). */
export async function loadArchitecture(url, { sceneRoot, sourceScale = 1, position = [0,0,0] } = {}) {
  if (!sceneRoot) throw new Error('sceneRoot is required');
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  model.scale.setScalar(sourceScale);
  model.position.set(...position.map(value => value / 70));
  model.traverse(object => {
    if (object.isMesh) {
      object.castShadow = true; object.receiveShadow = true;
      if (object.material) { object.material.side = THREE.DoubleSide; }
    }
  });
  sceneRoot.add(model);
  return model;
}
