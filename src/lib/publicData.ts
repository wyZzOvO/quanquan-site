export type PublicData<T> = T | 'unlisted' | null

/** Public endpoints return both HTTP and application-level status codes. */
export async function readPublic<T>(url: string): Promise<PublicData<T>> {
  try {
    const response = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000) })
    if (response.status === 404) return 'unlisted'
    if (!response.ok) return null
    const result = await response.json()
    if (result?.code === 404 || result?.code === 40400) return 'unlisted'
    return result?.code === 200 ? result.data ?? null : null
  } catch {
    return null
  }
}
