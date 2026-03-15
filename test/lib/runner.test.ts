import { describe, expect, it } from 'vitest'
import { run } from '../../src/lib/runner.js'

describe('runner', () => {
  it('captures stdout from a simple command', async () => {
    const result = await run('echo', { args: ['hello world'] })
    expect(result.exitCode).toBe(0)
    expect(result.stdout.trim()).toBe('hello world')
    expect(result.stderr).toBe('')
    expect(result.timedOut).toBe(false)
    expect(result.signal).toBeNull()
    expect(result.durationMs).toBeGreaterThan(0)
  })

  it('captures stderr', async () => {
    const result = await run('sh', {
      args: ['-c', 'echo error >&2']
    })
    expect(result.exitCode).toBe(0)
    expect(result.stderr.trim()).toBe('error')
  })

  it('returns exit code on failure', async () => {
    const result = await run('sh', { args: ['-c', 'exit 42'] })
    expect(result.exitCode).toBe(42)
    expect(result.timedOut).toBe(false)
  })

  it('returns error for non-existent binary', async () => {
    const result = await run('nonexistent_binary_xyz', { args: [] })
    expect(result.exitCode).toBeNull()
    expect(result.stderr).toContain('ENOENT')
  })

  it('times out and kills long-running process', async () => {
    const result = await run('sleep', {
      args: ['60'],
      timeoutMs: 200
    })
    expect(result.timedOut).toBe(true)
    expect(result.durationMs).toBeLessThan(5_000)
  })

  it('captures multi-line stdout', async () => {
    const result = await run('sh', {
      args: ['-c', 'echo line1; echo line2; echo line3']
    })
    expect(result.exitCode).toBe(0)
    expect(result.stdout.trim().split('\n')).toEqual(['line1', 'line2', 'line3'])
  })
})
