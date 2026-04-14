import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Editor from "./components/Editor";
import NotesList from "./components/NotesList";
import Preview from "./components/Preview";
import { authApi, notesApi, setAuthToken } from "./services/api";

import "./App.css";

const TOKEN_STORAGE_KEY = "notes_auth_token";

function App() {
  const [notes, setNotes] = useState([]);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [contentDraft, setContentDraft] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const saveTimerRef = useRef(null);
  const lastHydratedNoteIdRef = useRef(null);
  const saveRequestCounterRef = useRef(0);

  const filteredNotes = useMemo(() => {
    const normalizedTerm = searchTerm.trim().toLowerCase();

    const scopedNotes = normalizedTerm
      ? notes.filter((note) => {
          const title = note.title.toLowerCase();
          const content = note.content.toLowerCase();
          return title.includes(normalizedTerm) || content.includes(normalizedTerm);
        })
      : notes;

    return [...scopedNotes].sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    );
  }, [notes, searchTerm]);

  const selectedNote = useMemo(
    () => notes.find((note) => note.id === selectedNoteId) || null,
    [notes, selectedNoteId],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setAuthToken(null);
    setCurrentUser(null);
    setNotes([]);
    setSelectedNoteId(null);
    setTitleDraft("");
    setContentDraft("");
    setSearchTerm("");
  }, []);

  const loadNotes = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const fetchedNotes = await notesApi.list();
      setNotes(fetchedNotes);
      setSelectedNoteId((currentId) => {
        if (!fetchedNotes.length) {
          return null;
        }
        const selectedExists = fetchedNotes.some((note) => note.id === currentId);
        return selectedExists ? currentId : fetchedNotes[0].id;
      });
    } catch (error) {
      if (error.message.toLowerCase().includes("authentication")) {
        logout();
      }
      setErrorMessage(error.message);
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    async function bootstrapAuth() {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        setIsAuthLoading(false);
        return;
      }

      setAuthToken(token);
      try {
        const me = await authApi.me();
        setCurrentUser(me);
      } catch {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setAuthToken(null);
      } finally {
        setIsAuthLoading(false);
      }
    }

    bootstrapAuth();
  }, []);

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    loadNotes();
  }, [currentUser, loadNotes]);

  useEffect(() => {
    if (!selectedNoteId) {
      lastHydratedNoteIdRef.current = null;
      setTitleDraft("");
      setContentDraft("");
      return;
    }

    if (lastHydratedNoteIdRef.current === selectedNoteId) {
      return;
    }

    const noteToHydrate = notes.find((note) => note.id === selectedNoteId);
    if (!noteToHydrate) {
      return;
    }

    setTitleDraft(noteToHydrate.title);
    setContentDraft(noteToHydrate.content);
    lastHydratedNoteIdRef.current = selectedNoteId;
  }, [notes, selectedNoteId]);

  const handleAuthSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      setErrorMessage("");
      setIsAuthLoading(true);
      try {
        if (authMode === "register") {
          await authApi.register({ username: authUsername, password: authPassword });
        }

        const { access_token: token } = await authApi.login({
          username: authUsername,
          password: authPassword,
        });

        setAuthToken(token);
        localStorage.setItem(TOKEN_STORAGE_KEY, token);

        const me = await authApi.me();
        setCurrentUser(me);
        setAuthPassword("");
      } catch (error) {
        setErrorMessage(error.message);
      } finally {
        setIsAuthLoading(false);
      }
    },
    [authMode, authPassword, authUsername],
  );

  const handleCreate = useCallback(async () => {
    setErrorMessage("");
    try {
      const created = await notesApi.create({
        title: "Untitled note",
        content: "",
      });
      setNotes((prev) => [created, ...prev]);
      setSelectedNoteId(created.id);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }, []);

  const handleDelete = useCallback(
    async (noteId) => {
      setErrorMessage("");
      try {
        await notesApi.remove(noteId);
        setNotes((prev) => {
          const nextNotes = prev.filter((note) => note.id !== noteId);
          if (selectedNoteId === noteId) {
            setSelectedNoteId(nextNotes[0]?.id ?? null);
          }
          return nextNotes;
        });
      } catch (error) {
        setErrorMessage(error.message);
      }
    },
    [selectedNoteId],
  );

  // Debounced autosave keeps typing responsive while reducing write frequency.
  useEffect(() => {
    if (!selectedNote || !currentUser) {
      return undefined;
    }

    const title = titleDraft.trim();
    const hasChanges =
      title !== selectedNote.title || contentDraft !== selectedNote.content;

    if (!hasChanges) {
      return undefined;
    }

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(async () => {
      const requestId = saveRequestCounterRef.current + 1;
      saveRequestCounterRef.current = requestId;
      setIsSaving(true);
      setErrorMessage("");
      try {
        const updated = await notesApi.update(selectedNote.id, {
          title: title || "Untitled note",
          content: contentDraft,
        });
        if (requestId !== saveRequestCounterRef.current) {
          return;
        }
        setNotes((prev) =>
          prev.map((note) => (note.id === updated.id ? updated : note)),
        );
      } catch (error) {
        setErrorMessage(error.message);
      } finally {
        setIsSaving(false);
      }
    }, 500);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [contentDraft, currentUser, selectedNote, titleDraft]);

  if (isAuthLoading && !currentUser) {
    return <div className="auth-shell">Loading...</div>;
  }

  if (!currentUser) {
    return (
      <div className="auth-shell">
        <form className="auth-card" onSubmit={handleAuthSubmit}>
          <h1>Markdown Notes</h1>
          <p>{authMode === "login" ? "Login to continue" : "Create your account"}</p>

          {errorMessage && <p className="error-banner">{errorMessage}</p>}

          <input
            type="text"
            value={authUsername}
            onChange={(event) => setAuthUsername(event.target.value)}
            placeholder="Username"
            required
          />
          <input
            type="password"
            value={authPassword}
            onChange={(event) => setAuthPassword(event.target.value)}
            placeholder="Password"
            required
          />

          <button type="submit" disabled={isAuthLoading}>
            {isAuthLoading ? "Please wait..." : authMode === "login" ? "Login" : "Register"}
          </button>

          <button
            type="button"
            className="auth-switch"
            onClick={() => setAuthMode((prev) => (prev === "login" ? "register" : "login"))}
          >
            {authMode === "login"
              ? "Need an account? Register"
              : "Have an account? Login"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <NotesList
        notes={filteredNotes}
        selectedNoteId={selectedNoteId}
        onSelect={setSelectedNoteId}
        onCreate={handleCreate}
        onDelete={handleDelete}
        isLoading={isLoading}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
      />

      <main className="workspace">
        <header className="workspace-header">
          <div>
            <h1>Markdown Notes</h1>
            <p className="welcome-text">Signed in as @{currentUser.username}</p>
          </div>
          <div className="header-actions">
            <span className="save-status">{isSaving ? "Saving..." : "Saved"}</span>
            <button type="button" className="logout-btn" onClick={logout}>
              Logout
            </button>
          </div>
        </header>

        {errorMessage && <p className="error-banner">{errorMessage}</p>}

        {selectedNote ? (
          <div className="split-layout">
            <Editor
              title={titleDraft}
              content={contentDraft}
              onTitleChange={setTitleDraft}
              onContentChange={setContentDraft}
            />
            <Preview content={contentDraft} />
          </div>
        ) : (
          <div className="empty-state">
            <p>Select or create a note to get started.</p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
