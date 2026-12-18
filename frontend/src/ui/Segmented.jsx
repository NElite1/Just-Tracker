import { useId } from 'react'

/** One choice out of a few. Real radio buttons, so arrow keys work. */
export function Segmented({ legend, name, options, value, onChange, disabled = false, hint }) {
  const id = useId()
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field-label segmented-legend">{legend}</legend>
      <div className="segmented">
        {options.map(({ value: option, label, Icon }) => (
          <label key={option} data-value={option}>
            <input
              type="radio"
              name={`${name}-${id}`}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {Icon && <Icon size={15} aria-hidden="true" />}
            {label}
          </label>
        ))}
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </fieldset>
  )
}
