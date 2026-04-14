from __future__ import annotations

import base64
import hashlib
import hmac
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlmodel import Session

import crud
from database import create_db_and_tables, get_session
from models import User
from schemas import AuthToken, NoteCreate, NoteRead, NoteUpdate, UserLogin, UserRead, UserRegister


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(title="Markdown Notes API", lifespan=lifespan)

frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "replace-me-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
PASSWORD_HASH_ITERATIONS = int(os.getenv("PASSWORD_HASH_ITERATIONS", "120000"))

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

SessionDep = Annotated[Session, Depends(get_session)]
TokenDep = Annotated[str, Depends(oauth2_scheme)]


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PASSWORD_HASH_ITERATIONS,
    )
    encoded_salt = base64.urlsafe_b64encode(salt).decode("utf-8")
    encoded_digest = base64.urlsafe_b64encode(digest).decode("utf-8")
    return f"pbkdf2_sha256${PASSWORD_HASH_ITERATIONS}${encoded_salt}${encoded_digest}"


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        algorithm_name, iterations, encoded_salt, encoded_digest = password_hash.split("$", maxsplit=3)
        if algorithm_name != "pbkdf2_sha256":
            return False

        expected_digest = base64.urlsafe_b64decode(encoded_digest.encode("utf-8"))
        salt = base64.urlsafe_b64decode(encoded_salt.encode("utf-8"))
        calculated_digest = hashlib.pbkdf2_hmac(
            "sha256",
            plain_password.encode("utf-8"),
            salt,
            int(iterations),
        )
        return hmac.compare_digest(calculated_digest, expected_digest)
    except (ValueError, TypeError):
        return False


def create_access_token(subject: str) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": subject, "exp": expires_at}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: TokenDep, session: SessionDep) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid authentication credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError as error:
        raise credentials_exception from error

    user = crud.get_user_by_username(session, username)
    if user is None:
        raise credentials_exception

    return user


CurrentUserDep = Annotated[User, Depends(get_current_user)]


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/auth/register", response_model=UserRead, status_code=status.HTTP_201_CREATED, tags=["auth"])
def register(payload: UserRegister, session: SessionDep) -> UserRead:
    username = payload.username.strip()
    if len(username) < 3 or len(payload.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username must be 3+ chars and password must be 6+ chars",
        )

    user = crud.create_user(session, username=username, password_hash=hash_password(payload.password))
    return UserRead(id=user.id, username=user.username)


@app.post("/auth/login", response_model=AuthToken, tags=["auth"])
def login(payload: UserLogin, session: SessionDep) -> AuthToken:
    user = crud.get_user_by_username(session, payload.username.strip())
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token(user.username)
    return AuthToken(access_token=token)


@app.get("/auth/me", response_model=UserRead, tags=["auth"])
def me(current_user: CurrentUserDep) -> UserRead:
    return UserRead(id=current_user.id, username=current_user.username)


@app.get("/notes", response_model=list[NoteRead], tags=["notes"])
def list_notes(session: SessionDep, current_user: CurrentUserDep) -> list[NoteRead]:
    return crud.get_notes(session, user_id=current_user.id)


@app.get("/notes/{note_id}", response_model=NoteRead, tags=["notes"])
def fetch_note(note_id: int, session: SessionDep, current_user: CurrentUserDep) -> NoteRead:
    return crud.get_note(session, note_id, user_id=current_user.id)


@app.post("/notes", response_model=NoteRead, status_code=status.HTTP_201_CREATED, tags=["notes"])
def create_note(payload: NoteCreate, session: SessionDep, current_user: CurrentUserDep) -> NoteRead:
    return crud.create_note(session, payload, user_id=current_user.id)


@app.put("/notes/{note_id}", response_model=NoteRead, tags=["notes"])
def edit_note(note_id: int, payload: NoteUpdate, session: SessionDep, current_user: CurrentUserDep) -> NoteRead:
    return crud.update_note(session, note_id, payload, user_id=current_user.id)


@app.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["notes"])
def remove_note(note_id: int, session: SessionDep, current_user: CurrentUserDep) -> Response:
    crud.delete_note(session, note_id, user_id=current_user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
