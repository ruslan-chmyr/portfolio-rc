import { describe, expect, it, vi } from 'vitest'
import { createSpeedInsights } from './speedInsights'

type Inject = typeof import('@vercel/speed-insights').injectSpeedInsights

function setup(options: { enabled?: boolean; allowed?: () => boolean; fail?: boolean } = {}) {
  const inject = vi.fn<Inject>(() => null)
  const tasks: (() => void)[] = []
  const controller = createSpeedInsights({
    enabled: options.enabled ?? true,
    isAllowed: options.allowed ?? (() => true),
    load: () => (options.fail ? Promise.reject(new Error('blocked')) : Promise.resolve({ injectSpeedInsights: inject })),
    schedule: (task) => tasks.push(task),
  })
  const runScheduled = async () => {
    for (const task of tasks.splice(0)) task()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return { controller, inject, runScheduled, tasks }
}

describe('Vercel Speed Insights', () => {
  it('injects once, deferred, for the single route', async () => {
    const { controller, inject, runScheduled, tasks } = setup()
    controller.start()
    controller.start()
    expect(tasks).toHaveLength(1)
    expect(inject).not.toHaveBeenCalled()
    await runScheduled()
    expect(inject).toHaveBeenCalledTimes(1)
    expect(inject.mock.calls[0]![0]).toMatchObject({ framework: 'vite', route: '/' })
  })

  it('stays off when disabled or not allowed', () => {
    const off = setup({ enabled: false })
    off.controller.start()
    expect(off.tasks).toHaveLength(0)
    const denied = setup({ allowed: () => false })
    denied.controller.start()
    expect(denied.controller.started).toBe(false)
  })

  it('sanitizes report URLs and drops reports after consent is withdrawn', async () => {
    let allowed = true
    const { controller, inject, runScheduled } = setup({ allowed: () => allowed })
    controller.start()
    await runScheduled()
    const beforeSend = inject.mock.calls[0]![0]!.beforeSend!
    expect(beforeSend({ type: 'vital', url: 'https://site.test/?token=x&utm_source=github#top' })).toEqual({
      type: 'vital',
      url: 'https://site.test/?utm_source=github',
    })
    allowed = false
    expect(beforeSend({ type: 'vital', url: 'https://site.test/' })).toBeNull()
  })

  it('a blocked package load is harmless', async () => {
    const { controller, runScheduled } = setup({ fail: true })
    controller.start()
    await expect(runScheduled()).resolves.toBeUndefined()
  })
})
