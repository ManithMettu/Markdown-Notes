import "./Editor.css";

function Editor({ title, content, onTitleChange, onContentChange, disabled }) {
  return (
    <section className="editor-pane" aria-label="Markdown editor">
      <input
        className="editor-title"
        type="text"
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
        placeholder="Note title"
        disabled={disabled}
      />
      <textarea
        className="editor-content"
        value={content}
        onChange={(event) => onContentChange(event.target.value)}
        placeholder="Write markdown here..."
        disabled={disabled}
      />
    </section>
  );
}

export default Editor;
