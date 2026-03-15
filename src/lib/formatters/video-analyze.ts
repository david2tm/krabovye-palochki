/**
 * Parse and format ffmpeg video analysis filter output.
 * Supports: cropdetect, idet (interlace), blackdetect.
 */

export interface CropResult {
  crop: string
  width: number
  height: number
  x: number
  y: number
}

export interface InterlaceResult {
  tff: number
  bff: number
  progressive: number
  undetermined: number
  total: number
  verdict: string
}

export interface BlackSegment {
  start: string
  end: string
  duration: string
}

/**
 * Parse cropdetect output from ffmpeg stderr.
 * Picks the most frequently reported crop=W:H:X:Y value.
 */
export const parseCropdetect = (stderr: string): CropResult | null => {
  const regex = /crop=(\d+):(\d+):(\d+):(\d+)/g
  const counts = new Map<string, number>()
  let match: RegExpExecArray | null

  while ((match = regex.exec(stderr)) !== null) {
    const key = `${match[1]}:${match[2]}:${match[3]}:${match[4]}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  if (counts.size === 0) {
    return null
  }

  let bestCrop = ''
  let bestCount = 0
  for (const [crop, count] of counts) {
    if (count > bestCount) {
      bestCrop = crop
      bestCount = count
    }
  }

  const parts = bestCrop.split(':').map(Number)
  return {
    crop: bestCrop,
    width: parts[0]!,
    height: parts[1]!,
    x: parts[2]!,
    y: parts[3]!
  }
}

export const formatCropdetect = (
  result: CropResult,
  sourceWidth?: number,
  sourceHeight?: number
): string => {
  const lines: string[] = []
  const ratio = (result.width / result.height).toFixed(2)

  let description = `${result.width}x${result.height}`
  if (
    sourceWidth &&
    sourceHeight &&
    (result.width !== sourceWidth || result.height !== sourceHeight)
  ) {
    description += ` (letterboxed in ${sourceWidth}x${sourceHeight})`
  }

  lines.push(`Detected crop: ${result.crop} — ${description}, ratio ${ratio}:1`)
  lines.push(`Suggestion: -vf crop=${result.crop}`)
  return lines.join('\n')
}

/**
 * Parse idet (interlace detection) output from ffmpeg stderr.
 */
export const parseIdet = (stderr: string): InterlaceResult | null => {
  const multiMatch = stderr.match(
    /Multi frame detection:.*?TFF:\s*(\d+)\s*BFF:\s*(\d+)\s*Progressive:\s*(\d+)\s*Undetermined:\s*(\d+)/s
  )
  const singleMatch = stderr.match(
    /Single frame detection:.*?TFF:\s*(\d+)\s*BFF:\s*(\d+)\s*Progressive:\s*(\d+)\s*Undetermined:\s*(\d+)/s
  )

  const match = multiMatch ?? singleMatch
  if (!match) {
    return null
  }

  const tff = Number(match[1])
  const bff = Number(match[2])
  const progressive = Number(match[3])
  const undetermined = Number(match[4])
  const total = tff + bff + progressive + undetermined

  let verdict = 'unknown'
  if (total > 0) {
    const progPct = (progressive / total) * 100
    const interlacedPct = ((tff + bff) / total) * 100
    if (progPct > 90) {
      verdict = 'progressive'
    } else if (interlacedPct > 50) {
      verdict = tff > bff ? 'interlaced (TFF)' : 'interlaced (BFF)'
    } else {
      verdict = 'mixed/telecine'
    }
  }

  return { tff, bff, progressive, undetermined, total, verdict }
}

export const formatIdet = (result: InterlaceResult, duration: number): string => {
  const lines: string[] = []
  const pct = (n: number) => (result.total > 0 ? `${((n / result.total) * 100).toFixed(1)}%` : '0%')

  lines.push(`Interlace detection (${duration}s analyzed):`)
  lines.push(
    `  TFF: ${pct(result.tff)}  BFF: ${pct(result.bff)}  Progressive: ${pct(result.progressive)}  Undetermined: ${pct(result.undetermined)}`
  )
  lines.push(`  Verdict: ${result.verdict}`)
  return lines.join('\n')
}

/**
 * Parse blackdetect output from ffmpeg stderr.
 */
export const parseBlackdetect = (stderr: string): BlackSegment[] => {
  const segments: BlackSegment[] = []
  const regex = /black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g
  let match: RegExpExecArray | null

  while ((match = regex.exec(stderr)) !== null) {
    segments.push({
      start: formatTimestamp(Number(match[1])),
      end: formatTimestamp(Number(match[2])),
      duration: `${Number(match[3]).toFixed(1)}s`
    })
  }

  return segments
}

export const formatBlackdetect = (
  segments: BlackSegment[],
  threshold: number,
  minDuration: number
): string => {
  if (segments.length === 0) {
    return `Black segments: none detected (>${minDuration}s, threshold ${threshold})`
  }

  const totalDuration = segments.reduce((sum, s) => sum + Number.parseFloat(s.duration), 0)

  const lines = [`Black segments (>${minDuration}s, threshold ${threshold}):`]

  const show = segments.slice(0, 20)
  for (const s of show) {
    lines.push(`  ${s.start} — ${s.end} (${s.duration})`)
  }
  if (segments.length > 20) {
    lines.push(`  ... and ${segments.length - 20} more`)
  }

  lines.push(`Total: ${segments.length} segments, ${totalDuration.toFixed(1)}s`)
  return lines.join('\n')
}

const formatTimestamp = (seconds: number): string => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
