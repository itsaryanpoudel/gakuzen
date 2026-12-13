import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'

// Game World is still being tested: only people with the test password get
// in. Only a hash of the password is kept here (server code, never sent to
// the browser). To change it: sha256 of "gakuzen-game:<new password>".
const GAME_PASS_HASH = 'e16c1a052db8dcdf771ec669905ec9e5b5a8f7e70605cbf675da0d4de03da0a1'
export const GAME_PASS_COOKIE = 'gakuzen_game_pass'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

export function isGamePassword(input: string): boolean {
  return sha('gakuzen-game:' + input.trim()) === GAME_PASS_HASH
}

/** Cookie value tied to this user (a copied cookie won't work for someone else). */
export function gamePassValue(userId: string): string {
  return sha(GAME_PASS_HASH + ':' + userId)
}

export function hasGamePass(userId: string): boolean {
  return cookies().get(GAME_PASS_COOKIE)?.value === gamePassValue(userId)
}
