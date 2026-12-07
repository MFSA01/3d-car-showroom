import { create } from 'zustand'

/**
 * State runtime untuk galeri. Tidak dipersist: hanya posisi scroll dan
 * panel yang sedang terbuka. Nilai scroll frekuensi tinggi dibaca lewat
 * `scrollState` di dalam useFrame, bukan langganan React, supaya canvas
 * tidak memicu render ulang tiap frame.
 */
export const useShowroomStore = create((set, get) => ({
  /* Section & room aktif (koarse, aman untuk React). */
  activeSection: 's-hero',
  activeRoom: -1,

  /* Overlay. */
  indexOpen: false,
  workshopOpen: false,

  /* Preferensi. */
  reduceMotion: false,

  /* Toast ringan. */
  toast: null,

  setActive: (activeSection, activeRoom) => {
    if (get().activeSection === activeSection && get().activeRoom === activeRoom) return
    set({ activeSection, activeRoom })
  },

  setIndexOpen: (indexOpen) => set({ indexOpen: !!indexOpen }),
  toggleIndex: () => set((s) => ({ indexOpen: !s.indexOpen })),

  setWorkshopOpen: (workshopOpen) => set({ workshopOpen: !!workshopOpen }),
  openWorkshop: () => set({ workshopOpen: true, indexOpen: false }),
  closeWorkshop: () => set({ workshopOpen: false }),

  setReduceMotion: (reduceMotion) => set({ reduceMotion: !!reduceMotion }),

  flash: (message, tone = 'ok') => {
    set({ toast: { message, tone, id: Date.now() } })
    if (get()._toastTimer) clearTimeout(get()._toastTimer)
    const timer = setTimeout(() => {
      if (get().toast?.message === message) set({ toast: null })
    }, 2400)
    set({ _toastTimer: timer })
  },
  clearToast: () => set({ toast: null }),
}))
