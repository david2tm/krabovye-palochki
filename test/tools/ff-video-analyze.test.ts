import { describe, expect, it, vi } from 'vitest'
import { ffVideoAnalyze } from '../../src/tools/ff-video-analyze.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: '',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 5000,
  ...overrides
})

const CROP_STDERR = Array(50).fill('[Parsed_cropdetect_0] crop=1920:800:0:140').join('\n')

const IDET_STDERR = `
[Parsed_idet_0 @ 0x600001] Multi frame detection: TFF:     2 BFF:     1 Progressive:  2385 Undetermined:    12
`

const BLACK_STDERR = `
[blackdetect @ 0x600001] black_start:0 black_end:3.5 black_duration:3.5
`

describe('ffVideoAnalyze', () => {
  it('builds correct args for crop mode', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: CROP_STDERR }))

    await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'crop' })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-vf')
    expect(args).toContain('cropdetect=round=2')
    expect(args).toContain('-t')
    expect(args).toContain('120') // default duration
    expect(args).toContain('-an') // no audio

    vi.restoreAllMocks()
  })

  it('builds correct args for interlace mode', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: IDET_STDERR }))

    await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'interlace', duration: 60 })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('idet')
    expect(args).toContain('60')

    vi.restoreAllMocks()
  })

  it('builds correct args for black mode with custom params', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: BLACK_STDERR }))

    await ffVideoAnalyze({
      file: '/tmp/test.mkv',
      mode: 'black',
      black_threshold: 0.05,
      black_duration: 5
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('blackdetect=d=5:pix_th=0.05')

    vi.restoreAllMocks()
  })

  it('returns parsed crop result', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: CROP_STDERR }))

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'crop' })
    const text = result.content[0].text

    expect(text).toContain('Detected crop: 1920:800:0:140')
    expect(text).toContain('Suggestion: -vf crop=')

    vi.restoreAllMocks()
  })

  it('returns parsed interlace result', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: IDET_STDERR }))

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'interlace' })
    const text = result.content[0].text

    expect(text).toContain('Interlace detection')
    expect(text).toContain('Verdict:')

    vi.restoreAllMocks()
  })

  it('returns parsed black result', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: BLACK_STDERR }))

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'black' })
    const text = result.content[0].text

    expect(text).toContain('Black segments')
    expect(text).toContain('00:00:00 — 00:00:03')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await ffVideoAnalyze({ file: '', mode: 'crop' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'crop' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'No video stream' })
    )

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'crop' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('No video stream')

    vi.restoreAllMocks()
  })

  it('returns error when crop not detected', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: 'no crop info' }))

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'crop' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('could not detect')

    vi.restoreAllMocks()
  })

  it('output stays under 500 bytes', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: CROP_STDERR }))

    const result = await ffVideoAnalyze({ file: '/tmp/test.mkv', mode: 'crop' })
    expect(result.content[0].text.length).toBeLessThan(500)

    vi.restoreAllMocks()
  })
})
