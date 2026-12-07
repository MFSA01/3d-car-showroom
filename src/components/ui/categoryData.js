import { CarFront, Disc3, Eye, Lightbulb, Palette, Wind } from 'lucide-react'

/** Slot yang digabung di bawah kategori Body Kit. */
export const BODY_SLOTS = ['frontBumper', 'rearBumper', 'sideSkirt']

export const SLOT_LABEL = {
  frontBumper: 'Front bumper',
  rearBumper: 'Rear bumper',
  sideSkirt: 'Side skirt',
  spoiler: 'Spoiler',
  mirrors: 'Mirrors',
  wheels: 'Wheels',
}

export const CATEGORIES = [
  {
    id: 'body',
    label: 'Body Kit',
    icon: CarFront,
    target: 'frontBumper',
    match: (c) => BODY_SLOTS.includes(c),
  },
  {
    id: 'spoiler',
    label: 'Spoiler',
    icon: Wind,
    target: 'spoiler',
    match: (c) => c === 'spoiler',
  },
  {
    id: 'mirrors',
    label: 'Mirrors',
    icon: Eye,
    target: 'mirrors',
    match: (c) => c === 'mirrors',
  },
  {
    id: 'wheels',
    label: 'Wheels',
    icon: Disc3,
    target: 'wheels',
    match: (c) => c === 'wheels',
  },
  {
    id: 'paint',
    label: 'Paint & glass',
    icon: Palette,
    target: 'paint',
    match: (c) => c === 'paint',
  },
  {
    id: 'lights',
    label: 'Lighting',
    icon: Lightbulb,
    target: 'lights',
    match: (c) => c === 'lights',
  },
]
