import { describe, expect, it, vi } from 'vitest'
import { ffProbe } from '../../src/tools/ff-probe.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const MOCK_FFPROBE_OUTPUT = JSON.stringify({
  format: {
    filename: '/tmp/test.mkv',
    format_name: 'matroska,webm',
    format_long_name: 'Matroska / WebM',
    duration: '120.5',
    size: '1048576',
    bit_rate: '69589'
  },
  streams: [
    {
      index: 0,
      codec_name: 'h264',
      codec_type: 'video',
      profile: 'High',
      width: 1920,
      height: 1080,
      pix_fmt: 'yuv420p',
      r_frame_rate: '24/1',
      avg_frame_rate: '24/1',
      bit_rate: '50000',
      disposition: { default: 1, forced: 0 }
    },
    {
      index: 1,
      codec_name: 'aac',
      codec_type: 'audio',
      channels: 2,
      channel_layout: 'stereo',
      sample_rate: '48000',
      bit_rate: '128000',
      tags: { language: 'eng' },
      disposition: { default: 1, forced: 0 }
    }
  ]
})

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: MOCK_FFPROBE_OUTPUT,
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 50,
  ...overrides
})

describe('ffProbe', () => {
  it('returns formatted probe output', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffProbe({ file: '/tmp/test.mkv' })
    const text = result.content[0].text

    expect(text).toContain('File: test.mkv')
    expect(text).toContain('Container: matroska,webm')
    expect(text).toContain('H264')
    expect(text).toContain('1920x1080')
    expect(text).toContain('AAC')

    vi.restoreAllMocks()
  })

  it('passes correct args to ffprobe', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffProbe({ file: '/tmp/test.mkv', sections: ['format', 'streams', 'chapters'] })

    expect(spy).toHaveBeenCalledWith('ffprobe', {
      args: [
        '-v',
        'quiet',
        '-print_format',
        'json',
        '-show_format',
        '-show_streams',
        '-show_chapters',
        '/tmp/test.mkv'
      ],
      timeoutMs: 30_000
    })

    vi.restoreAllMocks()
  })

  it('passes stream type filter', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffProbe({ file: '/tmp/test.mkv', stream_type: 'audio' })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-select_streams')
    expect(args).toContain('a')

    vi.restoreAllMocks()
  })

  it('returns error when file param is missing', async () => {
    const result = await ffProbe({ file: '' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('file parameter is required')
  })

  it('returns error on invalid section', async () => {
    const result = await ffProbe({ file: '/tmp/test.mkv', sections: ['bogus'] })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('unknown section')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await ffProbe({ file: '/tmp/test.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'No such file or directory' })
    )

    const result = await ffProbe({ file: '/tmp/missing.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('exit 1')
    expect(result.content[0].text).toContain('No such file')

    vi.restoreAllMocks()
  })

  it('returns error on invalid JSON', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stdout: 'not json' }))

    const result = await ffProbe({ file: '/tmp/test.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('invalid JSON')

    vi.restoreAllMocks()
  })

  it('output stays under 500 bytes for typical file', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffProbe({ file: '/tmp/test.mkv' })
    expect(result.content[0].text.length).toBeLessThan(500)

    vi.restoreAllMocks()
  })
})
