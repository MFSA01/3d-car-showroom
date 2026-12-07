# Night Garage — 3D Car Customizer

**Night Garage** is a browser-based 3D showroom and car-customization experience. Walk through a dark, cinematic garage, inspect a collection of three cars, then open the Workshop to change supported parts, paint, wheels, glass, and lighting. Configurations are saved locally in your browser; no account or backend is required.

> This repository contains a frontend-only project. The 3D experience runs in the browser using WebGL.

![Night Garage — Nissan Skyline GT-R R34 in the showroom](public/poster/hero-desktop.jpg)

## Cars in the collection

| Car | Customization |
| --- | --- |
| **Nissan Skyline GT-R R34** | Modular front and rear bumpers, side skirts, spoilers, mirrors, and wheels; live paint, glass, lighting, and underglow controls. |
| **Porsche 911 Turbo S** | Integrated model with live paint, glass tint, wheel colour, headlights, and underglow. Its body and wheels are part of the model rather than separate interchangeable parts. |
| **Collect 80s Wedge** | Integrated show car with live paint, lighting, and underglow controls. |

The available Workshop categories depend on the selected car. Choosing a car that does not have modular body parts hides those categories instead of presenting unavailable controls.

## Features

- **Three-room 3D showroom** — scroll through a connected garage with room labels, car specifications, a builds list, and project information.
- **Workshop overlay** — customize the selected car without leaving the showroom.
- **Modular R34 parts** — swap catalogued bumpers, skirts, spoilers, mirrors, and wheel models.
- **Live material controls** — adjust supported body paint and finish, glass tint, wheel colour, headlights, and underglow.
- **Free camera view** — orbit and zoom around the car in the Workshop; the camera also smoothly focuses on the selected category until the user takes control.
- **Calibration mode** — inspect and adjust supported part transforms, then copy calibration values for catalog updates.
- **Local persistence** — Zustand saves the current build in browser `localStorage`.
- **Import and export** — transfer a build as JSON.
- **Screenshot export** — save an image of the 3D canvas without the interface overlay.
- **Poster-first loading** — a lightweight, locally stored hero image is shown before the 3D scene is loaded. The scene starts on user interaction, with a delayed fallback for passive visitors.
- **Adaptive rendering quality** — lower-cost rendering settings are selected for smaller or lower-capability devices.
- **Fallback handling** — model loading errors can fall back to procedural car or part geometry where supported.

## Using the site

1. Open the site and scroll through the showroom. The 3D scene loads on interaction; if you do not interact, it loads automatically after a short delay.
2. Use a room's **Customise this car** link or **Open the workshop** in the navigation.
3. Select a car and a category, then use the available controls to make changes.
4. In **Free view**, drag to orbit and scroll to zoom. Choose **Back to workshop** to restore the controls.
5. Use **Export** to download the current build, **Import** to restore a JSON build, or **Screenshot** to capture the 3D canvas.

## Controls

| Action | Control |
| --- | --- |
| Walk through the showroom | Scroll or use the **Scroll to enter** button |
| Open the Workshop | Navigation link or a room's **Customise this car** button |
| Orbit around the car | Drag in the 3D view |
| Zoom | Scroll while interacting with the 3D view |
| Focus a component | Choose a Workshop category |
| Take over the camera | Drag after category focus |
| Enter / leave full-screen car view | **Free view** / **Back to workshop** |
| Close the Workshop | **Done**, **Close**, or `Escape` |

## Technology

- React 19 and Vite
- Three.js with React Three Fiber and Drei
- `@react-three/postprocessing` for high-quality visual effects
- Zustand for garage configuration and persistence
- Lenis for smooth scrolling
- `maath` for camera easing
- Tailwind CSS, Lucide React, and Leva

## Getting started

### Requirements

- Node.js and npm (use a current Node.js LTS release)
- A modern browser with WebGL support for the interactive 3D scene

### Clone and run

```bash
git clone https://github.com/<your-username>/<your-repository>.git
cd <your-repository>
npm install
npm run dev
```

