import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { stubEventSource } from '../test/sse.ts'
import type { FakeEventSource } from '../test/sse.ts'
import { useBoard } from './useBoard.ts'

let ES: typeof FakeEventSource
let eventReads: number

beforeEach(() => {
  ES = stubEventSource()
  eventReads = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.startsWith('/api/events')) eventReads++
    return new Response(JSON.stringify(url.startsWith('/api/events') ? [] : { ts: 1, targets: [] }), { status: 200 })
  }))
})

describe('useBoard', () => {
  it('is live once the stream opens, and not for a drop that heals at once', async () => {
    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(ES.instances).toHaveLength(1))
    act(() => ES.latest().open())
    expect(result.current.live).toBe(true)
    act(() => { ES.latest().fail(); ES.latest().open() })
    expect(result.current.live).toBe(true)
  })

  it('opens the stream again when the browser gives up, and fetches the events missed meanwhile', async () => {
    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(ES.instances).toHaveLength(1))
    act(() => ES.latest().open())
    await waitFor(() => expect(eventReads).toBe(1))
    act(() => ES.latest().fail(true))
    await waitFor(() => expect(result.current.live).toBe(false))
    await waitFor(() => expect(ES.instances).toHaveLength(2))
    act(() => ES.latest().open())
    expect(result.current.live).toBe(true)
    await waitFor(() => expect(eventReads).toBe(2))
  })
})
