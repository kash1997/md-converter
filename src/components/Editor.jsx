export default function Editor({ value, onChange }) {
  return (
    <section className="panel editor-panel" aria-label="Markdown editor">
      <div className="panel-head">
        <span className="panel-title">Markdown</span>
        <span className="panel-meta">{value.length.toLocaleString()} chars</span>
      </div>
      <textarea
        className="editor-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck="false"
        placeholder="# Start typing Markdown..."
        aria-label="Markdown input"
      />
    </section>
  )
}