Vite prints the local development URL in the terminal, usually <http://localhost:5173/>.

Replace `<your-username>` and `<your-repository>` with the GitHub account and repository name where this project is hosted.

### Available scripts

```bash
npm run dev      # Start the Vite development server
npm run lint     # Run ESLint
npm run build    # Create a production build in dist/
npm run preview  # Preview the production build locally
```

To test the production build locally:

```bash
npm run build
npm run preview
```

Vite prints the preview URL after the server starts. The preview command serves the `dist/` output; build again after changing source files.

## Project layout

```text
src/
  components/
    canvas/       Car, part, wheel, underglow, and 3D helper components
    showroom/     Showroom scene, room geometry, navigation, labels, Workshop UI
    ui/           Shared customizer controls and calibration panel
  config/         GLTF loader configuration
  data/           Car catalog, model paths, part options, and defaults
  showroom/      Camera plan, scroll driver, copy, persistence actions, and styles
  store/          Zustand garage configuration store
public/
  models/         Runtime car, wheel, part, and texture assets
  poster/         Desktop and mobile poster-first hero images
  draco/          Local Draco decoder files for compressed GLTF assets
scripts/          Source-model preparation and catalog-generation utilities
assets/source/    Source models used by the preparation scripts
```

### Catalog and customization data

`src/data/carCatalog.json` describes the cars, model paths, supported categories, part options, transforms, and defaults. Runtime configuration and its `localStorage` persistence are handled by `src/store/useGarageStore.js`.

The R34's modular parts are loaded from local GLB files beneath `public/models/r34/`. The Porsche and Wedge are integrated models rather than the same modular kit. Large scene code is lazy-loaded so the initial page can show the poster without initializing the 3D renderer.

### Asset preparation tools

The scripts in `scripts/` are for preparing source models and updating catalog entries; they are not needed to run the website:

- `r34_split.py` — prepare and split the R34 into a base model and part assets.
- `update_catalog.py` — update the R34 catalog entry from prepared metadata.
- `porsche_prepare.py` — normalize the Porsche model and its material names.
- `update_catalog_porsche.py` — update the Porsche catalog entry.
- `r34_preview.html` — development-only preview and QA page for R34 assets.

The original source models are kept under `assets/source/` for the preparation workflow and are not required by the frontend at runtime.

## Data and privacy

Night Garage has no application backend. The current car configuration is persisted in the browser using `localStorage`. Import and export files are handled locally by the browser. Some development or browser features may request external resources such as Google Fonts; the car models, posters, and Draco decoder included in this project are served from local project assets.

## Credits and model licenses

The source 3D models and their derivatives retain their respective licenses. These terms are separate from the license, if any, applied to the project code.

### Nissan Skyline GT-R R34

- Model by **Lexyc16** on Sketchfab: <https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c>
- License: **Creative Commons Attribution 4.0 (CC BY 4.0)** — <https://creativecommons.org/licenses/by/4.0/>
- Project changes include normalization, modular splitting, shared texture extraction, and derived part variants.

### Porsche 911 Turbo S

- Model by **3D Cars Studio** on Sketchfab: <https://sketchfab.com/3d-models/porsche-911-turbo-s-081cf9a708bb4b8b8f14d55b56ffdfe9>
- License: **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0)** — <https://creativecommons.org/licenses/by-nc-sa/4.0/>
- Project changes include normalization and material-name updates for runtime customization.
- **Non-commercial restriction:** this model and its derivatives must not be used commercially. Derivatives must be shared under the same license.

Review the original model licenses before redistributing or using model assets. Attribution is also available in the application interface.

## Contributing

For changes to the car collection, update the relevant catalog data and ensure the associated local assets and attribution are valid. Before opening a pull request, run:

```bash
npm run lint
npm run build
```

## License

No separate license for the application source code is specified here. The 3D models and derived assets remain subject to the individual licenses listed above. Add a repository-level code license only if you intend to grant one.
