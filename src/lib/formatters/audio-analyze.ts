/**
 * Parse and format ffmpeg audio analysis filter output.
 * Supports: loudnorm (LUFS), volumedetect, silencedetect.
 */

export interface LoudnessResult {
  inputI: string
  inputTp: string
  inputLra: string
  inputThresh: string
  targetOffset: string
}

export interface VolumeResult {
  meanVolume: string
  maxVolume: string
  histogram: string[]
}

export interface SilenceSegment {
  start: string
  end: string
  duration: string
}

/**
 * Parse loudnorm JSON from ffmpeg stderr.
 * ffmpeg prints it as a JSON block embedded in stderr output.
 */
export const parseLoudnorm = (stderr: string): LoudnessResult | null => {
  // loudnorm outputs a JSON block in stderr between { and }
  const jsonMatch = stderr.match(/\{[^{}]*"input_i"\s*:\s*"[^"]*"[^{}]*\}/s)
  if (!jsonMatch) {
    return null
  }

  try {
    const data = JSON.parse(jsonMatch[0]) as Record<string, string>
    return {
      inputI: data['input_i'] ?? 'N/A',
      inputTp: data['input_tp'] ?? 'N/A',
      inputLra: data['input_lra'] ?? 'N/A',
      inputThresh: data['input_thresh'] ?? 'N/A',
      targetOffset: data['target_offset'] ?? 'N/A'
    }
  } catch {
    return null
  }
}

export const formatLoudnorm = (stream: number, result: LoudnessResult): string => {
  const lines = [
    `Audio[${stream}] loudness:`,
    `  Integrated: ${result.inputI} LUFS`,
    `  True peak:  ${result.inputTp} dBTP`,
    `  LRA:        ${result.inputLra} LU`,
    `  Threshold:  ${result.inputThresh} LUFS`,
    `  Offset:     ${result.targetOffset} LU`
  ]
  return lines.join('\n')
}

/**
 * Parse volumedetect output from ffmpeg stderr.
 */
export const parseVolumedetect = (stderr: string): VolumeResult | null => {
  const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/)
  const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/)

  if (!meanMatch || !maxMatch) {
    return null
  }

  // Extract histogram entries (top 3 most common)
  const histLines: string[] = []
  const histRegex = /histogram_(\d+)db:\s*(\d+)/g
  let histMatch: RegExpExecArray | null
  while ((histMatch = histRegex.exec(stderr)) !== null && histLines.length < 3) {
    histLines.push(`  ${histMatch[1]} dB: ${histMatch[2]} samples`)
  }

  return {
    meanVolume: meanMatch[1]!,
    maxVolume: maxMatch[1]!,
    histogram: histLines
  }
}

export const formatVolumedetect = (stream: number, result: VolumeResult): string => {
  const lines = [
    `Audio[${stream}] volume:`,
    `  Mean: ${result.meanVolume} dB`,
    `  Peak: ${result.maxVolume} dB`
  ]
  if (result.histogram.length > 0) {
    lines.push('  Histogram:')
    lines.push(...result.histogram)
  }
  return lines.join('\n')
}

/**
 * Parse silencedetect output from ffmpeg stderr.
 */
export const parseSilencedetect = (stderr: string): SilenceSegment[] => {
  const segments: SilenceSegment[] = []
  const regex =
    /silence_start:\s*([\d.]+)[\s\S]*?silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/g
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

export const formatSilencedetect = (
  stream: number,
  segments: SilenceSegment[],
  threshold: string,
  minDuration: number
): string => {
  if (segments.length === 0) {
    return `Audio[${stream}] silence: none detected (>${minDuration}s, <${threshold})`
  }

  const totalDuration = segments.reduce((sum, s) => sum + Number.parseFloat(s.duration), 0)

  const lines = [`Audio[${stream}] silence segments (>${minDuration}s, <${threshold}):`]

  // Show up to 20 segments inline, summarize if more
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
