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

const API_URL = "http://127.0.0.1:5000";

// Get user ID from URL
const urlParams = new URLSearchParams(window.location.search);
const viewUserId = urlParams.get("id");

// Get current user info
const currentUserId = localStorage.getItem("user_id");
const token = localStorage.getItem("access_token");

console.log("View User ID:", viewUserId);
console.log("Current User ID:", currentUserId);

if (!viewUserId) {
  alert("No user ID specified");
  window.location.href = "home.html";
}

if (!token) {
  window.location.href = "index.html";
}

// Load User Info
async function loadUser() {
  try {
    const res = await apiFetch(`${API_URL}/users/${viewUserId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      throw new Error("Failed to load user");
    }

    const data = await res.json();
    console.log("User data:", data);

    const displayName = data.name || data.username || `User ${data.id}`;

    document.getElementById("userId").textContent = data.id;
    document.getElementById("userName").textContent = displayName;
    document.getElementById("userEmail").textContent = data.email || "No email";
    document.getElementById("profileAvatar").textContent = displayName
      .charAt(0)
      .toUpperCase();

    // Add action buttons
    const actionsDiv = document.getElementById("profileActions");
    actionsDiv.innerHTML = "";

    if (parseInt(currentUserId) === parseInt(data.id)) {
      // Own profile - show edit button
      const editBtn = document.createElement("button");
      editBtn.className = "btn-edit";
      editBtn.innerHTML = "✏️ Edit Profile";
      editBtn.onclick = () => {
        window.location.href = `edit_profile.html?id=${data.id}`;
      };
      actionsDiv.appendChild(editBtn);
    } else {
      // Other user's profile - show message button
      const messageBtn = document.createElement("button");
      messageBtn.className = "btn-message";
      messageBtn.innerHTML = "💬 Send Message";
      messageBtn.onclick = () => {
        window.location.href = `chat_private.html?user_id=${data.id}`;
      };
      actionsDiv.appendChild(messageBtn);
    }
  } catch (error) {
    console.error("Error loading user:", error);
    alert("Failed to load user information");
  }
}

// Load User Posts
async function loadPosts() {
  try {
    const res = await apiFetch(`${API_URL}/posts/user/${viewUserId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!res.ok) {
      throw new Error("Failed to load posts");
    }

    const posts = await res.json();
    console.log("Posts:", posts);

    const container = document.getElementById("postsList");
    container.innerHTML = "";

    // Update posts count
    document.getElementById("postsCount").textContent = posts.length;

    if (posts.length === 0) {
      container.innerHTML = `
                        <div class="no-posts">
                            <div class="no-posts-icon">📝</div>
                            <h3>No posts yet</h3>
                            <p>This user hasn't shared anything yet.</p>
                        </div>
                    `;
      return;
    }

    posts.forEach((post) => {
      const postCard = document.createElement("div");
      postCard.className = "post-card";

      postCard.innerHTML = `
                        <div class="post-content">${
                          post.content || "No content"
                        }</div>
                        ${
                          post.image
                            ? `<img src="http://127.0.0.1:5000/uploads/posts/${post.image}" class="post-image" alt="Post image">`
                            : ""
                        }
                        <div class="post-meta">
                            <div class="post-date">
                                ${
                                  post.created_at
                                    ? new Date(
                                        post.created_at
                                      ).toLocaleDateString()
                                    : "Unknown date"
                                }
                            </div>
                            <div class="post-actions" id="actions-${
                              post.id
                            }"></div>
                        </div>
                    `;

      const actionsDiv = postCard.querySelector(`#actions-${post.id}`);

      // Only show edit/delete if it's the current user's post
      if (parseInt(currentUserId) === parseInt(post.user_id)) {
        const btnEdit = document.createElement("button");
        btnEdit.className = "btn-post-edit";
        btnEdit.textContent = "✏️ Edit";
        btnEdit.onclick = () => {
          window.location.href = `edit_post.html?id=${post.id}`;
        };

        const btnDelete = document.createElement("button");
        btnDelete.className = "btn-post-delete";
        btnDelete.textContent = "🗑️ Delete";
        btnDelete.onclick = () => deletePost(post.id);

        actionsDiv.appendChild(btnEdit);
        actionsDiv.appendChild(btnDelete);
      }

      container.appendChild(postCard);
    });
  } catch (error) {
    console.error("Error loading posts:", error);
    document.getElementById("postsList").innerHTML = `
                    <div class="no-posts">
                        <div class="no-posts-icon">⚠️</div>
                        <h3>Error loading posts</h3>
                        <p>Could not load posts for this user.</p>
                    </div>
                `;
  }
}

// Delete Post
async function deletePost(postId) {
  if (!confirm("Are you sure you want to delete this post?")) return;

  try {
    const res = await apiFetch(`${API_URL}/posts/${postId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (res.ok) {
      alert("Post deleted successfully!");
      loadPosts();
    } else {
      alert("Failed to delete post");
    }
  } catch (error) {
    console.error("Error deleting post:", error);
    alert("Error deleting post");
  }
}
document.getElementById("logoutBtn").onclick = () => {
  localStorage.clear();
  window.location.href = "index.html";
};

// Initialize
loadUser();
loadPosts();
