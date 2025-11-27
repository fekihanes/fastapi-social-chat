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

const userId = localStorage.getItem("user_id");
const token = localStorage.getItem("access_token");

console.log("User ID:", userId);

if (!userId || !token) {
  alert("You are not logged in.");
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
   WEBSOCKET FOR NOTIFICATIONS
=========================== */
const socket = new WebSocket(
  `ws://localhost:5000/ws/${localStorage.getItem("user_id")}`
);

socket.onopen = () => {
  console.log("WebSocket connected for notifications");
};

socket.onmessage = (event) => {
  let payload;

  try {
    payload = JSON.parse(event.data);
  } catch {
    console.log("Non-JSON WebSocket message:", event.data);
    return;
  }

  /* Private chat notification */
  if (
    payload.event === "message" &&
    payload.data &&
    payload.data.type === "private"
  ) {
    const senderId = payload.data.sender_id;
    const senderName = payload.data.sender_name || "User";
    const msg = payload.data.message || "";

    // Don't show notification if sender is current user
    if (senderId !== currentUserId) {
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

  /* Global chat notification */
  if (
    payload.event === "message" &&
    payload.data &&
    payload.data.type !== "private"
  ) {
    const senderId = payload.data.sender_id;
    const senderName = payload.data.sender_name || "User";
    const msg = payload.data.message || "";

    // Don't show notification if sender is current user
    if (senderId !== currentUserId) {
      showToast(
        `🌍 ${senderName}: ${msg.substring(0, 40)}${
          msg.length > 40 ? "..." : ""
        }`,
        () => {
          window.location.href = "global_chat.html";
        }
      );
    }
  }
};

socket.onerror = (error) => {
  console.error("WebSocket error:", error);
};

socket.onclose = () => {
  console.log("WebSocket disconnected");
};

const nameInput = document.getElementById("nameInput");
const saveBtn = document.getElementById("saveBtn");
const avatarEdit = document.getElementById("avatarEdit");

// LOAD USER DATA
async function loadUserData() {
  try {
    const res = await apiFetch(`http://localhost:5000/users/${userId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      throw new Error("Failed to load user data");
    }

    const user = await res.json();
    console.log("User data loaded:", user);

    const currentName = user.name || user.username || "";
    nameInput.value = currentName;

    // Update avatar
    if (currentName) {
      avatarEdit.textContent = currentName.charAt(0).toUpperCase();
    }

    // Update local storage with current username
    if (user.username) {
      localStorage.setItem("username", user.username);
    }
  } catch (error) {
    console.error("Error loading user:", error);
    alert("Failed to load profile data");
  }
}

// Update avatar preview when typing
nameInput.addEventListener("input", function () {
  const value = this.value.trim();
  if (value) {
    avatarEdit.textContent = value.charAt(0).toUpperCase();
  }
});

// SAVE USER DATA
document.getElementById("editProfileForm").onsubmit = async (e) => {
  e.preventDefault();

  const newName = nameInput.value.trim();
  if (!newName) {
    alert("Username cannot be empty");
    return;
  }

  // Show loading
  saveBtn.classList.add("loading");
  saveBtn.disabled = true;

  try {
    // Create FormData to match backend expectation
    const formData = new FormData();
    formData.append("name", newName);

    console.log("Updating user with name:", newName);

    const res = await apiFetch(`http://localhost:5000/users/${userId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        // Don't set Content-Type for FormData, browser will set it
      },
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      console.log("Update response:", data);

      // Update localStorage
      localStorage.setItem("username", newName);

      alert("✅ Profile updated successfully!");
      window.location.href = `user_details.html?id=${userId}`;
    } else {
      const error = await res.json();
      console.error("Update failed:", error);
      alert(error.detail || "Error updating profile");
      saveBtn.classList.remove("loading");
      saveBtn.disabled = false;
    }
  } catch (error) {
    console.error("Network error:", error);
    alert("Network error while updating profile");
    saveBtn.classList.remove("loading");
    saveBtn.disabled = false;
  }
};

// BACK BUTTON
document.getElementById("backToProfile").onclick = () => {
  window.location.href = `user_details.html?id=${userId}`;
};

// CANCEL BUTTON
document.getElementById("cancelBtn").onclick = () => {
  if (confirm("Discard changes and go back?")) {
    window.location.href = `user_details.html?id=${userId}`;
  }
};

// Load user data on page load
loadUserData();
