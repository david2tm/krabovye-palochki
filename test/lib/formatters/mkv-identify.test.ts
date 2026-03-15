import { describe, expect, it } from 'vitest'
import { formatMkvIdentify } from '../../../src/lib/formatters/mkv-identify.js'
import type { MkvIdentifyOutput } from '../../../src/lib/formatters/mkv-identify.js'

const makeData = (overrides?: Partial<MkvIdentifyOutput>): MkvIdentifyOutput => ({
  container: {
    type: 'Matroska',
    properties: {
      duration: 6120500000000, // nanoseconds
      title: 'Test Movie'
    }
  },
  tracks: [
    {
      id: 0,
      type: 'video',
      codec: 'HEVC/H.265',
      properties: {
        pixel_dimensions: '1920x1080',
        default_track: true
      }
    },
    {
      id: 1,
      type: 'audio',
      codec: 'DTS-HD Master Audio',
      properties: {
        audio_channels: 6,
        audio_sampling_frequency: 48000,
        language_ietf: 'ru',
        language: 'rus',
        track_name: 'Russian',
        default_track: true
      }
    },
    {
      id: 2,
      type: 'audio',
      codec: 'AC-3',
      properties: {
        audio_channels: 2,
        audio_sampling_frequency: 48000,
        language_ietf: 'en',
        language: 'eng',
        default_track: false
      }
    },
    {
      id: 3,
      type: 'subtitles',
      codec: 'SubRip/SRT',
      properties: {
        language_ietf: 'ru',
        language: 'rus',
        default_track: true,
        forced_track: true
      }
    },
    {
      id: 4,
      type: 'subtitles',
      codec: 'SubRip/SRT',
      properties: {
        language_ietf: 'en',
        language: 'eng',
        default_track: false,
        forced_track: false
      }
    }
  ],
  attachments: [
    { id: 1, file_name: 'font1.ttf', content_type: 'font/sfnt', size: 50000 },
    { id: 2, file_name: 'font2.ttf', content_type: 'font/sfnt', size: 60000 }
  ],
  chapters: [{ num_entries: 12 }],
  ...overrides
})

describe('formatMkvIdentify', () => {
  it('formats a typical movie file', () => {
    const result = formatMkvIdentify(makeData(), 4509715660)

    expect(result).toContain('Container: Matroska')
    expect(result).toContain('4.20 GB')
    expect(result).toContain('01:42:00')
    expect(result).toContain('Title: Test Movie')
    expect(result).toContain('[0] HEVC/H.265 1920x1080 (default)')
    expect(result).toContain('[1] DTS-HD Master Audio 5.1 48kHz "ru" [Russian] (default)')
    expect(result).toContain('[2] AC-3 stereo 48kHz "en"')
    expect(result).toContain('[3] SubRip/SRT "ru" (default, forced)')
    expect(result).toContain('[4] SubRip/SRT "en"')
    expect(result).toContain('Attachments: 2')
    expect(result).toContain('Chapters: 12')
  })

  it('stays under 500 bytes for typical file', () => {
    const result = formatMkvIdentify(makeData(), 4509715660)
    expect(result.length).toBeLessThan(500)
  })

  it('prefers IETF language over legacy', () => {
    const result = formatMkvIdentify(makeData())
    expect(result).toContain('"ru"')
    expect(result).not.toContain('"rus"')
  })

  it('handles missing tracks', () => {
    const result = formatMkvIdentify(makeData({ tracks: [] }))
    expect(result).toContain('Container: Matroska')
    expect(result).not.toContain('Video:')
    expect(result).not.toContain('Audio:')
  })

  it('handles missing container info', () => {
    const result = formatMkvIdentify(makeData({ container: undefined }))
    expect(result).toContain('Container: Matroska')
  })

  it('shows accessibility flags', () => {
    const data = makeData({
      tracks: [
        {
          id: 0,
          type: 'audio',
          codec: 'AAC',
          properties: {
            audio_channels: 2,
            audio_sampling_frequency: 48000,
            hearing_impaired_flag: true,
            language: 'eng'
          }
        },
        {
          id: 1,
          type: 'audio',
          codec: 'AAC',
          properties: {
            audio_channels: 2,
            audio_sampling_frequency: 48000,
            commentary_flag: true,
            language: 'eng'
          }
        }
      ]
    })
    const result = formatMkvIdentify(data)
    expect(result).toContain('(HI)')
    expect(result).toContain('(commentary)')
  })

  it('omits chapters/attachments when absent', () => {
    const result = formatMkvIdentify(makeData({ attachments: [], chapters: [] }))
    expect(result).not.toContain('Attachments')
    expect(result).not.toContain('Chapters')
  })

  it('handles file without size', () => {
    const result = formatMkvIdentify(makeData())
    expect(result).toContain('Container: Matroska')
    // No size in output
    expect(result).not.toContain('GB')
  })
})
