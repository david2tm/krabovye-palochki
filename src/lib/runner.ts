import { spawn } from 'node:child_process'
import type { RunOptions, RunResult } from './types.js'

const DEFAULT_TIMEOUT_MS = 900_000 // 15 minutes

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
    let timedOut = false

    const child = spawn(binary, args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      stdio: ['ignore', 'pipe', 'pipe']
    })

    child.stdout.on('data', (chunk: Buffer) => {
      stdoutChunks.push(chunk)
    })

    child.stderr.on('data', (chunk: Buffer) => {
      stderrChunks.push(chunk)
    })

    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
      // Give it 5s to exit gracefully, then SIGKILL
      setTimeout(() => {
        if (!child.killed) {
          child.kill('SIGKILL')
        }
      }, 5_000)
    }, timeoutMs)

    child.on('error', (err) => {
      clearTimeout(timer)
      resolve({
        stdout: '',
        stderr: err.message,
        exitCode: null,
        signal: null,
        timedOut: false,
        durationMs: performance.now() - start
      })
    })

    child.on('close', (exitCode, signal) => {
      clearTimeout(timer)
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
