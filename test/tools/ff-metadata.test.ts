import { describe, expect, it, vi } from 'vitest'
import { ffMetadata } from '../../src/tools/ff-metadata.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: '',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 500,
  ...overrides
})

describe('ffMetadata', () => {
  it('builds correct args for setting metadata', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      set: { title: 'My Movie', 's:a:0.language': 'eng' }
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-c')
    expect(args).toContain('copy')
    expect(args).toContain('-metadata')
    expect(args).toContain('title=My Movie')
    expect(args).toContain('-metadata:s:a:0')
    expect(args).toContain('language=eng')

    vi.restoreAllMocks()
  })

  it('builds correct args for removing metadata', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      remove: ['comment', 'encoder']
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('comment=')
    expect(args).toContain('encoder=')

    vi.restoreAllMocks()
  })

  it('builds correct args for disposition changes', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      disposition: { 'a:0': 'default', 'a:1': '0' }
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-disposition:a:0')
    expect(args).toContain('default')
    expect(args).toContain('-disposition:a:1')
    expect(args).toContain('0')

    vi.restoreAllMocks()
  })

  it('returns formatted confirmation', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      set: { title: 'Test' },
      disposition: { 'a:0': 'default' }
    })
    const text = result.content[0].text

    expect(text).toContain('OK: out.mkv')
    expect(text).toContain('1 tags set')
    expect(text).toContain('1 dispositions')
    expect(text).toContain('Set: title="Test"')
    expect(text).toContain('Disposition: a:0→default')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await ffMetadata({ file: '', output: '/tmp/out.mkv', set: { title: 'x' } })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when no operations specified', async () => {
    const result = await ffMetadata({ file: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('at least one')
  })

  it('returns error for in-place editing', async () => {
    const result = await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/in.mkv',
      set: { title: 'x' }
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('in-place')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      set: { title: 'x' }
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'Invalid stream specifier' })
    )

    const result = await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      set: { title: 'x' }
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('Invalid stream specifier')

    vi.restoreAllMocks()
  })

  it('output stays under 500 bytes', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffMetadata({
      file: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      set: { title: 'My Movie', 's:a:0.language': 'eng' },
      disposition: { 'a:0': 'default' }
    })
    expect(result.content[0].text.length).toBeLessThan(500)

    vi.restoreAllMocks()
  })
})
