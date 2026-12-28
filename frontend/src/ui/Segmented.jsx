import { useId } from 'react'

/**
 * One choice out of a few. Real radio buttons, so arrow keys work. The compact
 * form shows icons alone; the words stay for screen readers and as tooltips.
 */
export function Segmented({ legend, name, options, value, onChange, disabled = false, compact = false, hint }) {
  const id = useId()
  return (
    <fieldset className={compact ? undefined : 'field'} disabled={disabled}>
      <legend className={compact ? 'visually-hidden' : 'field-label segmented-legend'}>{legend}</legend>
      <div className="segmented" data-compact={compact || undefined}>
        {options.map(({ value: option, label, Icon }) => (
          <label key={option} data-value={option} title={compact ? label : undefined}>
            <input
              type="radio"
              name={`${name}-${id}`}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {Icon && <Icon size={15} aria-hidden="true" />}
            {compact ? <span className="visually-hidden">{label}</span> : label}
          </label>
        ))}
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </fieldset>
  )
}
