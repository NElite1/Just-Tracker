import { useLayoutEffect, useRef } from 'react'
import { cleanCode, showCode } from './code.js'

/** Takes only letters and numbers, in capitals, and puts the dash in by itself. */
export function CodeInput({ id, value, onChange, ...rest }) {
  const input = useRef(null)
  const caret = useRef(null)

  // Adding the dash would send the cursor to the end. It goes back to where it was.
  useLayoutEffect(() => {
    if (caret.current === null || document.activeElement !== input.current) return
    const place = caret.current + (caret.current > 4 ? 1 : 0)
    input.current.setSelectionRange(place, place)
    caret.current = null
  })

  return (
    <input
      {...rest}
      ref={input}
      id={id}
      className="input code-input"
      value={showCode(value)}
      onChange={({ target }) => {
        caret.current = cleanCode(target.value.slice(0, target.selectionStart)).length
        onChange(cleanCode(target.value))
      }}
      placeholder="XXXX-XXXX"
      autoComplete="off"
      autoCapitalize="characters"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="go"
    />
  )
}
