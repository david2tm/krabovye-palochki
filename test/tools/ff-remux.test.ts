import { describe, expect, it, vi } from 'vitest'
import { ffRemux } from '../../src/tools/ff-remux.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const progressOutput = (): string =>
  [
    'frame=146400',
    'fps=500.0',
    'bitrate=8000kbits/s',
    'total_size=4080000000',
    'out_time_us=6100000000',
    'speed=50.0x',
    'progress=end',
    ''
  ].join('\n')

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: progressOutput(),
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 47_000,
  ...overrides
})

describe('ffRemux', () => {
  it('builds correct args for basic remux', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-c')
    expect(args[args.indexOf('-c') + 1]).toBe('copy')
    expect(args).toContain('-i')
    expect(args).toContain('/tmp/in.mkv')
    expect(args[args.length - 1]).toBe('/tmp/out.mp4')
    // Should NOT have -c:v or -c:a separately
    expect(args).not.toContain('-c:v')
    expect(args).not.toContain('-c:a')

    vi.restoreAllMocks()
  })

  it('passes stream mapping', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mp4',
      map: ['0:v:0', '0:a:0', '0:s:0']
    })

    const args = spy.mock.calls[0]![1].args
    const mapIndices = args.reduce<number[]>((acc, v, i) => (v === '-map' ? [...acc, i] : acc), [])
    expect(mapIndices).toHaveLength(3)
    expect(args[mapIndices[0]! + 1]).toBe('0:v:0')
    expect(args[mapIndices[1]! + 1]).toBe('0:a:0')
    expect(args[mapIndices[2]! + 1]).toBe('0:s:0')

    vi.restoreAllMocks()
  })

  it('strips subtitles when copy_subs is false', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mp4',
      copy_subs: false
    })

    expect(spy.mock.calls[0]![1].args).toContain('-sn')

    vi.restoreAllMocks()
  })

  it('does not strip subtitles by default', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })

    expect(spy.mock.calls[0]![1].args).not.toContain('-sn')

    vi.restoreAllMocks()
  })

  it('passes extra flags', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mp4',
      extra: ['-movflags', '+faststart']
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-movflags')
    expect(args).toContain('+faststart')

    vi.restoreAllMocks()
  })

  it('uses 30min default timeout', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })

    expect(spy.mock.calls[0]![1].timeoutMs).toBe(30 * 60 * 1000)

    vi.restoreAllMocks()
  })

  it('uses custom timeout', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mp4',
      timeout_minutes: 10
    })

    expect(spy.mock.calls[0]![1].timeoutMs).toBe(10 * 60 * 1000)

    vi.restoreAllMocks()
  })

  it('returns error on missing input', async () => {
    const result = await ffRemux({ input: '', output: '/tmp/out.mp4' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('input')
  })

  it('returns error on missing output', async () => {
    const result = await ffRemux({ input: '/tmp/in.mkv', output: '' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('output')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true, durationMs: 1_800_000 }))

    const result = await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'Could not write header' })
    )

    const result = await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('Could not write header')

    vi.restoreAllMocks()
  })

  it('returns compact success output', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })
    const text = result.content[0].text

    expect(text).toContain('OK: out.mp4')
    expect(text).toContain('Video: copy')
    expect(text).toContain('Audio: copy')
    expect(text.length).toBeLessThan(200)

    vi.restoreAllMocks()
  })

  it('includes -y flag for overwrite', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffRemux({ input: '/tmp/in.mkv', output: '/tmp/out.mp4' })
    expect(spy.mock.calls[0]![1].args).toContain('-y')

    vi.restoreAllMocks()
  })
})
