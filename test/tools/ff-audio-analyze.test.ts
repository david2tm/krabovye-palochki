import { describe, expect, it, vi } from 'vitest'
import { ffAudioAnalyze } from '../../src/tools/ff-audio-analyze.js'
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

const LOUDNORM_STDERR = `
[Parsed_loudnorm_0 @ 0x600001234567]
{
	"input_i" : "-24.1",
	"input_tp" : "-1.8",
	"input_lra" : "7.2",
	"input_thresh" : "-34.2",
	"target_offset" : "8.1"
}
`

const VOLUME_STDERR = `
[Parsed_volumedetect_0 @ 0x600001234567] mean_volume: -25.3 dB
[Parsed_volumedetect_0 @ 0x600001234567] max_volume: -1.2 dB
[Parsed_volumedetect_0 @ 0x600001234567] histogram_1db: 234
`

const SILENCE_STDERR = `
[silencedetect @ 0x600001234567] silence_start: 0
[silencedetect @ 0x600001234567] silence_end: 3.1 | silence_duration: 3.1
`

describe('ffAudioAnalyze', () => {
  it('builds correct args for loudness mode', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: LOUDNORM_STDERR }))

    await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-af')
    expect(args).toContain('loudnorm=print_format=json')
    expect(args).toContain('-f')
    expect(args).toContain('null')
    expect(args).toContain('-map')
    expect(args).toContain('0:a:0')

    vi.restoreAllMocks()
  })

  it('builds correct args for volume mode', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: VOLUME_STDERR }))

    await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'volume' })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('volumedetect')

    vi.restoreAllMocks()
  })

  it('builds correct args for silence mode with custom params', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: SILENCE_STDERR }))

    await ffAudioAnalyze({
      file: '/tmp/test.mkv',
      mode: 'silence',
      stream: 1,
      silence_threshold: '-40dB',
      silence_duration: 5
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('0:a:1')
    expect(args).toContain('silencedetect=noise=-40dB:d=5')

    vi.restoreAllMocks()
  })

  it('returns parsed loudness result', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: LOUDNORM_STDERR }))

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })
    const text = result.content[0].text

    expect(text).toContain('Audio[0] loudness:')
    expect(text).toContain('-24.1 LUFS')
    expect(text).toContain('-1.8 dBTP')

    vi.restoreAllMocks()
  })

  it('returns parsed volume result', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: VOLUME_STDERR }))

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'volume' })
    const text = result.content[0].text

    expect(text).toContain('Audio[0] volume:')
    expect(text).toContain('Mean: -25.3 dB')
    expect(text).toContain('Peak: -1.2 dB')

    vi.restoreAllMocks()
  })

  it('returns parsed silence result', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: SILENCE_STDERR }))

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'silence' })
    const text = result.content[0].text

    expect(text).toContain('Audio[0] silence segments')
    expect(text).toContain('00:00:00 — 00:00:03')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await ffAudioAnalyze({ file: '', mode: 'loudness' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'Stream not found' })
    )

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('Stream not found')

    vi.restoreAllMocks()
  })

  it('returns error when loudnorm output cannot be parsed', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: 'no json here' }))

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('could not parse')

    vi.restoreAllMocks()
  })

  it('output stays under 500 bytes for loudness', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: LOUDNORM_STDERR }))

    const result = await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })
    expect(result.content[0].text.length).toBeLessThan(500)

    vi.restoreAllMocks()
  })

  it('excludes video with -vn flag', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stderr: LOUDNORM_STDERR }))

    await ffAudioAnalyze({ file: '/tmp/test.mkv', mode: 'loudness' })
    expect(spy.mock.calls[0]![1].args).toContain('-vn')

    vi.restoreAllMocks()
  })
})
