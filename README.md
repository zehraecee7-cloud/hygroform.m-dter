# WebXR Quest 3 — Hand Tracking Locomotion

Static, no-build WebXR demo for Meta Quest Browser and desktop browsers. It uses Three.js, native WebXR hand joints in VR, and MediaPipe Hand Landmarker in desktop mode.

## Included

- `index.html` and `css/style.css`: responsive control deck and 3D viewport.
- `js/main.js`: scene, UI, render loop, event wiring.
- `js/xr-manager.js`: immersive-vr lifecycle and native `XRHand` joint sampling.
- `js/desktop-hands.js`: explicit webcam permission and MediaPipe Tasks Vision video inference.
- `js/gestures.js`: shared, palm-normalized pinch engine with hysteresis and deterministic conflict handling.
- `js/locomotion.js`: delta-time walking and turning.
- `js/architecture-loader.js`: optional GLB/GLTF import helper for later architectural models.
- `tests/gestures.test.mjs`: automated gesture tests (Node.js test runner; app itself needs no Node server/build).

## 1:70 scale method

The source architectural model is assumed to be authored at 1:70 in metre-like model units. A source coordinate of 1.0 therefore represents 70 metres in the full-size experience. The architecture root is scaled by 70 (`worldRoot.scale = 70`) to create a life-size walk-through. A 1.60 m human eye height is represented as `1.60 / 70 = 0.022857` source-model units, which becomes 1.60 m after the root scale.

WebXR head pose is already reported in physical metres in the XR reference space. It is **not** multiplied or divided by 70, and no fixed virtual eye height is imposed. The headset's native position and rotation remain in control. The environment is enlarged instead of shrinking the user's tracked head/camera. This makes the navigation speed and architectural dimensions operate in full-size metres.

For a GLB/GLTF source file, use `loadArchitecture(url, { sceneRoot: worldRoot, sourceScale })`, where `worldRoot` is the project's 70× group. Set `sourceScale` to convert the GLB's authored unit to 1:70 model units (for example, if the GLB is centimetre-authored, use `0.01`). The parent group supplies the 70× enlargement. Do not apply another 1/70 factor to XR pose data.

## Run locally

The browser must receive the files over HTTPS or localhost because WebXR and camera APIs require a secure context. No backend or build is needed.

For a quick local preview, use any static-file server on localhost, or publish the folder directly with GitHub Pages. The project itself has no server-side code and no build step.

## Publish with GitHub Pages

1. Create a GitHub repository, for example `webxr-quest3`.
2. Upload the **contents** of this folder (so `index.html` is at the repository root) and commit to `main`.
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/(root)`, then Save.
5. Wait for the Pages deployment to complete. Open the published HTTPS URL.
6. On desktop, press **Start Camera** and grant camera permission. Keep both hands in view. The preview shows hand landmarks.
7. On Quest 3, open the same HTTPS URL in Quest Browser and press **Enter VR**. Grant any XR prompt and enable hand tracking in the headset/browser settings if prompted.

Relative paths (`./css/...`, `./js/...`) are used so the site also works when published beneath a repository subpath such as `https://username.github.io/webxr-quest3/`.

## Gestures

- Thumb tip + index tip: walk forward in the horizontal direction the head/camera faces.
- Thumb tip + little finger tip: turn right.
- Thumb tip + ring finger tip: turn left.
- Release all pinches or move the hand out of tracking: stop.

Pinch distances are divided by the distance between index and little-finger metacarpals (palm width). The press threshold is `0.34`; the release threshold is `0.48`. The larger release threshold prevents rapid flickering. If multiple pinches are active simultaneously, the engine chooses the closest normalized pinch; exact ties use walk → right → left priority. One recognized active hand controls locomotion at a time; both hands are tracked and considered.

## Compatibility and honest limitations

- WebXR `immersive-vr` and `XRInputSource.hand` / `XRFrame.getJointPose()` are not available in every browser. The browser must support WebXR hand tracking and expose the `hand-tracking` optional feature. If unavailable, Enter VR shows an explanatory message; it does not emulate native hands with controller input.
- Desktop MediaPipe requires webcam permission and a working WebGL/WASM-capable browser. The first start downloads the pinned MediaPipe package assets and hand-landmarker model from their CDNs.
- The 3D room is a procedural test environment. The GLTF loader helper is provided for adding the user's architecture later.
- The project has not been tested on a physical Quest 3 in this delivery environment. Test the deployed HTTPS page on the headset before relying on it for a presentation.

## Automated gesture tests

Node.js 18+ can run the pure gesture tests without installing app dependencies:

```bash
node --test tests/gestures.test.mjs
```

The browser application itself is static and does not require Node.js, npm install, or a build command.


## VR View Preview (desktop before entering VR)

The large 3D viewport is a first-person camera preview, not only an external model view. Before pressing **Enter VR**, drag inside the viewport to look around and use **W/A/S/D** to move. **Reset View** returns to the initial spawn camera. This camera pose is used as the base view when the immersive session starts; after entry, the Quest 3's native head pose controls looking direction and is not scaled by 1/70. The preview does not emulate the headset's stereoscopic lenses or exact per-eye distortion; it previews the scene, spawn point, and approximate field of view on a desktop monitor.
