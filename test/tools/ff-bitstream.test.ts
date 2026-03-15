import { describe, expect, it, vi } from 'vitest'
import { ffBitstream } from '../../src/tools/ff-bitstream.js'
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
  durationMs: 30_000,
  ...overrides
})

describe('ffBitstream', () => {
  it('builds correct args for audio BSF', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_audio: 'dca_core'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-c')
    expect(args).toContain('copy')
    expect(args).toContain('-bsf:a')
    expect(args).toContain('dca_core')
    expect(args).not.toContain('-bsf:v')

    vi.restoreAllMocks()
  })

  it('builds correct args for video BSF', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.ts',
      bsf_video: 'h264_mp4toannexb'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-bsf:v')
    expect(args).toContain('h264_mp4toannexb')

    vi.restoreAllMocks()
  })

  it('supports both video and audio BSF', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_video: 'h264_mp4toannexb',
      bsf_audio: 'dca_core'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-bsf:v')
    expect(args).toContain('-bsf:a')

    vi.restoreAllMocks()
  })

  it('passes stream mapping', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_audio: 'dca_core',
      map: ['0:v:0', '0:a:0']
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-map')

    vi.restoreAllMocks()
  })

  it('passes extra flags', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_audio: 'dca_core',
      extra: ['-sn']
    })

    expect(spy.mock.calls[0]![1].args).toContain('-sn')

    vi.restoreAllMocks()
  })

  it('returns compact success output', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_audio: 'dca_core'
    })
    const text = result.content[0].text

    expect(text).toContain('OK: out.mkv')
    expect(text).toContain('bsf:a dca_core')
    expect(text).toContain('30s')
    expect(text.length).toBeLessThan(200)

    vi.restoreAllMocks()
  })

  it('returns error when input is missing', async () => {
    const result = await ffBitstream({ input: '', output: '/tmp/out.mkv', bsf_audio: 'dca_core' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when output is missing', async () => {
    const result = await ffBitstream({ input: '/tmp/in.mkv', output: '', bsf_audio: 'dca_core' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when no BSF specified', async () => {
    const result = await ffBitstream({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('at least one')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true, durationMs: 1_800_000 }))

    const result = await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_audio: 'dca_core'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'Invalid bitstream filter' })
    )

    const result = await ffBitstream({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      bsf_audio: 'bogus'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('Invalid bitstream filter')

    vi.restoreAllMocks()
  })
})
