from datetime import datetime, timedelta, timezone
import hashlib
from jose import jwt, JWTError
from passlib.context import CryptContext
from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(value: str) -> str:
    return pwd_context.hash(value)

def verify_password(value: str, hashed: str) -> bool:
    return pwd_context.verify(value, hashed)

def hash_value(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()

def create_token(user_id: int, token_type="access", days=None):
    delta = timedelta(days=days) if days else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    exp = datetime.now(timezone.utc) + delta
    return jwt.encode({"sub": str(user_id), "type": token_type, "exp": exp},
                      settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)

def decode_token(token: str):
    return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
