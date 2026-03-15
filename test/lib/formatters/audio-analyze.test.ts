import { describe, expect, it } from 'vitest'
import {
  formatLoudnorm,
  formatSilencedetect,
  formatVolumedetect,
  parseLoudnorm,
  parseSilencedetect,
  parseVolumedetect
} from '../../../src/lib/formatters/audio-analyze.js'

describe('parseLoudnorm', () => {
  const STDERR = `
[Parsed_loudnorm_0 @ 0x600001234567]
{
	"input_i" : "-24.1",
	"input_tp" : "-1.8",
	"input_lra" : "7.2",
	"input_thresh" : "-34.2",
	"target_offset" : "8.1"
}
`

  it('parses loudnorm JSON from stderr', () => {
    const result = parseLoudnorm(STDERR)
    expect(result).toEqual({
      inputI: '-24.1',
      inputTp: '-1.8',
      inputLra: '7.2',
      inputThresh: '-34.2',
      targetOffset: '8.1'
    })
  })

  it('returns null for missing JSON', () => {
    expect(parseLoudnorm('no json here')).toBeNull()
  })

  it('returns null for invalid JSON', () => {
    expect(parseLoudnorm('{ broken json')).toBeNull()
  })
})

describe('formatLoudnorm', () => {
  it('formats loudness result', () => {
    const result = formatLoudnorm(0, {
      inputI: '-24.1',
      inputTp: '-1.8',
      inputLra: '7.2',
      inputThresh: '-34.2',
      targetOffset: '8.1'
    })
    expect(result).toContain('Audio[0] loudness:')
    expect(result).toContain('Integrated: -24.1 LUFS')
    expect(result).toContain('True peak:  -1.8 dBTP')
    expect(result).toContain('LRA:        7.2 LU')
    expect(result).toContain('Threshold:  -34.2 LUFS')
    expect(result).toContain('Offset:     8.1 LU')
  })

  it('stays under 300 bytes', () => {
    const result = formatLoudnorm(0, {
      inputI: '-24.1',
      inputTp: '-1.8',
      inputLra: '7.2',
      inputThresh: '-34.2',
      targetOffset: '8.1'
    })
    expect(result.length).toBeLessThan(300)
  })
})

describe('parseVolumedetect', () => {
  const STDERR = `
[Parsed_volumedetect_0 @ 0x600001234567] mean_volume: -25.3 dB
[Parsed_volumedetect_0 @ 0x600001234567] max_volume: -1.2 dB
[Parsed_volumedetect_0 @ 0x600001234567] histogram_1db: 234
[Parsed_volumedetect_0 @ 0x600001234567] histogram_2db: 1456
[Parsed_volumedetect_0 @ 0x600001234567] histogram_3db: 5678
[Parsed_volumedetect_0 @ 0x600001234567] histogram_4db: 12345
`

  it('parses volume stats', () => {
    const result = parseVolumedetect(STDERR)
    expect(result).not.toBeNull()
    expect(result!.meanVolume).toBe('-25.3')
    expect(result!.maxVolume).toBe('-1.2')
    expect(result!.histogram).toHaveLength(3) // top 3
  })

  it('returns null for missing data', () => {
    expect(parseVolumedetect('no volume data')).toBeNull()
  })
})

describe('formatVolumedetect', () => {
  it('formats volume result', () => {
    const result = formatVolumedetect(1, {
      meanVolume: '-25.3',
      maxVolume: '-1.2',
      histogram: ['  1 dB: 234 samples', '  2 dB: 1456 samples']
    })
    expect(result).toContain('Audio[1] volume:')
    expect(result).toContain('Mean: -25.3 dB')
    expect(result).toContain('Peak: -1.2 dB')
    expect(result).toContain('Histogram:')
  })

  it('omits histogram when empty', () => {
    const result = formatVolumedetect(0, {
      meanVolume: '-25.3',
      maxVolume: '-1.2',
      histogram: []
    })
    expect(result).not.toContain('Histogram')
  })
})

describe('parseSilencedetect', () => {
  const STDERR = `
[silencedetect @ 0x600001234567] silence_start: 0
[silencedetect @ 0x600001234567] silence_end: 3.1 | silence_duration: 3.1
[silencedetect @ 0x600001234567] silence_start: 2712.5
[silencedetect @ 0x600001234567] silence_end: 2715.3 | silence_duration: 2.8
[silencedetect @ 0x600001234567] silence_start: 6121
[silencedetect @ 0x600001234567] silence_end: 6128.2 | silence_duration: 7.2
`

  it('parses silence segments', () => {
    const result = parseSilencedetect(STDERR)
    expect(result).toHaveLength(3)
    expect(result[0]).toEqual({ start: '00:00:00', end: '00:00:03', duration: '3.1s' })
    expect(result[1]).toEqual({ start: '00:45:12', end: '00:45:15', duration: '2.8s' })
    expect(result[2]).toEqual({ start: '01:42:01', end: '01:42:08', duration: '7.2s' })
  })

  it('returns empty array for no silence', () => {
    expect(parseSilencedetect('no silence')).toEqual([])
  })
})

describe('formatSilencedetect', () => {
  it('formats silence segments', () => {
    const segments = [
      { start: '00:00:00', end: '00:00:03', duration: '3.1s' },
      { start: '00:45:12', end: '00:45:15', duration: '2.8s' }
    ]
    const result = formatSilencedetect(0, segments, '-50dB', 2)
    expect(result).toContain('Audio[0] silence segments')
    expect(result).toContain('00:00:00 — 00:00:03 (3.1s)')
    expect(result).toContain('Total: 2 segments, 5.9s')
  })

  it('formats no-silence case', () => {
    const result = formatSilencedetect(0, [], '-50dB', 2)
    expect(result).toContain('none detected')
  })

  it('truncates many segments', () => {
    const segments = Array.from({ length: 25 }, (_, i) => ({
      start: `00:${String(i).padStart(2, '0')}:00`,
      end: `00:${String(i).padStart(2, '0')}:05`,
      duration: '5.0s'
    }))
    const result = formatSilencedetect(0, segments, '-50dB', 2)
    expect(result).toContain('... and 5 more')
    expect(result).toContain('Total: 25 segments')
  })
})
