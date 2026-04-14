import "./NotesList.css";

function NotesList({
  notes,
  selectedNoteId,
  onSelect,
  onCreate,
  onDelete,
  isLoading,
  searchTerm,
  onSearchChange,
}) {
  return (
    <aside className="notes-sidebar">
      <div className="notes-header">
        <h2>Notes</h2>
        <button type="button" onClick={onCreate}>New</button>
      </div>

      <input
        className="notes-search"
        type="text"
        value={searchTerm}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search notes..."
      />

      {isLoading ? (
        <p className="notes-empty">Loading notes...</p>
      ) : notes.length === 0 ? (
        <p className="notes-empty">No notes found.</p>
      ) : (
        <ul className="notes-list">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                className={`note-item ${selectedNoteId === note.id ? "selected" : ""}`}
                onClick={() => onSelect(note.id)}
              >
                <span className="note-title">{note.title || "Untitled"}</span>
                <span className="note-date">
                  {new Date(note.updated_at).toLocaleString()}
                </span>
              </button>
              <button
                type="button"
                className="delete-note-btn"
                onClick={() => onDelete(note.id)}
                aria-label={`Delete ${note.title || "note"}`}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

export default NotesList;
