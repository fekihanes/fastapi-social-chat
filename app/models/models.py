from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, Text, create_engine, Column, Integer, String, func
from sqlalchemy.orm import declarative_base, sessionmaker, relationship, backref

from config import Config

# Database setup
DATABASE_URL = Config.SQLALCHEMY_DATABASE_URI
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# User model
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True)
    email = Column(String(50), unique=True, index=True)
    password = Column(String(255))
    role = Column(String(20), default="user")
    is_active = Column(Integer, default=1)
    email_verified = Column(Integer, default=0)
    refresh_token = Column(String(255), nullable=True)

class Post(Base):
    __tablename__ = "posts"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    content = Column(Text)
    image = Column(String(255), nullable=True)  
    created_at = Column(DateTime, default=datetime.utcnow)

    # When a user is deleted, delete their posts
    user = relationship("User", backref=backref("posts", cascade="all, delete"))
class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True)
    post_id = Column(Integer, ForeignKey("posts.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    parent_comment_id = Column(Integer, ForeignKey("comments.id"), nullable=True)
    content = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    # When a user is deleted, delete their comments
    user = relationship("User", backref=backref("comments", cascade="all, delete"))
    # When a post is deleted, delete its comments
    post = relationship("Post", backref=backref("comments", cascade="all, delete"))
    # Self-referential relationship: a comment can have child comments
    children = relationship(
        "Comment",
        backref=backref("parent", remote_side=[id]),
        cascade="all, delete"
    )
class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(Integer, nullable=False)
    receiver_id = Column(Integer, nullable=True)  # NULL = global chat
    message = Column(String(500), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# Create tables
Base.metadata.create_all(bind=engine)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
