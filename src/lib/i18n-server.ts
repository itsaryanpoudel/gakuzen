import { cookies } from 'next/headers'
import { LANG_COOKIE, format, getDictionary, isLang, type DictKey, type Lang } from './i18n'

/** The visitor's interface language (cookie), English by default. */
export function getLang(): Lang {
  const value = cookies().get(LANG_COOKIE)?.value
  return isLang(value) ? value : 'en'
}

/** Translation function for server components. */
export function getT() {
  const dict = getDictionary(getLang())
  return (key: DictKey, values?: Record<string, string | number>) => format(dict[key], values)
}
