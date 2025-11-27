from fastapi import APIRouter, Body, Depends, Form, HTTPException
from sqlalchemy.orm import Session
from app.models.models import get_db
from app.models.models import Comment
from app.security import get_current_user

comments_router = APIRouter(prefix="/comments")

@comments_router.post("/post/{post_id}")
def comment_post(
    post_id: int,
    content: str = Form(...),
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]

    comment = Comment(
        post_id=post_id,
        user_id=user_id,
        parent_comment_id=None,
        content=content
    )

    db.add(comment)
    db.commit()
    db.refresh(comment)

    return {"message": "Comment added", "comment": comment.id}
@comments_router.post("/reply/{parent_id}")
def reply_comment(
    parent_id: int,
    content: str = Form(...),
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]

    parent = db.query(Comment).filter(Comment.id == parent_id).first()
    if not parent:
        raise HTTPException(status_code=404, detail="Parent comment not found")

    reply = Comment(
        post_id=parent.post_id, 
        user_id=user_id,
        parent_comment_id=parent_id,
        content=content
    )

    db.add(reply)
    db.commit()
    return {"message": "Reply added"}
@comments_router.put("/{comment_id}")
def edit_comment(
    comment_id: int,
    content: str = Form(...),
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]

    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    if comment.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not allowed")

    comment.content = content
    db.commit()
    return {"message": "Comment updated"}
@comments_router.delete("/{comment_id}")
def delete_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]

    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    if comment.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not allowed")
    

    db.delete(comment)
    db.commit()

    return {"message": "Comment deleted"}

@comments_router.get("/post/{post_id}")
def get_post_comments(
    post_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    comments = db.query(Comment).filter(Comment.post_id == post_id).all()
    return {"comments": [c for c in comments]}