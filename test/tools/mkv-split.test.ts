import { describe, expect, it, vi } from 'vitest'
import { mkvSplit } from '../../src/tools/mkv-split.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: 'Progress: 100%\n',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 30_000,
  ...overrides
})

describe('mkvSplit', () => {
  it('builds correct args for chapter split', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvSplit({ input: '/tmp/in.mkv', output: '/tmp/part-%03d.mkv', mode: 'chapters' })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('--split')
    expect(args).toContain('chapters:all')

    vi.restoreAllMocks()
  })

  it('builds correct args for size split', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/part-%03d.mkv',
      mode: 'size',
      value: '700m'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('size:700m')

    vi.restoreAllMocks()
  })

  it('builds correct args for duration split', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/part-%03d.mkv',
      mode: 'duration',
      value: '3600s'
    })

    expect(spy.mock.calls[0]![1].args).toContain('duration:3600s')

    vi.restoreAllMocks()
  })

  it('builds correct args for timestamps split', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/part-%03d.mkv',
      mode: 'timestamps',
      value: '00:45:00,01:20:00'
    })

    expect(spy.mock.calls[0]![1].args).toContain('timestamps:00:45:00,01:20:00')

    vi.restoreAllMocks()
  })

  it('builds correct args for parts split', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/part-%03d.mkv',
      mode: 'parts',
      value: '00:01:00-00:05:00'
    })

    expect(spy.mock.calls[0]![1].args).toContain('parts:00:01:00-00:05:00')

    vi.restoreAllMocks()
  })

  it('passes no_attachments flag', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/part-%03d.mkv',
      mode: 'chapters',
      no_attachments: true
    })

    expect(spy.mock.calls[0]![1].args).toContain('-M')

    vi.restoreAllMocks()
  })

  it('returns error when value missing for size', async () => {
    const result = await mkvSplit({ input: '/tmp/in.mkv', output: '/tmp/out.mkv', mode: 'size' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('value')
  })

  it('returns error on missing input', async () => {
    const result = await mkvSplit({ input: '', output: '/tmp/out.mkv', mode: 'chapters' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      mode: 'chapters'
    })
    expect(result.content[0].text).toContain('ERROR')

    vi.restoreAllMocks()
  })

  it('returns success message', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await mkvSplit({
      input: '/tmp/in.mkv',
      output: '/tmp/part-%03d.mkv',
      mode: 'chapters'
    })
    expect(result.content[0].text).toContain('OK: split into')

    vi.restoreAllMocks()
  })
})
