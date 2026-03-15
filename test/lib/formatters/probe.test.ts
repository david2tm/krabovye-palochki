import { describe, expect, it } from 'vitest'
import { formatProbe } from '../../../src/lib/formatters/probe.js'
import type { FFProbeOutput } from '../../../src/lib/types.js'

const makeProbeData = (overrides?: Partial<FFProbeOutput>): FFProbeOutput => ({
  format: {
    filename: '/media/movies/movie.mkv',
    format_name: 'matroska,webm',
    format_long_name: 'Matroska / WebM',
    duration: '6120.5',
    size: '4509715660',
    bit_rate: '5893271'
  },
  streams: [
    {
      index: 0,
      codec_name: 'hevc',
      codec_type: 'video',
      profile: 'Main 10',
      width: 1920,
      height: 1080,
      pix_fmt: 'yuv420p10le',
      r_frame_rate: '24000/1001',
      avg_frame_rate: '24000/1001',
      bit_rate: '5000000',
      disposition: { default: 1, forced: 0 }
    },
    {
      index: 1,
      codec_name: 'dts',
      codec_type: 'audio',
      channels: 6,
      channel_layout: '5.1',
      sample_rate: '48000',
      bit_rate: '768000',
      tags: { language: 'rus' },
      disposition: { default: 1, forced: 0 }
    },
    {
      index: 2,
      codec_name: 'ac3',
      codec_type: 'audio',
      channels: 2,
      channel_layout: 'stereo',
      sample_rate: '48000',
      bit_rate: '192000',
      tags: { language: 'eng' },
      disposition: { default: 0, forced: 0 }
    },
    {
      index: 3,
      codec_name: 'subrip',
      codec_type: 'subtitle',
      tags: { language: 'rus' },
      disposition: { default: 1, forced: 0 }
    },
    {
      index: 4,
      codec_name: 'subrip',
      codec_type: 'subtitle',
      tags: { language: 'eng' },
      disposition: { default: 0, forced: 0 }
    }
  ],
  ...overrides
})

describe('formatProbe', () => {
  it('formats a typical movie file', () => {
    const result = formatProbe(makeProbeData())

    expect(result).toContain('File: movie.mkv')
    expect(result).toContain('4.20 GB')
    expect(result).toContain('01:42:00')
    expect(result).toContain('Container: matroska,webm')
    expect(result).toContain('[0] HEVC Main 10 1920x1080')
    expect(result).toContain('23.976fps')
    expect(result).toContain('[1] DTS 5.1 48kHz 768 kbps "rus" (default)')
    expect(result).toContain('[2] AC3 stereo 48kHz 192 kbps "eng"')
    expect(result).toContain('[3] subrip "rus" (default)')
    expect(result).toContain('[4] subrip "eng"')
  })

  it('stays under 500 bytes for a typical file', () => {
    const result = formatProbe(makeProbeData())
    expect(result.length).toBeLessThan(500)
  })

  it('filters by stream type', () => {
    const result = formatProbe(makeProbeData(), 'audio')

    expect(result).toContain('Audio:')
    expect(result).not.toContain('Video:')
    expect(result).not.toContain('Subtitles:')
  })

  it('handles file with no audio', () => {
    const data = makeProbeData({
      streams: [makeProbeData().streams[0]!]
    })
    const result = formatProbe(data)

    expect(result).toContain('Video:')
    expect(result).not.toContain('Audio:')
    expect(result).not.toContain('Subtitles:')
  })

  it('formats chapters when <= 5', () => {
    const data = makeProbeData({
      chapters: [
        {
          id: 1,
          time_base: '1/1000',
          start: 0,
          start_time: '0',
          end: 300,
          end_time: '300',
          tags: { title: 'Intro' }
        },
        {
          id: 2,
          time_base: '1/1000',
          start: 300,
          start_time: '300',
          end: 900,
          end_time: '900',
          tags: { title: 'Act 1' }
        }
      ]
    })
    const result = formatProbe(data)

    expect(result).toContain('Chapters: 2')
    expect(result).toContain('00:00:00 Intro')
    expect(result).toContain('00:05:00 Act 1')
  })

  it('shows only count for many chapters', () => {
    const chapters = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      time_base: '1/1000',
      start: i * 300,
      start_time: String(i * 300),
      end: (i + 1) * 300,
      end_time: String((i + 1) * 300),
      tags: { title: `Chapter ${i + 1}` }
    }))
    const data = makeProbeData({ chapters })
    const result = formatProbe(data)

    expect(result).toContain('Chapters: 20')
    // Should NOT list individual chapters
    expect(result).not.toContain('Chapter 1')
  })

  it('handles missing bitrate gracefully', () => {
    const data = makeProbeData({
      streams: [
        {
          index: 0,
          codec_name: 'h264',
          codec_type: 'video',
          width: 1280,
          height: 720,
          r_frame_rate: '30/1',
          avg_frame_rate: '30/1',
          disposition: { default: 1, forced: 0 }
        }
      ]
    })
    const result = formatProbe(data)
    expect(result).toContain('[0] H264 1280x720 30fps')
    expect(result).not.toContain('kbps')
  })

  it('handles channels without layout', () => {
    const data = makeProbeData({
      streams: [
        {
          index: 0,
          codec_name: 'aac',
          codec_type: 'audio',
          channels: 2,
          sample_rate: '44100',
          disposition: {}
        }
      ]
    })
    const result = formatProbe(data)
    expect(result).toContain('[0] AAC 2ch 44.1kHz')
  })

  it('handles attachments', () => {
    const data = makeProbeData({
      streams: [
        ...makeProbeData().streams,
        { index: 5, codec_name: 'ttf', codec_type: 'attachment', disposition: {} },
        { index: 6, codec_name: 'ttf', codec_type: 'attachment', disposition: {} }
      ]
    })
    const result = formatProbe(data)
    expect(result).toContain('Attachments: 2')
  })

  it('shows forced flag on subtitles', () => {
    const data = makeProbeData({
      streams: [
        {
          index: 0,
          codec_name: 'subrip',
          codec_type: 'subtitle',
          tags: { language: 'eng' },
          disposition: { default: 0, forced: 1 }
        }
      ]
    })
    const result = formatProbe(data)
    expect(result).toContain('(forced)')
  })
})
