from fastapi import APIRouter, WebSocket, Depends, WebSocketDisconnect
from sqlalchemy.orm import Session
from app.models.models import ChatMessage, get_db

ws_router = APIRouter()


# ----------------------------------------------------------------------
#   CONNECTION MANAGER
# ----------------------------------------------------------------------
class ConnectionManager:
    def __init__(self):
        self.active: dict[int, WebSocket] = {}

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active[user_id] = websocket

        # Notify everybody user is now online
        await self.broadcast_event("connected", {
            "user_id": user_id,
            "sender_id": user_id,
        })

    def disconnect(self, user_id: int):
        self.active.pop(user_id, None)

    async def send_event(self, websocket: WebSocket, event: str, data: dict):
        await websocket.send_json({"event": event, "data": data})

    async def send_private(self, user_id: int, event: str, data: dict):
        if user_id in self.active:
            await self.active[user_id].send_json({"event": event, "data": data})

    async def broadcast_event(self, event: str, data: dict):
        for ws in self.active.values():
            await ws.send_json({"event": event, "data": data})


manager = ConnectionManager()


# ----------------------------------------------------------------------
#   WEBSOCKET CHAT
# ----------------------------------------------------------------------
@ws_router.websocket("/ws/{user_id}")
async def websocket_chat(websocket: WebSocket, user_id: int, db: Session = Depends(get_db)):
    await manager.connect(user_id, websocket)

    try:
        while True:
            data = await websocket.receive_json()

            event_type = data.get("event")
            message = data.get("message")
            receiver = data.get("receiver_id")            # None = global chat
            sender_id = user_id
            send_time = data.get("send_time")
            sender_name = data.get("send_name")

            # ------------------------------------------------------------------
            #   TYPING EVENT
            # ------------------------------------------------------------------
            if event_type == "typing":
                await manager.broadcast_event("typing", {
                    "sender_id": sender_id,
                    "user_id": sender_id,
                    "send_time": send_time,
                    "send_name": sender_name
                })
                continue

            # ------------------------------------------------------------------
            #   MESSAGE EVENT
            # ------------------------------------------------------------------
            if event_type == "message":
                saved = ChatMessage(
                    sender_id=sender_id,
                    receiver_id=receiver,
                    message=message
                )
                db.add(saved)
                db.commit()
                db.refresh(saved)

                snippet = (message[:50] + "...") if message and len(message) > 50 else (message or "")

                # --------------------------------------------------------------
                #   GLOBAL CHAT
                # --------------------------------------------------------------
                if receiver is None:
                    await manager.broadcast_event("message", {
                        "type": "global",
                        "sender_id": sender_id,
                        "sender_name": sender_name,
                        "message": message,
                        "send_time": send_time,
                        "created_at": str(saved.created_at)
                    })

                # --------------------------------------------------------------
                #   PRIVATE CHAT
                # --------------------------------------------------------------
                else:
                    # Message to receiver
                    await manager.send_private(receiver, "message", {
                        "type": "private",
                        "sender_id": sender_id,
                        "receiver_id": receiver,
                        "sender_name": sender_name,
                        "message": message,
                        "send_time": send_time,
                        "created_at": str(saved.created_at)
                    })

                    # Echo message back to sender
                    await manager.send_private(sender_id, "message", {
                        "type": "private",
                        "sender_id": sender_id,
                        "receiver_id": receiver,
                        "sender_name": sender_name,
                        "message": message,
                        "send_time": send_time,
                        "created_at": str(saved.created_at)
                    })

                    # Notification toast for receiver
                    await manager.send_private(receiver, "notify", {
                        "sender_id": sender_id,
                        "sender_name": sender_name,
                        "snippet": snippet,
                        "send_time": send_time
                    })

    except WebSocketDisconnect:
        manager.disconnect(user_id)

        # Notify all users that someone disconnected
        await manager.broadcast_event("disconnected", {
            "user_id": user_id,
            "sender_id": user_id,
            "send_time": None,
            "send_name": None
        })


# ----------------------------------------------------------------------
#   GET GLOBAL MESSAGES (REST API)
# ----------------------------------------------------------------------
@ws_router.get("/messages/global")
def get_global_messages(db: Session = Depends(get_db)):
    msgs = db.query(ChatMessage).filter(ChatMessage.receiver_id == None).all()
    return msgs


# ----------------------------------------------------------------------
#   GET PRIVATE MESSAGES (REST API)
# ----------------------------------------------------------------------
@ws_router.get("/messages/{user1}/{user2}")
def get_private_messages(user1: int, user2: int, db: Session = Depends(get_db)):
    msgs = db.query(ChatMessage).filter(
        ((ChatMessage.sender_id == user1) & (ChatMessage.receiver_id == user2))
        | ((ChatMessage.sender_id == user2) & (ChatMessage.receiver_id == user1))
    ).order_by(ChatMessage.created_at.asc()).all()

    return msgs
