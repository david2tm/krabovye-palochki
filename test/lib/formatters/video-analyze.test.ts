import { describe, expect, it } from 'vitest'
import {
  formatBlackdetect,
  formatCropdetect,
  formatIdet,
  parseBlackdetect,
  parseCropdetect,
  parseIdet
} from '../../../src/lib/formatters/video-analyze.js'

describe('parseCropdetect', () => {
  it('picks most frequent crop value', () => {
    const stderr = [
      '[Parsed_cropdetect_0] crop=1920:800:0:140',
      '[Parsed_cropdetect_0] crop=1920:800:0:140',
      '[Parsed_cropdetect_0] crop=1920:800:0:140',
      '[Parsed_cropdetect_0] crop=1920:804:0:138',
      '[Parsed_cropdetect_0] crop=1920:1080:0:0'
    ].join('\n')

    const result = parseCropdetect(stderr)
    expect(result).not.toBeNull()
    expect(result!.crop).toBe('1920:800:0:140')
    expect(result!.width).toBe(1920)
    expect(result!.height).toBe(800)
  })

  it('returns null for no crop lines', () => {
    expect(parseCropdetect('no crop data')).toBeNull()
  })
})

describe('formatCropdetect', () => {
  it('formats crop result', () => {
    const result = formatCropdetect(
      { crop: '1920:800:0:140', width: 1920, height: 800, x: 0, y: 140 },
      1920,
      1080
    )
    expect(result).toContain('Detected crop: 1920:800:0:140')
    expect(result).toContain('letterboxed in 1920x1080')
    expect(result).toContain('2.40:1')
    expect(result).toContain('Suggestion: -vf crop=1920:800:0:140')
  })

  it('omits letterbox note when dimensions match', () => {
    const result = formatCropdetect(
      { crop: '1920:1080:0:0', width: 1920, height: 1080, x: 0, y: 0 },
      1920,
      1080
    )
    expect(result).not.toContain('letterboxed')
  })

  it('stays under 200 bytes', () => {
    const result = formatCropdetect(
      { crop: '1920:800:0:140', width: 1920, height: 800, x: 0, y: 140 },
      1920,
      1080
    )
    expect(result.length).toBeLessThan(200)
  })
})

describe('parseIdet', () => {
  const STDERR_PROGRESSIVE = `
[Parsed_idet_0 @ 0x600001] Repeated Fields: Neither:  2400 Top:     0 Bottom:     0
[Parsed_idet_0 @ 0x600001] Single frame detection: TFF:     5 BFF:     3 Progressive:  2380 Undetermined:    12
[Parsed_idet_0 @ 0x600001] Multi frame detection: TFF:     2 BFF:     1 Progressive:  2385 Undetermined:    12
`

  const STDERR_INTERLACED = `
[Parsed_idet_0 @ 0x600001] Single frame detection: TFF:  1800 BFF:    50 Progressive:   100 Undetermined:    50
[Parsed_idet_0 @ 0x600001] Multi frame detection: TFF:  1850 BFF:    30 Progressive:    70 Undetermined:    50
`

  it('parses progressive content', () => {
    const result = parseIdet(STDERR_PROGRESSIVE)
    expect(result).not.toBeNull()
    expect(result!.verdict).toBe('progressive')
    expect(result!.progressive).toBe(2385)
  })

  it('parses interlaced content', () => {
    const result = parseIdet(STDERR_INTERLACED)
    expect(result).not.toBeNull()
    expect(result!.verdict).toBe('interlaced (TFF)')
  })

  it('prefers multi-frame over single-frame', () => {
    const result = parseIdet(STDERR_PROGRESSIVE)
    // Multi frame has progressive=2385, single has 2380
    expect(result!.progressive).toBe(2385)
  })

  it('returns null for no idet data', () => {
    expect(parseIdet('no idet output')).toBeNull()
  })
})

describe('formatIdet', () => {
  it('formats interlace result', () => {
    const result = formatIdet(
      { tff: 5, bff: 3, progressive: 2380, undetermined: 12, total: 2400, verdict: 'progressive' },
      120
    )
    expect(result).toContain('Interlace detection (120s analyzed)')
    expect(result).toContain('Progressive: 99.2%')
    expect(result).toContain('Verdict: progressive')
  })

  it('stays under 300 bytes', () => {
    const result = formatIdet(
      { tff: 5, bff: 3, progressive: 2380, undetermined: 12, total: 2400, verdict: 'progressive' },
      120
    )
    expect(result.length).toBeLessThan(300)
  })
})

describe('parseBlackdetect', () => {
  const STDERR = `
[blackdetect @ 0x600001] black_start:0 black_end:3.5 black_duration:3.5
[blackdetect @ 0x600001] black_start:3600 black_end:3605.2 black_duration:5.2
`

  it('parses black segments', () => {
    const result = parseBlackdetect(STDERR)
    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ start: '00:00:00', end: '00:00:03', duration: '3.5s' })
    expect(result[1]).toEqual({ start: '01:00:00', end: '01:00:05', duration: '5.2s' })
  })

  it('returns empty array for no black', () => {
    expect(parseBlackdetect('no black')).toEqual([])
  })
})

describe('formatBlackdetect', () => {
  it('formats black segments', () => {
    const segments = [
      { start: '00:00:00', end: '00:00:03', duration: '3.5s' },
      { start: '01:00:00', end: '01:00:05', duration: '5.2s' }
    ]
    const result = formatBlackdetect(segments, 0.1, 2)
    expect(result).toContain('Black segments')
    expect(result).toContain('00:00:00 — 00:00:03 (3.5s)')
    expect(result).toContain('Total: 2 segments, 8.7s')
  })

  it('formats no-black case', () => {
    const result = formatBlackdetect([], 0.1, 2)
    expect(result).toContain('none detected')
  })

  it('truncates many segments', () => {
    const segments = Array.from({ length: 25 }, (_, i) => ({
      start: `00:${String(i).padStart(2, '0')}:00`,
      end: `00:${String(i).padStart(2, '0')}:05`,
      duration: '5.0s'
    }))
    const result = formatBlackdetect(segments, 0.1, 2)
    expect(result).toContain('... and 5 more')
    expect(result).toContain('Total: 25 segments')
  })
})
