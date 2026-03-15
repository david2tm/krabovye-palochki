import type { FFProbeChapter, FFProbeOutput, FFProbeStream } from '../types.js'
import { formatDuration, formatSize } from '../progress.js'

/**
 * Format ffprobe JSON output into a compact, token-efficient summary.
 */
export const formatProbe = (data: FFProbeOutput, streamType?: string): string => {
  const lines: string[] = []

  // File line
  const size = Number(data.format.size) || 0
  const durationUs = (Number(data.format.duration) || 0) * 1_000_000
  const name = data.format.filename.split('/').pop() ?? data.format.filename
  lines.push(
    `File: ${name} (${formatSize(size)}${durationUs > 0 ? `, ${formatDuration(durationUs)}` : ''})`
  )
  lines.push(`Container: ${data.format.format_name}`)

  const streams = streamType
    ? data.streams.filter((s) => s.codec_type === streamType)
    : data.streams

  const video = streams.filter((s) => s.codec_type === 'video')
  const audio = streams.filter((s) => s.codec_type === 'audio')
  const subs = streams.filter((s) => s.codec_type === 'subtitle')
  const attachments = streams.filter((s) => s.codec_type === 'attachment')

  if (video.length > 0) {
    lines.push('')
    lines.push('Video:')
    for (const s of video) {
      lines.push(`  ${formatVideoStream(s)}`)
    }
  }

  if (audio.length > 0) {
    lines.push('')
    lines.push('Audio:')
    for (const s of audio) {
      lines.push(`  ${formatAudioStream(s)}`)
    }
  }

  if (subs.length > 0) {
    lines.push('')
    lines.push('Subtitles:')
    for (const s of subs) {
      lines.push(`  ${formatSubtitleStream(s)}`)
    }
  }

  if (attachments.length > 0) {
    lines.push('')
    lines.push(`Attachments: ${attachments.length}`)
  }

  if (data.chapters && data.chapters.length > 0) {
    lines.push('')
    lines.push(formatChapters(data.chapters))
  }

  return lines.join('\n')
}

const formatVideoStream = (s: FFProbeStream): string => {
  const parts: string[] = [`[${s.index}]`]
  parts.push(s.codec_name.toUpperCase())
  if (s.profile) {
    parts.push(s.profile)
  }
  if (s.width && s.height) {
    parts.push(`${s.width}x${s.height}`)
  }
  const fps = parseFrameRate(s.r_frame_rate ?? s.avg_frame_rate)
  if (fps) {
    parts.push(`${fps}fps`)
  }
  if (s.pix_fmt) {
    parts.push(s.pix_fmt)
  }
  if (s.bit_rate) {
    const kbps = Math.round(Number(s.bit_rate) / 1000)
    if (kbps > 0) {
      parts.push(`${kbps.toLocaleString('en-US')} kbps`)
    }
  }
  const flags = streamFlags(s)
  if (flags) {
    parts.push(flags)
  }
  return parts.join(' ')
}

const formatAudioStream = (s: FFProbeStream): string => {
  const parts: string[] = [`[${s.index}]`]
  parts.push(s.codec_name.toUpperCase())
  if (s.channel_layout) {
    parts.push(s.channel_layout)
  } else if (s.channels) {
    parts.push(`${s.channels}ch`)
  }
  if (s.sample_rate) {
    parts.push(`${Number(s.sample_rate) / 1000}kHz`)
  }
  if (s.bit_rate) {
    const kbps = Math.round(Number(s.bit_rate) / 1000)
    if (kbps > 0) {
      parts.push(`${kbps} kbps`)
    }
  }
  const lang = s.tags?.language
  if (lang) {
    parts.push(`"${lang}"`)
  }
  const flags = streamFlags(s)
  if (flags) {
    parts.push(flags)
  }
  return parts.join(' ')
}

const formatSubtitleStream = (s: FFProbeStream): string => {
  const parts: string[] = [`[${s.index}]`]
  parts.push(s.codec_name)
  const lang = s.tags?.language
  if (lang) {
    parts.push(`"${lang}"`)
  }
  const flags = streamFlags(s)
  if (flags) {
    parts.push(flags)
  }
  return parts.join(' ')
}

const formatChapters = (chapters: FFProbeChapter[]): string => {
  if (chapters.length <= 5) {
    const lines = [`Chapters: ${chapters.length}`]
    for (const ch of chapters) {
      const title = ch.tags?.title ?? `Chapter ${ch.id}`
      const start = formatDuration(Number(ch.start_time) * 1_000_000)
      lines.push(`  ${start} ${title}`)
    }
    return lines.join('\n')
  }
  return `Chapters: ${chapters.length}`
}

const streamFlags = (s: FFProbeStream): string => {
  const flags: string[] = []
  if (s.disposition?.default) {
    flags.push('default')
  }
  if (s.disposition?.forced) {
    flags.push('forced')
  }
  return flags.length > 0 ? `(${flags.join(', ')})` : ''
}

const parseFrameRate = (rate: string | undefined): string | null => {
  if (!rate) {
    return null
  }
  const parts = rate.split('/')
  if (parts.length !== 2) {
    return null
  }
  const num = Number(parts[0])
  const den = Number(parts[1])
  if (!den || !num) {
    return null
  }
  const fps = num / den
  if (fps <= 0 || fps > 1000) {
    return null
  }
  // Use 3 decimal places for common film rates (23.976), 2 otherwise
  return fps % 1 === 0 ? String(fps) : fps.toFixed(3).replace(/0+$/, '')
}
