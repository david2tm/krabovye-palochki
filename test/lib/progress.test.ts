import { describe, expect, it } from 'vitest'
import { formatDuration, formatElapsed, formatSize, parseProgress } from '../../src/lib/progress.js'

describe('parseProgress', () => {
  it('parses a complete progress block', () => {
    const raw = [
      'frame=1200',
      'fps=48.5',
      'bitrate=5000.0kbits/s',
      'total_size=25000000',
      'out_time_us=50000000',
      'speed=2.0x',
      'progress=end',
      ''
    ].join('\n')

    const result = parseProgress(raw)
    expect(result).toEqual({
      frame: 1200,
      fps: 48.5,
      bitrate: '5000.0kbits/s',
      totalSize: 25000000,
      outTimeUs: 50000000,
      speed: '2.0x',
      progress: 'end'
    })
  })

  it('returns the last block when multiple updates exist', () => {
    const raw = [
      'frame=100',
      'fps=24.0',
      'bitrate=1000kbits/s',
      'total_size=5000000',
      'out_time_us=4000000',
      'speed=1.0x',
      'progress=continue',
      'frame=500',
      'fps=48.0',
      'bitrate=2000kbits/s',
      'total_size=20000000',
      'out_time_us=20000000',
      'speed=2.0x',
      'progress=end',
      ''
    ].join('\n')

    const result = parseProgress(raw)
    expect(result?.frame).toBe(500)
    expect(result?.progress).toBe('end')
  })

  it('returns null for empty input', () => {
    expect(parseProgress('')).toBeNull()
  })

  it('returns null for garbage input', () => {
    expect(parseProgress('just some random text\n')).toBeNull()
  })

  it('handles missing fields gracefully', () => {
    const raw = 'frame=42\nprogress=continue\n'
    const result = parseProgress(raw)
    expect(result?.frame).toBe(42)
    expect(result?.fps).toBe(0)
    expect(result?.bitrate).toBe('N/A')
    expect(result?.speed).toBe('N/A')
  })
})

describe('formatDuration', () => {
  it('formats zero', () => {
    expect(formatDuration(0)).toBe('00:00:00')
  })

  it('formats seconds', () => {
    expect(formatDuration(30_000_000)).toBe('00:00:30')
  })

  it('formats minutes and seconds', () => {
    expect(formatDuration(90_000_000)).toBe('00:01:30')
  })

  it('formats hours', () => {
    expect(formatDuration(3_661_000_000)).toBe('01:01:01')
  })
})

describe('formatSize', () => {
  it('formats bytes', () => {
    expect(formatSize(500)).toBe('500 B')
  })

  it('formats kilobytes', () => {
    expect(formatSize(1536)).toBe('1.5 KB')
  })

  it('formats megabytes', () => {
    expect(formatSize(10 * 1024 * 1024)).toBe('10.0 MB')
  })

  it('formats gigabytes', () => {
    expect(formatSize(4.2 * 1024 * 1024 * 1024)).toBe('4.20 GB')
  })
})

describe('formatElapsed', () => {
  it('formats seconds', () => {
    expect(formatElapsed(45_000)).toBe('45s')
  })

  it('formats minutes', () => {
    expect(formatElapsed(150_000)).toBe('2m30s')
  })

  it('formats exact minutes without trailing seconds', () => {
    expect(formatElapsed(120_000)).toBe('2m')
  })

  it('formats hours', () => {
    expect(formatElapsed(3_720_000)).toBe('1h02m')
  })

  it('formats exact hours', () => {
    expect(formatElapsed(3_600_000)).toBe('1h')
  })
})
