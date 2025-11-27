from datetime import datetime, timedelta
from fastapi import Depends, HTTPException
from jose import jwt
from passlib.context import CryptContext
from config import Config
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials


SECRET_KEY = Config.SECRET_KEY
REFRESH_SECRET = Config.REFRESH_SECRET
ALGORITHM = Config.ALGORITHM
auth_scheme = HTTPBearer()

# Prefer pbkdf2_sha256 (no 72-byte limit). Keep bcrypt variants as fallbacks
# so existing bcrypt hashes still verify if present in the database.
pwd = CryptContext(schemes=["pbkdf2_sha256", "bcrypt_sha256", "bcrypt"], deprecated="auto")


def hash_password(password: str):
    return pwd.hash(password)


def verify_password(plain, hashed):
    return pwd.verify(plain, hashed)


def create_access_token(data: dict):
    data.update({"exp": datetime.utcnow() + timedelta(minutes=30)})
    return jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(data: dict):
    data.update({"exp": datetime.utcnow() + timedelta(days=30)})
    return jwt.encode(data, REFRESH_SECRET, algorithm=ALGORITHM)


def decode_access_token(token: str):
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])


def decode_refresh_token(token: str):
    return jwt.decode(token, REFRESH_SECRET, algorithms=[ALGORITHM])


def create_verification_token(email: str):
    payload = {
        "email": email,
        "exp": datetime.utcnow() + timedelta(hours=24),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_verification_token(token: str):
    decoded = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    return decoded.get("email")

def create_reset_token(email: str):
    payload = {
        "email": email,
        "exp": datetime.utcnow() + timedelta(minutes=15),
        "type": "reset"
    }
    return jwt.encode(payload, Config.SECRET_KEY, algorithm=ALGORITHM)

def decode_reset_token(token: str):
    return jwt.decode(token, Config.SECRET_KEY, algorithms=[ALGORITHM])

def get_current_user(token: HTTPAuthorizationCredentials = Depends(auth_scheme)):
    try:
        payload = jwt.decode(
            token.credentials,
            Config.SECRET_KEY,
            algorithms=[Config.ALGORITHM]
        )
        return payload   # contains user_id, email, etc.

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")

    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

