car-customizer-3d/
├── public/
│   ├── models/                 # Tempat Anda menaruh file .glb
│   │   ├── r34/                # Folder aset per mobil
│   │   └── wheels/             # Folder aset velg & ban universal
│   └── hdri/                   # File .hdr untuk pantulan cahaya realistis
├── src/
│   ├── components/
│   │   ├── canvas/             # Komponen 3D (React Three Fiber)
│   │   │   ├── GarageScene.jsx # Setup Canvas, Lighting, Floor Reflector
│   │   │   ├── CarModel.jsx    # Loader bodi utama & pengaturan cat/lampu
│   │   │   ├── PartMesh.jsx    # Loader part modular (bumper, spoiler, spion)
│   │   │   ├── WheelGroup.jsx  # Loader 4 roda berdasarkan koordinat
│   │   │   ├── Underglow.jsx   # Efek lampu neon kolong mobil
│   │   │   └── CameraRig.jsx   # Animasi kamera fokus ke bagian yang diedit
│   │   └── ui/                 # Komponen HUD / Menu 2D (Tailwind)
│   │       ├── TopBar.jsx      # Pilih mobil, tombol Save, Load & Screenshot
│   │       ├── CategoryNav.jsx # Menu kategori (Bodykit, Cat, Velg, Lampu)
│   │       └── PartSelector.jsx# Carousel pilihan item & Color Picker
│   ├── data/
│   │   └── carCatalog.json     # Database statis katalog mobil & part
│   ├── store/
│   │   └── useGarageStore.js   # Zustand state + integrasi LocalStorage
│   ├── App.jsx
│   └── main.jsx
├── .cursorrules                # File aturan untuk AI Agent
└── package.json