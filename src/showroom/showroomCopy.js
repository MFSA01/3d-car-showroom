/**
 * Copy editorial untuk galeri. Ditulis ulang dengan nada yang sama seperti
 * referensi, tapi memakai data asli tiga mobil di carCatalog — bukan teks
 * atau harga dari situs Veloce.
 */

export const ROOMS = [
  {
    carId: 'nissan_gtr_r34',
    number: '01',
    sectionId: 's-room-1',
    roomIndex: 0,
    labelPos: 'br',
    window: [0.14, 0.82],
    origin: 'Musashino, 1999',
    tagline: 'The last of the steel Skylines.',
    line: 'Two point six litres, a single turbo and a rear wing you could land a helicopter on. This one has been taken apart and put back together with better parts than it left Japan with.',
    specs: [
      ['Body kit', 'Vertex front, carbon diffuser, aero skirts'],
      ['Wing', 'Carbon GT'],
      ['Wheels', 'Volk Racing TE37'],
      ['Paint', 'Bayside Blue, metallic'],
      ['Lighting', 'Headlights and underglow'],
    ],
  },
  {
    carId: 'porsche_911_turbo_s',
    number: '02',
    sectionId: 's-room-2',
    roomIndex: 1,
    labelPos: 'tl',
    window: [0.34, 0.92],
    origin: 'Stuttgart, 2021',
    tagline: 'The one you could drive every day.',
    line: 'Twin turbos, all-wheel drive and a body that hides how fast it actually is. Everything you can change on this car is paint, glass, wheels and light — the rest is how it left Stuttgart.',
    specs: [
      ['Body', 'Integrated — no bolt-on kit'],
      ['Wheels', 'Centre-lock, colour-matched'],
      ['Paint', 'GT Silver, metallic'],
      ['Glass', 'Tinted, 42%'],
      ['Lighting', 'Headlights only'],
    ],
  },
  {
    carId: 'collect_wedge',
    number: '03',
    sectionId: 's-room-3',
    roomIndex: 2,
    labelPos: 'tr',
    window: [0.3, 0.9],
    origin: 'Turin, 1984',
    tagline: 'The shape the decade is remembered by.',
    line: 'A low, flat wedge with pop-up lights and not a single soft curve. Kept as a study in restraint: one colour, one wheel, one line from nose to tail.',
    specs: [
      ['Body', 'Single-piece wedge'],
      ['Wheels', 'Stock alloys'],
      ['Paint', 'Electric blue, glossy'],
      ['Glass', 'Clear'],
      ['Lighting', 'Headlights and underglow'],
    ],
  },
]

export const TERMS = {
  title: ['Built part', 'by part.'],
  intro:
    'Every car in the collection is kept, cleaned and checked the same way. What you see in the rooms is the build itself — the paint, the parts and the light, live in the browser.',
  items: [
    {
      heading: 'Everything is live',
      body: 'Paint, glass, wheels, body panels and lighting are not renders. Change a value and the car in front of you changes with it, in the same frame.',
    },
    {
      heading: 'Built from real parts',
      body: 'The R34 is a modular kit: bumpers, skirts, wing, mirrors and wheels are separate files, so every combination is a real combination, not a picture.',
    },
    {
      heading: 'Kept in the browser',
      body: 'Your build is stored locally. Close the tab and it is still here when you come back — no account, nothing sent anywhere.',
    },
    {
      heading: 'Taken with you',
      body: 'Export the whole configuration as a JSON file, import it later, or save a clean PNG of the room. The file is the build.',
    },
    {
      heading: 'Calibrated by hand',
      body: 'A calibration mode exposes the exact position, rotation and scale of every part, and copies the values straight into the catalog.',
    },
    {
      heading: 'Built to fall back',
      body: 'If a model fails to load, the room does not. A procedural car stands in, the lights stay on, and the controls keep working.',
    },
  ],
}

export const BUILDS = {
  title: 'List of builds',
  intro: 'Specifications as configured in this browser. Open a room to change any of it.',
}

export const CTA = {
  title: 'Take it with you.',
  intro:
    'Export the current build, bring it back later, or save the room as an image. Nothing leaves this browser unless you download it.',
  steps: [
    'Export the configuration as a JSON file — every part, colour and toggle, in one read.',
    'Import it on any machine with the same catalog. Paint, wheels and lighting carry across; parts that do not exist reset to the car defaults.',
    'Save a PNG of the room at full resolution, with the interface left out of frame.',
  ],
}

export const FOOTER = {
  line: ['The garage is open', 'every evening,', 'in the browser.'],
  columns: [
    {
      heading: 'Hours',
      body: 'Open whenever you are. The build is stored on this device and loads with the room.',
    },
    {
      heading: 'Cars',
      body: 'Three cars, three rooms. A modular R34 kit, an integrated 911, and an eighties wedge.',
    },
    {
      heading: 'Controls',
      body: 'Drag to orbit, scroll to zoom. Open the workshop for panels, paint and light.',
    },
  ],
}
