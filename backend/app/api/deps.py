from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User

bearer = HTTPBearer()

def current_user(creds: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)):
    try:
        payload = decode_token(creds.credentials)
        if payload.get("type") != "access":
            raise ValueError()
        uid = int(payload["sub"])
    except (JWTError, ValueError, KeyError):
        raise HTTPException(401, "Invalid or expired token")
    user = db.get(User, uid)
    if not user or not user.is_active:
        raise HTTPException(401, "Account unavailable")
    if not user.is_email_verified:
        raise HTTPException(403, "Email verification required")
    return user

def admin_user(user=Depends(current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Admin access required")
    return user
