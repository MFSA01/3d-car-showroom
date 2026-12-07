# Project Context: 3D Racing Car Customizer (Frontend Only)

## Tech Stack
- Framework: React 18+ with Vite
- 3D Engine: Three.js, `@react-three/fiber` (R3F), `@react-three/drei`, `@react-three/postprocessing`
- State Management: `zustand` (with `persist` middleware for `localStorage`)
- Styling: Tailwind CSS + `lucide-react` for racing HUD icons
- Animation: `maath` or `gsap` for smooth camera transitions

## Core Architecture & 3D Rules
1. **State Separation:** Never pass high-frequency 3D frame updates through React `useState`. Use `zustand` (`useGarageStore`) for car configuration and `useFrame` with refs for continuous animations.
2. **Modular GLTF Loading:** Load the base car and modular attachments (`frontBumper`, `rearBumper`, `sideSkirt`, `spoiler`, `mirrors`, `wheels`) dynamically using `useGLTF` from `@react-three/drei`. Wrap dynamic parts in `<Suspense fallback={null}>`.
3. **Material Customization:** Traverse loaded GLTF scenes in `useEffect` and mutate material properties (`color`, `metalness`, `roughness`, `emissive`, `emissiveIntensity`) cleanly based on standardized material names (`Car_Body_Paint`, `Car_Glass`, `Car_Headlight`, `Rim_Metal`). Clone materials before mutating if shared.
4. **Wheel Positioning:** Render 4 wheels by cloning the loaded wheel GLB scene (`scene.clone()`) and placing them at the `wheelPositions` coordinates defined in `carCatalog.json`. Flip the right-side wheels on the Y or Z axis (`rotation={[0, Math.PI, 0]}`) so the rim face points outward.
5. **Camera Focus System:** When the user selects a category in the UI (e.g., "Spoiler", "Wheels", "Front Bumper"), smoothly interpolate the `OrbitControls` target and camera position using `maath/easing` inside `useFrame` to zoom in on that specific car part.
6. **UI Style:** Build a sleek, dark-mode racing game HUD overlay (`pointer-events-none` on the container, `pointer-events-auto` on interactive buttons/panels) so the user can freely rotate the 3D canvas in the background.