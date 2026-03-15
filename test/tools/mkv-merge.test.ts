import { describe, expect, it, vi } from 'vitest'
import { mkvMerge } from '../../src/tools/mkv-merge.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: 'Progress: 100%\n',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 47_000,
  ...overrides
})

describe('mkvMerge', () => {
  it('builds correct args for basic merge', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvMerge({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })

    const args = spy.mock.calls[0]![1].args
    expect(args[0]).toBe('-o')
    expect(args[1]).toBe('/tmp/out.mkv')
    expect(args[args.length - 1]).toBe('/tmp/in.mkv')

    vi.restoreAllMocks()
  })

  it('passes track selection', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvMerge({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      video_tracks: '0',
      audio_tracks: '1,2',
      subtitle_tracks: '!3'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-d')
    expect(args).toContain('0')
    expect(args).toContain('-a')
    expect(args).toContain('1,2')
    expect(args).toContain('-s')
    expect(args).toContain('!3')

    vi.restoreAllMocks()
  })

  it('passes track properties', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvMerge({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      track_properties: [
        { track: 1, language: 'eng', name: 'English', default: true },
        { track: 2, forced: true, hearing_impaired: true }
      ]
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('--language')
    expect(args).toContain('1:eng')
    expect(args).toContain('--track-name')
    expect(args).toContain('1:English')
    expect(args).toContain('--default-track-flag')
    expect(args).toContain('1:1')
    expect(args).toContain('--forced-display-flag')
    expect(args).toContain('2:1')
    expect(args).toContain('--hearing-impaired-flag')
    expect(args).toContain('2:1')

    vi.restoreAllMocks()
  })

  it('passes drop flags', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvMerge({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      no_attachments: true,
      no_chapters: true
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-M')
    expect(args).toContain('--no-chapters')

    vi.restoreAllMocks()
  })

  it('passes title and track order', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvMerge({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      title: 'My Movie',
      track_order: '0:0,0:2,0:1'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('--title')
    expect(args).toContain('My Movie')
    expect(args).toContain('--track-order')
    expect(args).toContain('0:0,0:2,0:1')

    vi.restoreAllMocks()
  })

  it('treats exit 1 as success (warnings)', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ exitCode: 1 }))

    const result = await mkvMerge({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('OK')

    vi.restoreAllMocks()
  })

  it('treats exit 2 as error', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 2, stdout: 'Error: The file could not be opened' })
    )

    const result = await mkvMerge({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')

    vi.restoreAllMocks()
  })

  it('returns error on missing input', async () => {
    const result = await mkvMerge({ input: '', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on missing output', async () => {
    const result = await mkvMerge({ input: '/tmp/in.mkv', output: '' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await mkvMerge({ input: '/tmp/in.mkv', output: '/tmp/out.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('passes extra flags', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvMerge({
      input: '/tmp/in.mkv',
      output: '/tmp/out.mkv',
      extra: ['--no-global-tags', '--disable-track-statistics-tags']
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('--no-global-tags')
    expect(args).toContain('--disable-track-statistics-tags')

    vi.restoreAllMocks()
  })
})
