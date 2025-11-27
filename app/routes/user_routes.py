from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session
from app.models.models import ChatMessage, User, get_db
from app.security import get_current_user

user_router = APIRouter(prefix="/users")

@user_router.get("/{user_id}")
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    user = db.query(User).get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
    }


@user_router.put("/{user_id}")
def update_user_role(
    user_id: int,
    name: str = Form(...),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    user = db.query(User).get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.username = name
    db.commit()
    return {"message": "Updated"}

@user_router.put("/{user_id}/deactivate")
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Not authorized to deactivate users")
    user = db.query(User).get(user_id)
    user.is_active = 0
    db.commit()
    return {"message": "User deactivated"}
@user_router.put("/{user_id}/activate")
def activate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Not authorized to deactivate users")
    
    user = db.query(User).get(user_id)
    user.is_active = 1
    db.commit()
    return {"message": "User activated"}
@user_router.get("/")
def get_all_users(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)  # récupère user depuis le token
):
    # current_user is expected to be a dict with user_id
    cur_id = current_user.get("user_id") if isinstance(current_user, dict) else None

    users = db.query(User).filter(User.id != cur_id).all()

    result = [
        {
            "id": u.id,
            "username": u.username
        }
        for u in users
    ]

    return result

@user_router.get("/chat/contacts/{user_id}")
def get_chat_contacts(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    # All users who sent me messages OR received my messages
    contacts = db.query(User).join(
        ChatMessage,
        (ChatMessage.sender_id == User.id) | (ChatMessage.receiver_id == User.id)
    ).filter(
        (ChatMessage.sender_id == user_id) |
        (ChatMessage.receiver_id == user_id)
    ).filter(
        User.id != user_id
    ).distinct().all()

    return [
        {
            "id": u.id,
            "username": u.username
        } for u in contacts
    ]
@user_router.get("/messages/{user_id}/{contact_id}")
def get_private_messages(
    user_id: int,
    contact_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    messages = db.query(ChatMessage).filter(
        ((ChatMessage.sender_id == user_id) & (ChatMessage.receiver_id == contact_id)) |
        ((ChatMessage.sender_id == contact_id) & (ChatMessage.receiver_id == user_id))
    ).all()

    return messages
