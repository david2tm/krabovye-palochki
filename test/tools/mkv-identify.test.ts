import { describe, expect, it, vi } from 'vitest'
import { mkvIdentify } from '../../src/tools/mkv-identify.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const MOCK_JSON = JSON.stringify({
  container: {
    type: 'Matroska',
    properties: { duration: 120000000000 }
  },
  tracks: [
    {
      id: 0,
      type: 'video',
      codec: 'H.264',
      properties: { pixel_dimensions: '1920x1080', default_track: true }
    },
    {
      id: 1,
      type: 'audio',
      codec: 'AAC',
      properties: {
        audio_channels: 2,
        audio_sampling_frequency: 48000,
        language: 'eng',
        default_track: true
      }
    }
  ]
})

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: MOCK_JSON,
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 50,
  ...overrides
})

describe('mkvIdentify', () => {
  it('passes correct args to mkvmerge', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvIdentify({ file: '/tmp/test.mkv' })

    expect(spy).toHaveBeenCalledWith('mkvmerge', {
      args: ['-J', '/tmp/test.mkv'],
      timeoutMs: 30_000
    })

    vi.restoreAllMocks()
  })

  it('returns formatted output', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await mkvIdentify({ file: '/tmp/test.mkv' })
    const text = result.content[0].text

    expect(text).toContain('Container: Matroska')
    expect(text).toContain('H.264')
    expect(text).toContain('AAC')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await mkvIdentify({ file: '' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await mkvIdentify({ file: '/tmp/test.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ exitCode: 2, stderr: 'File not found' }))

    const result = await mkvIdentify({ file: '/tmp/missing.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('File not found')

    vi.restoreAllMocks()
  })

  it('returns error on invalid JSON', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ stdout: 'not json' }))

    const result = await mkvIdentify({ file: '/tmp/test.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('invalid JSON')

    vi.restoreAllMocks()
  })

  it('output stays under 500 bytes', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await mkvIdentify({ file: '/tmp/test.mkv' })
    expect(result.content[0].text.length).toBeLessThan(500)

    vi.restoreAllMocks()
  })
})
