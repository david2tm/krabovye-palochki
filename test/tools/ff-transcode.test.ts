import { describe, expect, it, vi } from 'vitest'
import { ffTranscode } from '../../src/tools/ff-transcode.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const progressOutput = (): string =>
  [
    'frame=1000',
    'fps=30.0',
    'bitrate=2000kbits/s',
    'total_size=5000000',
    'out_time_us=30000000',
    'speed=1.5x',
    'progress=end',
    ''
  ].join('\n')

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: progressOutput(),
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 20_000,
  ...overrides
})

describe('ffTranscode', () => {
  it('builds correct args for basic transcode', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      video: 'libx264 -crf 18 -preset slow',
      audio: 'aac -b:a 192k'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-hide_banner')
    expect(args).toContain('-progress')
    expect(args).toContain('pipe:1')
    expect(args).toContain('-i')
    expect(args).toContain('/tmp/in.mkv')
    expect(args).toContain('-c:v')
    expect(args).toContain('libx264')
    expect(args).toContain('-crf')
    expect(args).toContain('18')
    expect(args).toContain('-c:a')
    expect(args).toContain('aac')
    expect(args).toContain('-b:a')
    expect(args).toContain('192k')
    expect(args[args.length - 1]).toBe('/tmp/out.mkv')

    vi.restoreAllMocks()
  })

  it('defaults to copy when video/audio omitted', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })

    const args = spy.mock.calls[0]![1].args
    const cvIndex = args.indexOf('-c:v')
    expect(args[cvIndex + 1]).toBe('copy')
    const caIndex = args.indexOf('-c:a')
    expect(args[caIndex + 1]).toBe('copy')

    vi.restoreAllMocks()
  })

  it('passes stream mapping', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      map: ['0:v:0', '0:a:1']
    })

    const args = spy.mock.calls[0]![1].args
    const mapIndices = args.reduce<number[]>((acc, v, i) => (v === '-map' ? [...acc, i] : acc), [])
    expect(mapIndices).toHaveLength(2)
    expect(args[mapIndices[0]! + 1]).toBe('0:v:0')
    expect(args[mapIndices[1]! + 1]).toBe('0:a:1')

    vi.restoreAllMocks()
  })

  it('passes video and audio filters', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      video: 'libx264',
      audio: 'aac',
      filters_video: 'scale=1280:-1',
      filters_audio: 'loudnorm=I=-16'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-vf')
    expect(args).toContain('scale=1280:-1')
    expect(args).toContain('-af')
    expect(args).toContain('loudnorm=I=-16')

    vi.restoreAllMocks()
  })

  it('rejects video filter with copy codec', async () => {
    const result = await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      video: 'copy',
      filters_video: 'scale=1280:-1'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('cannot apply video filters')
  })

  it('rejects audio filter with copy codec', async () => {
    const result = await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      audio: 'copy',
      filters_audio: 'loudnorm'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('cannot apply audio filters')
  })

  it('passes extra flags', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      extra: ['-movflags', '+faststart']
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-movflags')
    expect(args).toContain('+faststart')

    vi.restoreAllMocks()
  })

  it('uses custom timeout', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      timeout_minutes: 120
    })

    expect(spy.mock.calls[0]![1].timeoutMs).toBe(120 * 60 * 1000)

    vi.restoreAllMocks()
  })

  it('returns error on missing input', async () => {
    const result = await ffTranscode({ input: '', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('input')
  })

  it('returns error on missing output', async () => {
    const result = await ffTranscode({ input: '/tmp/in.mkv', output: '' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('output')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true, durationMs: 3_600_000 }))

    const result = await ffTranscode({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'Conversion failed!' })
    )

    const result = await ffTranscode({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('Conversion failed!')

    vi.restoreAllMocks()
  })

  it('returns compact success output', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffTranscode({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      video: 'libx265 -crf 20',
      audio: 'aac -b:a 128k'
    })
    const text = result.content[0].text
    expect(text).toContain('OK: out.mkv')
    expect(text).toContain('Video: libx265')
    expect(text).toContain('Audio: aac')
    expect(text.length).toBeLessThan(300)

    vi.restoreAllMocks()
  })

  it('includes -y flag for overwrite', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffTranscode({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(spy.mock.calls[0]![1].args).toContain('-y')

    vi.restoreAllMocks()
  })
})
