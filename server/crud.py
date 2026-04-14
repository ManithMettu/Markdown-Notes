from __future__ import annotations

from datetime import datetime

from fastapi import HTTPException, status
from sqlmodel import Session, select

from models import Note, User
from schemas import NoteCreate, NoteUpdate


def get_user_by_username(session: Session, username: str) -> User | None:
    statement = select(User).where(User.username == username)
    return session.exec(statement).first()


def create_user(session: Session, username: str, password_hash: str) -> User:
    if get_user_by_username(session, username):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")

    user = User(username=username, password_hash=password_hash)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def get_notes(session: Session, user_id: int) -> list[Note]:
    statement = select(Note).where(Note.user_id == user_id).order_by(Note.updated_at.desc())
    return list(session.exec(statement).all())


def get_note(session: Session, note_id: int, user_id: int) -> Note:
    note = session.get(Note, note_id)
    if note is None or note.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note


def create_note(session: Session, payload: NoteCreate, user_id: int) -> Note:
    note = Note(title=payload.title, content=payload.content, user_id=user_id)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


def update_note(session: Session, note_id: int, payload: NoteUpdate, user_id: int) -> Note:
    note = get_note(session, note_id, user_id)
    note.title = payload.title
    note.content = payload.content
    note.updated_at = datetime.utcnow()

    session.add(note)
    session.commit()
    session.refresh(note)
    return note


def delete_note(session: Session, note_id: int, user_id: int) -> None:
    note = get_note(session, note_id, user_id)
    session.delete(note)
    session.commit()
