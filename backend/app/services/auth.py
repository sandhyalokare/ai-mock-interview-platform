from datetime import datetime, timedelta, timezone
import secrets
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.core.config import settings
from app.core.security import hash_value, create_token
from app.models.otp import OTPVerification, PasswordReset
from app.services.email import send_email

def issue_otp(db: Session, user):
    otp = f"{secrets.randbelow(1_000_000):06d}"
    now = datetime.now(timezone.utc)
    db.add(OTPVerification(user_id=user.id, otp_hash=hash_value(otp),
                           expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)))
    db.commit()
    send_email(user.email, "AI Mock Interview - Verification OTP",
               f"Your verification OTP is {otp}. It expires in {settings.OTP_EXPIRE_MINUTES} minutes.")

def check_otp(db: Session, user, otp: str):
    record = db.query(OTPVerification).filter(
        OTPVerification.user_id == user.id,
        OTPVerification.verified_at.is_(None)
    ).order_by(desc(OTPVerification.created_at)).first()
    if not record:
        return False
    now = datetime.now(timezone.utc)
    exp = record.expires_at.replace(tzinfo=timezone.utc) if record.expires_at.tzinfo is None else record.expires_at
    if now > exp or record.attempts >= settings.OTP_MAX_ATTEMPTS:
        return False
    record.attempts += 1
    if secrets.compare_digest(record.otp_hash, hash_value(otp)):
        record.verified_at = now
        user.is_email_verified = True
        db.commit()
        return True
    db.commit()
    return False

def issue_reset(db: Session, user):
    token = f"{secrets.randbelow(1_000_000):06d}"
    now = datetime.now(timezone.utc)
    db.add(PasswordReset(user_id=user.id, token_hash=hash_value(token),
                         expires_at=now + timedelta(minutes=10)))
    db.commit()
    send_email(user.email, "AI Mock Interview - Password Reset OTP",
               f"Your password reset OTP is {token}. It expires in 10 minutes.")

def make_tokens(db: Session, user):
    access = create_token(user.id)
    refresh = create_token(user.id, "refresh", settings.REFRESH_TOKEN_EXPIRE_DAYS)
    from app.models.report import RefreshToken
    db.add(RefreshToken(user_id=user.id, token_hash=hash_value(refresh),
                        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)))
    db.commit()
    return access, refresh
