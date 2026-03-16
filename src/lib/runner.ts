import { spawn } from 'node:child_process'
import type { RunOptions, RunResult } from './types.js'

const DEFAULT_TIMEOUT_MS = 900_000 // 15 minutes
const MAX_BUFFER_BYTES = 50 * 1024 * 1024 // 50 MB — prevent OOM from runaway binaries

/**
 * Spawn a binary and capture stdout + stderr.
 * Never throws — returns a RunResult with exitCode/signal/timedOut.
 */
export const run = (binary: string, options: RunOptions): Promise<RunResult> => {
  const { args, timeoutMs = DEFAULT_TIMEOUT_MS, cwd, env } = options
  const start = performance.now()

  return new Promise((resolve) => {
    const stdoutChunks: Buffer[] = []
    const stderrChunks: Buffer[] = []
    let stdoutSize = 0
    let stderrSize = 0
    let timedOut = false

    const child = spawn(binary, args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      stdio: ['ignore', 'pipe', 'pipe']
    })

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdoutSize <= MAX_BUFFER_BYTES) {
        stdoutChunks.push(chunk)
        stdoutSize += chunk.length
      }
    })

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderrSize <= MAX_BUFFER_BYTES) {
        stderrChunks.push(chunk)
        stderrSize += chunk.length
      }
    })

    let killTimer: ReturnType<typeof setTimeout> | undefined

    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
      // Give it 5s to exit gracefully, then SIGKILL
      killTimer = setTimeout(() => {
        if (!child.killed) {
          child.kill('SIGKILL')
        }
      }, 5_000)
    }, timeoutMs)

    child.on('error', (err: Error) => {
      clearTimeout(timer)
      if (killTimer) {
        clearTimeout(killTimer)
      }
      resolve({
        stdout: '',
        stderr: err.message,
        exitCode: null,
        signal: null,
        timedOut: false,
        durationMs: performance.now() - start
      })
    })

    child.on('close', (exitCode: number | null, signal: NodeJS.Signals | null) => {
      clearTimeout(timer)
      if (killTimer) {
        clearTimeout(killTimer)
      }
      resolve({
        stdout: Buffer.concat(stdoutChunks).toString('utf-8'),
        stderr: Buffer.concat(stderrChunks).toString('utf-8'),
        exitCode,
        signal,
        timedOut,
        durationMs: performance.now() - start
      })
    })
  })
}
