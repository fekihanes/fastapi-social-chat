from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.models import get_db, Post, Comment
from app.security import get_current_user
import uuid, os

posts_router = APIRouter(prefix="/posts")


def serialize_comment(c: Comment):
    return {
        "id": c.id,
        "post_id": c.post_id,
        "user_id": c.user_id,
        "parent_comment_id": c.parent_comment_id,
        "content": c.content,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


def serialize_post(p: Post):
    img_url = f"http://127.0.0.1:5000/uploads/posts/{p.image}" if getattr(p, "image", None) else None
    return {
        "id": p.id,
        "user_id": p.user_id,
        "content": p.content,
        "image": img_url,
        "created_at": p.created_at.isoformat() if getattr(p, "created_at", None) else None,
    }


# CREATE POST (requires token)
@posts_router.post("/upload")
async def create_post_with_image(
    content: str = Form(...),
    image: UploadFile = File(None),
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]    # from token
    filename = None

    # handle file upload
    if image:
        ext = image.filename.split(".")[-1]
        filename = f"{uuid.uuid4()}.{ext}"
        file_path = f"uploads/posts/{filename}"

        with open(file_path, "wb") as f:
            f.write(await image.read())

    post = Post(
        user_id=user_id,
        content=content,
        image=filename
    )

    db.add(post)
    db.commit()
    db.refresh(post)

    img_url = f"http://localhost:5000/uploads/posts/{post.image}" if post.image else None

    return {
        "message": "Post created",
        "post_id": post.id,
        "image_url": img_url
    }



# EDIT POST (requires token)
@posts_router.put("/{post_id}")
async def edit_post(
    post_id: int,
    content: str = Form(...),
    image: UploadFile = File(None),
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    user_id = user["user_id"]
    # ensure owner
    if post.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not allowed to edit this post")

    # update
    post.content = content

    if image:
        # delete old image
        if post.image:
            filepath = f"uploads/posts/{post.image}"
            if os.path.exists(filepath):
                os.remove(filepath)

        # upload new image
        ext = image.filename.split(".")[-1]
        filename = f"{uuid.uuid4()}.{ext}"
        file_path = f"uploads/posts/{filename}"

        with open(file_path, "wb") as f:
            f.write(await image.read())

        post.image = filename

    db.commit()
    db.refresh(post)

    return {"message": "Post updated"}


# DELETE POST (requires token)
@posts_router.delete("/{post_id}")
def delete_post(
    post_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = user["user_id"]  # JWT user ID

    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # Ensure owner
    if post.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not allowed to delete this post")

    # Delete image if exists
    if post.image:
        filepath = f"uploads/posts/{post.image}"
        if os.path.exists(filepath):
            os.remove(filepath)

    db.delete(post)
    db.commit()

    return {"message": "Post deleted"}
#  GET POST BY ID
@posts_router.get("/{post_id}")
def get_post(
    post_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    comments = (
        db.query(Comment)
        .filter(Comment.post_id == post_id)
        .all()
    )

    # serialize post and its comments
    post_data = serialize_post(post)
    post_data["comments"] = [serialize_comment(c) for c in comments]

    return {"post": post_data}

@posts_router.get("/user/{user_id}")
def get_user_posts(
    user_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    return db.query(Post).filter(Post.user_id == user_id).order_by(Post.created_at.desc()).all()
from sqlalchemy.orm import aliased

@posts_router.get("/")
def get_all_posts(
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    # Alias for main comments only (parent_comment_id = NULL)
    ParentComment = aliased(Comment)

    posts = (
        db.query(
            Post,
            func.count(ParentComment.id).label("comments_count")
        )
        # Count only top-level comments
        .outerjoin(
            ParentComment,
            ParentComment.post_id == Post.id
        )
        .group_by(Post.id)
        .order_by(Post.created_at.desc())
        .all()
    )

    out = []
    for p, count in posts:
        pd = serialize_post(p)
        pd["comments_count"] = int(count) if count else 0
        out.append(pd)

    return {"posts": out}
