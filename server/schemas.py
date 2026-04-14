from __future__ import annotations

from datetime import datetime

from sqlmodel import SQLModel


class UserRegister(SQLModel):
    username: str
    password: str


class UserLogin(SQLModel):
    username: str
    password: str


class UserRead(SQLModel):
    id: int
    username: str


class AuthToken(SQLModel):
    access_token: str
    token_type: str = "bearer"


class NoteCreate(SQLModel):
    title: str
    content: str = ""


class NoteUpdate(SQLModel):
    title: str
    content: str


class NoteRead(SQLModel):
    id: int
    title: str
    content: str
    user_id: int
    created_at: datetime
    updated_at: datetime
