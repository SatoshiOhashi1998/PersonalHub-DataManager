import { Children, useEffect, useMemo, useRef, useState } from 'react'

export default function FilterableSelect({ children, value = '', onChange, disabled = false, ...props }) {
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const options = useMemo(() => Children.toArray(children)
    .filter((child) => child?.type === 'option')
    .map((child) => ({
      value: String(child.props.value ?? ''),
      label: String(child.props.children ?? '').trim(),
      disabled: Boolean(child.props.disabled),
    })), [children])

  const selected = options.find((option) => option.value === String(value)) || options[0]
  const filteredOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
    || option.value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  )
  const enabledOptions = filteredOptions.filter((option) => !option.disabled)

  useEffect(() => {
    if (!isOpen) return undefined
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setIsOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const selectedIndex = filteredOptions.findIndex((option) => option.value === String(value))
    setActiveIndex(Math.max(0, selectedIndex))
  }, [isOpen, value, filteredOptions.length])

  function choose(option) {
    if (!option || option.disabled) return
    onChange?.({ target: { value: option.value } })
    setQuery('')
    setIsOpen(false)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!isOpen) setIsOpen(true)
      else setActiveIndex((index) => Math.min(index + 1, filteredOptions.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault()
      choose(filteredOptions[activeIndex])
    } else if (event.key === 'Escape') {
      setIsOpen(false)
      setQuery('')
      inputRef.current?.blur()
    }
  }

  return (
    <div className={`cache-combobox ${isOpen ? 'is-open' : ''}`} ref={rootRef}>
      <div className="cache-combobox-control">
        <input
          {...props}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={`cache-combobox-options-${props.id || 'list'}`}
          aria-label={props['aria-label'] || '選択肢を検索'}
          autoComplete="off"
          disabled={disabled}
          placeholder={isOpen ? '入力して候補を検索...' : (selected?.label || '選択してください')}
          value={isOpen ? query : (selected?.label || '')}
          onFocus={() => { if (!disabled) setIsOpen(true) }}
          onClick={() => { if (!disabled) setIsOpen(true) }}
          onChange={(event) => {
            setQuery(event.target.value)
            setIsOpen(true)
            setActiveIndex(0)
          }}
          onKeyDown={handleKeyDown}
        />
        <span className="cache-combobox-arrow" aria-hidden="true">▾</span>
        {isOpen && (
          <ul
            className="cache-combobox-options"
            id={`cache-combobox-options-${props.id || 'list'}`}
            role="listbox"
          >
            {filteredOptions.length ? filteredOptions.map((option, index) => (
              <li
                key={option.value}
                role="option"
                aria-selected={option.value === String(value)}
                aria-disabled={option.disabled}
                className={[
                  option.value === String(value) ? 'is-selected' : '',
                  index === activeIndex ? 'is-active' : '',
                  option.disabled ? 'is-disabled' : '',
                ].filter(Boolean).join(' ')}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                {option.label || '（指定なし）'}
              </li>
            )) : (
              <li className="cache-combobox-empty" role="presentation">候補が見つかりません</li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
