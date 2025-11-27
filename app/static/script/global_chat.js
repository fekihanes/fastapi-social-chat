// Read user id and name from localStorage
const storedUserId = localStorage.getItem("user_id");
const storedUserName = localStorage.getItem("username");
const userId = storedUserId ? parseInt(storedUserId, 10) : null;
const userName = storedUserName || "Me";

if (!userId) {
  console.warn("No user_id in localStorage. Redirecting to login.");
  window.location.href = "index.html";
}

/* ===========================
     Inject CSS Toast Dynamically
  =========================== */
(function () {
  const css = `
        .toast {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: rgba(17, 25, 40, 0.95);
            backdrop-filter: blur(12px);
            color: white;
            padding: 16px 20px;
            border-radius: 16px;
            font-size: 14px;
            font-weight: 500;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.1);
            z-index: 99999;
            cursor: pointer;
            opacity: 0;
            transform: translateX(100px);
            transition: all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55);
            max-width: 350px;
            border-left: 3px solid #667eea;
        }
        .toast.show {
            opacity: 1;
            transform: translateX(0);
        }
        .toast:hover {
            transform: translateX(-5px);
            box-shadow: 0 15px 50px rgba(102, 126, 234, 0.4), 0 0 0 1px rgba(255,255,255,0.15);
            border-left-color: #764ba2;
        }
        .toast::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
            border-radius: 16px;
            pointer-events: none;
        }
    `;
  const style = document.createElement("style");
  style.appendChild(document.createTextNode(css));
  document.head.appendChild(style);
})();

/* ===========================
     UNIVERSAL TOAST FUNCTION
  =========================== */
function showToast(message, onClick = null) {
  const toast = document.createElement("div");
  toast.classList.add("toast");
  toast.innerText = message;

  if (onClick) {
    toast.onclick = onClick;
  }

  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 50);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 4200);
}

/* ===========================
     WEBSOCKET CONNECTION
  =========================== */
const socket = new WebSocket(`ws://localhost:5000/ws/${userId}`);

const messagesBox = document.getElementById("messages");
const input = document.getElementById("messageInput");
const statusText = document.getElementById("statusText");
const sendBtn = document.getElementById("sendBtn");

// Format time
function formatTime() {
  const now = new Date();
  return now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Add chat message
function addChatMessage(
  senderName,
  senderId,
  text,
  isMe = false,
  isSystem = false
) {
  const div = document.createElement("div");

  if (isSystem) {
    div.className = "msg system";
    div.innerHTML = `<span class="msg-text">${text}</span>`;
  } else {
    div.className = isMe ? "msg me" : "msg";

    if (!isMe) {
      const nameSpan = document.createElement("span");
      nameSpan.className = "sender-name";
      nameSpan.textContent = senderName;
      nameSpan.onclick = () => {
        window.location.href = `user_details.html?id=${senderId}`;
      };
      div.appendChild(nameSpan);
    }

    const msgText = document.createElement("span");
    msgText.className = "msg-text";
    msgText.textContent = text;
    div.appendChild(msgText);

    const timeSpan = document.createElement("span");
    timeSpan.className = "msg-time";
    timeSpan.textContent = formatTime();
    div.appendChild(timeSpan);
  }

  messagesBox.appendChild(div);
  messagesBox.scrollTop = messagesBox.scrollHeight;
}

// WebSocket event handlers
socket.onopen = () => {
  console.log("WebSocket connected for notifications");
  statusText.textContent = "Connected";
  addChatMessage("", 0, "🎉 Connected to Global Chat", false, true);
};

socket.onmessage = (event) => {
  let payload;

  try {
    payload = JSON.parse(event.data);
  } catch {
    console.log("Non-JSON WebSocket message:", event.data);
    addChatMessage("", 0, event.data, false, true);
    return;
  }

  // Handle global chat messages
  if (payload.event === "message" && payload.data) {
    const senderId = payload.data.sender_id;
    const senderName = payload.data.sender_name || "User";
    const msg = payload.data.message;
    const type = payload.data.type;

    // If it's a global message (not private), display it in chat
    if (type !== "private") {
      const isMe = senderId === userId;
      addChatMessage(senderName, senderId, msg, isMe);
    }

    // Show toast for private messages from other users
    if (type === "private" && senderId !== userId) {
      showToast(
        `💬 ${senderName}: ${msg.substring(0, 40)}${
          msg.length > 40 ? "..." : ""
        }`,
        () => {
          window.location.href = `chat_private.html?user_id=${senderId}`;
        }
      );
    }
  }
};

socket.onerror = (error) => {
  console.error("WebSocket error:", error);
  statusText.textContent = "Connection error";
  showToast("⚠️ Connection error");
};

socket.onclose = () => {
  console.log("WebSocket disconnected");
  statusText.textContent = "Disconnected";
  addChatMessage("", 0, "❌ Disconnected from chat", false, true);
};

// Send message function
function sendMessage() {
  const text = input.value.trim();
  if (!text) return;

  const payload = {
    event: "message",
    message: text,
    receiver_id: null,
    send_name: userName,
    send_time: new Date().toISOString(),
  };

  socket.send(JSON.stringify(payload));
  addChatMessage(userName, userId, text, true);
  input.value = "";
}

// Send button click
sendBtn.onclick = sendMessage;

// Enter key to send
input.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Private chat button
document.getElementById("privateChatBtn").onclick = () => {
  window.location.href = "chat_private.html";
};

// Logout & profile handlers
document.getElementById("logoutBtn").onclick = () => {
  localStorage.clear();
  window.location.href = "/static/view/index.html";
};

document.getElementById("userDetailsBtn").onclick = () => {
  const id = localStorage.getItem("user_id");
  if (id) window.location.href = `/static/view/user_details.html?id=${id}`;
};

// Load messages on page load
async function loadMessages() {
  try {
    const res = await fetch(`http://localhost:5000/messages/global`);
    const msgs = await res.json();

    const typingIndicator = messagesBox.querySelector(".typing-indicator");
    if (typingIndicator) typingIndicator.remove();

    if (msgs.length === 0) {
      const noMsgs = document.createElement("div");
      noMsgs.className = "msg system";
      noMsgs.innerHTML = `<span class="msg-text">No messages yet. Start the conversation!</span>`;
      messagesBox.appendChild(noMsgs);
    } else {
      msgs.forEach((m) => {
        const isMe = m.sender_id === userId;
        const senderName = isMe ? userName : m.sender_name || "User";
        addChatMessage(senderName, m.sender_id, m.message, isMe);
      });
    }
  } catch (error) {
    console.error("Error loading messages:", error);
  }
}

// Focus input and load messages on page load
window.addEventListener("load", () => {
  loadMessages();
  input.focus();
});
