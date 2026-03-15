import { formatDuration, formatSize } from '../progress.js'

/**
 * mkvmerge -J output types — only the fields we use.
 */
export interface MkvIdentifyOutput {
  container?: {
    type?: string
    properties?: {
      duration?: number // nanoseconds
      title?: string
      segment_uid?: string
    }
  }
  tracks?: MkvTrack[]
  attachments?: MkvAttachment[]
  chapters?: MkvChapter[]
  global_tags?: MkvTag[]
  track_tags?: MkvTag[]
}

export interface MkvTrack {
  id: number
  type: 'video' | 'audio' | 'subtitles' | 'buttons'
  codec: string
  properties?: {
    track_name?: string
    language?: string
    language_ietf?: string
    codec_id?: string
    pixel_dimensions?: string
    display_dimensions?: string
    default_track?: boolean
    forced_track?: boolean
    hearing_impaired_flag?: boolean
    visual_impaired_flag?: boolean
    commentary_flag?: boolean
    original_flag?: boolean
    enabled_track?: boolean
    audio_channels?: number
    audio_sampling_frequency?: number
    audio_bits_per_sample?: number
    content_encoding_algorithms?: string
    tag_artist?: string
    tag_title?: string
    number?: number
  }
}

export interface MkvAttachment {
  id: number
  file_name: string
  content_type: string
  size: number
  properties?: {
    uid?: number
  }
}

export interface MkvChapter {
  num_entries: number
}

export interface MkvTag {
  num_entries: number
}

/**
 * Format mkvmerge -J output into a compact summary.
 */
export const formatMkvIdentify = (data: MkvIdentifyOutput, fileSize?: number): string => {
  const lines: string[] = []

  // File/container line
  const containerType = data.container?.type ?? 'Matroska'
  const durationNs = data.container?.properties?.duration ?? 0
  const durationUs = Math.floor(durationNs / 1000)

  const sizePart = fileSize ? ` (${formatSize(fileSize)})` : ''
  const durationPart = durationUs > 0 ? `, ${formatDuration(durationUs)}` : ''

  lines.push(`Container: ${containerType}${sizePart}${durationPart}`)

  if (data.container?.properties?.title) {
    lines.push(`Title: ${data.container.properties.title}`)
  }

  const tracks = data.tracks ?? []
  const video = tracks.filter((t) => t.type === 'video')
  const audio = tracks.filter((t) => t.type === 'audio')
  const subs = tracks.filter((t) => t.type === 'subtitles')

  if (video.length > 0) {
    lines.push('')
    lines.push('Video:')
    for (const t of video) {
      lines.push(`  ${formatVideoTrack(t)}`)
    }
  }

  if (audio.length > 0) {
    lines.push('')
    lines.push('Audio:')
    for (const t of audio) {
      lines.push(`  ${formatAudioTrack(t)}`)
    }
  }

  if (subs.length > 0) {
    lines.push('')
    lines.push('Subtitles:')
    for (const t of subs) {
      lines.push(`  ${formatSubtitleTrack(t)}`)
    }
  }

  const attachments = data.attachments ?? []
  if (attachments.length > 0) {
    lines.push('')
    lines.push(`Attachments: ${attachments.length}`)
  }

  const chapterCount = data.chapters?.[0]?.num_entries ?? 0
  if (chapterCount > 0) {
    lines.push(`Chapters: ${chapterCount}`)
  }

  return lines.join('\n')
}

const formatVideoTrack = (t: MkvTrack): string => {
  const parts: string[] = [`[${t.id}]`]
  parts.push(t.codec)
  if (t.properties?.pixel_dimensions) {
    parts.push(t.properties.pixel_dimensions)
  }
  const flags = trackFlags(t)
  if (flags) {
    parts.push(flags)
  }
  return parts.join(' ')
}

const formatAudioTrack = (t: MkvTrack): string => {
  const parts: string[] = [`[${t.id}]`]
  parts.push(t.codec)
  if (t.properties?.audio_channels) {
    parts.push(channelLabel(t.properties.audio_channels))
  }
  if (t.properties?.audio_sampling_frequency) {
    parts.push(`${t.properties.audio_sampling_frequency / 1000}kHz`)
  }
  const lang = t.properties?.language_ietf ?? t.properties?.language
  if (lang && lang !== 'und') {
    parts.push(`"${lang}"`)
  }
  if (t.properties?.track_name) {
    parts.push(`[${t.properties.track_name}]`)
  }
  const flags = trackFlags(t)
  if (flags) {
    parts.push(flags)
  }
  return parts.join(' ')
}

const formatSubtitleTrack = (t: MkvTrack): string => {
  const parts: string[] = [`[${t.id}]`]
  parts.push(t.codec)
  const lang = t.properties?.language_ietf ?? t.properties?.language
  if (lang && lang !== 'und') {
    parts.push(`"${lang}"`)
  }
  if (t.properties?.track_name) {
    parts.push(`[${t.properties.track_name}]`)
  }
  const flags = trackFlags(t)
  if (flags) {
    parts.push(flags)
  }
  return parts.join(' ')
}

const trackFlags = (t: MkvTrack): string => {
  const flags: string[] = []
  if (t.properties?.default_track) {
    flags.push('default')
  }
  if (t.properties?.forced_track) {
    flags.push('forced')
  }
  if (t.properties?.hearing_impaired_flag) {
    flags.push('HI')
  }
  if (t.properties?.visual_impaired_flag) {
    flags.push('VI')
  }
  if (t.properties?.commentary_flag) {
    flags.push('commentary')
  }
  if (t.properties?.original_flag) {
    flags.push('original')
  }
  return flags.length > 0 ? `(${flags.join(', ')})` : ''
}

const channelLabel = (ch: number): string => {
  switch (ch) {
    case 1:
      return 'mono'
    case 2:
      return 'stereo'
    case 6:
      return '5.1'
    case 8:
      return '7.1'
    default:
      return `${ch}ch`
  }
}
