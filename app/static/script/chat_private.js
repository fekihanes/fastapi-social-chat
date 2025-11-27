// -------------------- API FETCH WITH TOKEN REFRESH --------------------
async function apiFetch(url, options = {}) {
  let access = localStorage.getItem("access_token");

  options.headers = {
    ...(options.headers || {}),
    Authorization: "Bearer " + access,
  };

  let response = await fetch(url, options);

  // access token expired → try refresh
  if (response.status === 401) {
    const refreshed = await refreshAccessToken();

    if (!refreshed) {
      alert("Session expired. Please login again.");
      localStorage.clear();
      window.location.href = "index.html";
      return;
    }

    // new access token
    const newAccess = localStorage.getItem("access_token");
    options.headers["Authorization"] = "Bearer " + newAccess;

    // retry request
    response = await fetch(url, options);
  }

  return response;
}

async function refreshAccessToken() {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return false;

  try {
    const res = await fetch("http://127.0.0.1:5000/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });

    if (!res.ok) return false;

    const data = await res.json();
    localStorage.setItem("access_token", data.access_token);

    return true;
  } catch (error) {
    console.error("Token refresh failed:", error);
    return false;
  }
}

// Get user info from localStorage
const storedUserId = localStorage.getItem("user_id");
const storedUserName = localStorage.getItem("username");
const token = localStorage.getItem("access_token");
const userId = storedUserId ? parseInt(storedUserId, 10) : null;
const userName = storedUserName || "User";

if (!userId || !token) {
  console.warn("No user_id or token in localStorage. Redirecting to login.");
  window.location.href = "index.html";
}

// Update current user display
document.getElementById("currentUserName").textContent = userName;
document.getElementById("currentUserAvatar").textContent = userName
  .charAt(0)
  .toUpperCase();

// Navbar buttons: profile and logout
const userDetailsBtnEl = document.getElementById("userDetailsBtn");
const logoutBtnEl = document.getElementById("logoutBtn");
if (userDetailsBtnEl)
  userDetailsBtnEl.onclick = () => {
    window.location.href = "/static/view/user_details.html?id=" + userId;
  };
if (logoutBtnEl)
  logoutBtnEl.onclick = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user_id");
    localStorage.removeItem("username");
    window.location.href = "index.html";
  };

// Get receiver from URL
const url = new URL(window.location.href);
const receiverId = url.searchParams.get("user_id");
let receiverName = "";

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
   WEBSOCKET FOR NOTIFICATIONS
=========================== */
const socket = new WebSocket(`ws://localhost:5000/ws/${userId}`);

const messagesBox = document.getElementById("messages");
const input = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const chatStatus = document.getElementById("chatStatus");

