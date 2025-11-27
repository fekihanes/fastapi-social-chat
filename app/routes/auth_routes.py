from fastapi import APIRouter, Depends, HTTPException, Body, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models.models import User
from app.models.models import get_db
from app.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token,
    decode_refresh_token,decode_verification_token, create_verification_token,
    decode_reset_token, create_reset_token, get_current_user
)
from app.email_utils import send_verification_email, send_reset_email

auth_router = APIRouter(prefix="/auth")

@auth_router.post("/register")
def register_user(
    name: str = Body(...),
    email: str = Body(...),
    password: str = Body(...),
    db: Session = Depends(get_db),
):
    # Basic uniqueness checks to provide friendly errors before DB constraint
    if db.query(User).filter(User.username == name).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    token = create_verification_token(email)

    new_user = User(
        username=name,
        email=email,
        password=hash_password(password),
        is_active=1,
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="User with provided credentials already exists")

    # send verification email asynchronously in production; keep sync here
    try:
        send_verification_email(email, token)
    except Exception:
        # don't fail registration if email sending fails; log in real app
        pass

    return {"message": "User created. Check your email for verification link."}


@auth_router.post("/login")
def login(email: str = Body(...), password: str = Body(...), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email).first()

    if not user or not verify_password(password, user.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    access = create_access_token({"user_id": user.id})
    refresh = create_refresh_token({"user_id": user.id})

    user.refresh_token = refresh
    db.commit()

    return {"access_token": access, "refresh_token": refresh,
             "user_id": user.id, "role": user.role, "is_active": user.is_active,
             "email_verified": user.email_verified, "email": user.email, "username": user.username}

@auth_router.post("/refresh")
def refresh_token(refresh_token: str = Body(..., embed=True), db: Session = Depends(get_db)):
    try:
        data = decode_refresh_token(refresh_token)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid or expired refresh token")

    user = db.get(User, data.get("user_id")) if data else None

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    access = create_access_token({"user_id": user.id})
    return {"access_token": access}

@auth_router.post("/logout")
def logout(
    user_id: int = Body(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.refresh_token = None
    db.commit()
    return {"message": "Logged out"}
@auth_router.get("/verify-email", response_model=None)
def verify_email(token: str = Query(...), db: Session = Depends(get_db)):
    try:
        email = decode_verification_token(token)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid or expired token")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.email_verified=1
    db.commit()

    return RedirectResponse(url="/static/view/index.html")

@auth_router.post("/reset-password")
def reset_password(
    token: str = Body(...),
    new_password: str = Body(...),
    db: Session = Depends(get_db)
):
    try:
        payload = decode_reset_token(token)
        email = payload["email"]
    except:
        return {"error": "Invalid or expired token"}

    user = db.query(User).filter(User.email == email).first()
    if not user:
        return {"error": "User not found"}

    user.password = hash_password(new_password)
    db.commit()

    return {"message": "Password successfully updated."}

@auth_router.post("/forgot-password")
def forgot_password(email: str = Query(...), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email).first()

    if not user:
        raise HTTPException(status_code=400, detail="User not found")

    token = create_reset_token(email)
    send_reset_email(email, token)

    return {"message": "Password reset email sent."}
