/**
 * Test-only controllable `window.matchMedia`: tests set a viewport width and
 * reduced-motion preference, and listeners receive `change` events.
 */
type Listener = () => void

export function installFakeMatchMedia(initial: { width: number; reducedMotion?: boolean }) {
  const state = { width: initial.width, reducedMotion: initial.reducedMotion ?? false }
  const listeners = new Map<string, Set<Listener>>()

  const evaluate = (query: string): boolean => {
    if (query.includes('prefers-reduced-motion')) return state.reducedMotion
    const max = /max-width:\s*(\d+)px/.exec(query)
    return max ? state.width <= Number(max[1]) : false
  }

  const matchMedia = (query: string) => ({
    media: query,
    get matches() {
      return evaluate(query)
    },
    addEventListener: (_: 'change', listener: Listener) => {
      if (!listeners.has(query)) listeners.set(query, new Set())
      listeners.get(query)!.add(listener)
    },
    removeEventListener: (_: 'change', listener: Listener) => {
      listeners.get(query)?.delete(listener)
    },
  })

  const notifyChanged = (before: Map<string, boolean>) => {
    for (const [query, set] of listeners) {
      if (before.get(query) !== evaluate(query)) for (const listener of [...set]) listener()
    }
  }
  const snapshot = () => new Map([...listeners.keys()].map((q) => [q, evaluate(q)]))

  window.matchMedia = matchMedia as unknown as typeof window.matchMedia

  return {
    setWidth(width: number) {
      const before = snapshot()
      state.width = width
      notifyChanged(before)
    },
    setReducedMotion(value: boolean) {
      const before = snapshot()
      state.reducedMotion = value
      notifyChanged(before)
    },
    listenerCount: () => [...listeners.values()].reduce((n, set) => n + set.size, 0),
  }
}