// Format time
function formatTime() {
  const now = new Date();
  return now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Add message to chat
function addMessage(text, senderId, senderName, isMe = false) {
  const noChat = messagesBox.querySelector(".no-chat-selected");
  if (noChat) noChat.remove();

  const div = document.createElement("div");
  div.className = isMe ? "msg me" : "msg";

  const senderSpan = document.createElement("span");
  senderSpan.className = "msg-sender";
  senderSpan.textContent = isMe ? "You" : senderName;
  if (!isMe) {
    senderSpan.style.cursor = "pointer";
    senderSpan.onclick = (e) => {
      e.stopPropagation();
      window.location.href = `user_details.html?id=${senderId}`;
    };
  };

  div.appendChild(senderSpan);

  const msgText = document.createElement("span");
  msgText.className = "msg-text";
  msgText.textContent = text;
  div.appendChild(msgText);

  const timeSpan = document.createElement("span");
  timeSpan.className = "msg-time";
  timeSpan.textContent = formatTime();
  div.appendChild(timeSpan);

  messagesBox.appendChild(div);
  messagesBox.scrollTop = messagesBox.scrollHeight;
}

// Load users for carousel and contacts
async function loadUsers() {
  try {
    // Load all users for carousel
    const allUsersRes = await apiFetch(`http://localhost:5000/users`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
    const allUsers = await allUsersRes.json();

    // Load chat contacts for sidebar
    const contactsRes = await apiFetch(
      `http://localhost:5000/users/chat/contacts/${userId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );
    const chatContacts = await contactsRes.json();

    // Populate carousel with ALL users
    const carousel = document.getElementById("userCarousel");
    carousel.innerHTML = "";

    allUsers.forEach((u) => {
      const isActive = receiverId && u.id === parseInt(receiverId);

      // Get user name with fallback
      const displayName = u.name || u.username || `User ${u.id}`;
      const avatarLetter = displayName.charAt(0).toUpperCase();

      // Add to carousel
      const carouselCard = document.createElement("div");
      carouselCard.className = "user-card" + (isActive ? " active" : "");
      carouselCard.innerHTML = `
                <div class="user-avatar">${avatarLetter}</div>
                <div class="user-name">${displayName}</div>
            `;
      carouselCard.onclick = () => {
        window.location.href = `chat_private.html?user_id=${u.id}`;
      };
      carousel.appendChild(carouselCard);

      // Store receiver name if active
      if (isActive && !receiverName) {
        receiverName = displayName;
      }
    });

    // Populate contacts sidebar with CHAT CONTACTS ONLY
    const contactsList = document.getElementById("contactsList");
    contactsList.innerHTML = "";

    if (chatContacts.length === 0) {
      contactsList.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #999; font-size: 14px;">
                    <div style="font-size: 40px; margin-bottom: 10px;">💬</div>
                    <p>No conversations yet</p>
                    <p style="font-size: 12px; margin-top: 5px;">Select a user above to start chatting</p>
                </div>
            `;
    } else {
      chatContacts.forEach((u) => {
        const isActive = receiverId && u.id === parseInt(receiverId);

        // Get user name with fallback
        const displayName = u.name || u.username || `User ${u.id}`;
        const avatarLetter = displayName.charAt(0).toUpperCase();

        // Add to sidebar
        const contactItem = document.createElement("div");
        contactItem.className = "contact-item" + (isActive ? " active" : "");
        contactItem.innerHTML = `
                    <div class="contact-avatar">${avatarLetter}</div>
                    <div class="contact-info">
                        <div class="contact-name">${displayName}</div>
                        <div class="contact-status">Recent chat</div>
                    </div>
                `;
        contactItem.onclick = () => {
          window.location.href = `chat_private.html?user_id=${u.id}`;
        };
            const nameEl = contactItem.querySelector(".contact-name");
    nameEl.addEventListener("click", (e) => {
        e.stopPropagation(); // prevent parent click
        window.location.href = `user_details.html?id=${u.id}`;
    });

        contactsList.appendChild(contactItem);

        // Store receiver name if active
        if (isActive) {
          receiverName = displayName;
        }
      });
    }
  } catch (error) {
    console.error("Error loading users:", error);
    document.getElementById("userCarousel").innerHTML =
      "<div class='loading'>Error loading users</div>";
    document.getElementById("contactsList").innerHTML =
      "<div class='loading'>Error loading contacts</div>";
  }
}

// Load previous messages
async function loadMessages() {
  if (!receiverId) return;

  try {
    const res = await apiFetch(
      `http://localhost:5000/messages/${userId}/${receiverId}`
    );
    const msgs = await res.json();

    messagesBox.innerHTML = "";

    if (msgs.length === 0) {
      const noMsgs = document.createElement("div");
      noMsgs.className = "msg system";
      noMsgs.innerHTML = `<span class="msg-text">No messages yet. Start the conversation!</span>`;
      messagesBox.appendChild(noMsgs);
    } else {
      msgs.forEach((m) => {
        const isMe = m.sender_id === userId;
        const name = isMe ? userName : receiverName;
        addMessage(m.message, m.sender_id, name, isMe);
      });
    }
  } catch (error) {
    console.error("Error loading messages:", error);
  }
}

// Initialize
loadUsers().then(() => {
  if (receiverId) {
    document.getElementById(
      "chatWithLabel"
    ).textContent = `Chat with ${receiverName}`;
    chatStatus.textContent = "Connected";
    input.disabled = false;
    sendBtn.disabled = false;
    loadMessages();
  }
});

// WebSocket handlers
socket.onopen = () => {
  console.log("WebSocket connected for notifications");
  if (receiverId) {
    chatStatus.textContent = "Connected";
  }
};

socket.onmessage = (event) => {
  let payload;

  try {
    payload = JSON.parse(event.data);
  } catch {
    console.log("Non-JSON WebSocket message:", event.data);
    return;
  }

  // Handle incoming messages
  if (payload.event === "message" && payload.data) {
    const senderId = payload.data.sender_id;
    const message = payload.data.message;
    const type = payload.data.type;
    const senderName = payload.data.sender_name || "User";

    // If it's a private message for this chat, display it
    if (type === "private" && senderId === parseInt(receiverId)) {
      addMessage(message, senderId, receiverName, false);
    }

    // Show toast notification for messages from other users in other chats
    if (senderId !== userId) {
      if (type === "private" && senderId !== parseInt(receiverId)) {
        // Private message from someone else (not current chat)
        showToast(
          `💬 ${senderName}: ${message.substring(0, 40)}${
            message.length > 40 ? "..." : ""
          }`,
          () => {
            window.location.href = `chat_private.html?user_id=${senderId}`;
          }
        );
      } else if (type !== "private") {
        // Global chat message
        showToast(
          `🌍 ${senderName}: ${message.substring(0, 40)}${
            message.length > 40 ? "..." : ""
          }`,
          () => {
            window.location.href = "global_chat.html";
          }
        );
      }
    }
  }
};

socket.onerror = (error) => {
  console.error("WebSocket error:", error);
  chatStatus.textContent = "Connection error";
};

socket.onclose = () => {
  console.log("WebSocket disconnected");
  chatStatus.textContent = "Disconnected";
};

// Send message
function sendMessage() {
  if (!receiverId) {
    alert("Please select a contact first");
    return;
  }

  const text = input.value.trim();
  if (!text) return;

  const payload = {
    event: "message",
    message: text,
    receiver_id: parseInt(receiverId),
  };

  socket.send(JSON.stringify(payload));
  addMessage(text, userId, userName, true);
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

// Focus input if chat is active
if (receiverId) {
  window.addEventListener("load", () => {
    input.focus();
  });
}
