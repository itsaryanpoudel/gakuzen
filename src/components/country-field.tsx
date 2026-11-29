'use client'

import { useState } from 'react'
import { CountryPicker, type CountryPickerLabels } from './country-picker'

/** Country picker inside a server-action form (sends `country_code`). */
export function CountryField({
  lang,
  initial,
  labels,
}: {
  lang: string
  initial: string | null
  labels: CountryPickerLabels
}) {
  const [value, setValue] = useState<string | null>(initial)
  return <CountryPicker lang={lang} name="country_code" value={value} onChange={setValue} labels={labels} />
}
