import { Children, useMemo, useState } from 'react'

export default function FilterableSelect({ children, ...selectProps }) {
  const [query, setQuery] = useState('')
  const options = useMemo(() => Children.toArray(children).filter((child) => {
    if (!query.trim() || !child.props) return true
    if (child.props.value === '' || child.props.value === selectProps.value) return true
    const text = String(child.props.children ?? '')
    return `${text} ${child.props.value ?? ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  }), [children, query])

  return (
    <div className="cache-filterable-select">
      <input
        type="search"
        aria-label="候補を絞り込む"
        placeholder="入力して候補を絞り込み"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <select {...selectProps}>{options}</select>
    </div>
  )
}
