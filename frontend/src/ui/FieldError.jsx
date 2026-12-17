import { CircleAlert } from 'lucide-react'

/** What is wrong with a field, right under it. */
export function FieldError({ id, text }) {
  if (!text) return null
  return (
    <p className="field-error" id={id}>
      <CircleAlert size={15} aria-hidden="true" />
      {text}
    </p>
  )
}
