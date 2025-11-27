// -------------------- API FETCH WITH TOKEN REFRESH --------------------
async function apiFetch(url, options = {}) {
  let access = localStorage.getItem("access_token");

  options.headers = {
    ...(options.headers || {}),
    Authorization: "Bearer " + access,
  };

  let response = await fetch(url, options);

  if (response.status === 401) {
    const refreshed = await refreshAccessToken();

    if (!refreshed) {
      alert("Session expired. Please login again.");
      localStorage.clear();
      window.location.href = "index.html";
      return;
    }

    const newAccess = localStorage.getItem("access_token");
    options.headers["Authorization"] = "Bearer " + newAccess;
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
const token = localStorage.getItem("access_token");
const loggedUserId = parseInt(localStorage.getItem("user_id"));

if (!token || !loggedUserId) {
  window.location.href = "index.html";
}

// Get post ID from URL
const urlParams = new URLSearchParams(window.location.search);
const postId = urlParams.get("id");

if (!postId) {
  alert("No post ID specified");
  window.location.href = "home.html";
}

const contentInput = document.getElementById("contentInput");
const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const errorMsg = document.getElementById("errorMsg");
const saveBtn = document.getElementById("saveBtn");
const fileLabel = document.getElementById("fileLabel");
const fileInfo = document.getElementById("fileInfo");
const editForm = document.getElementById("editPostForm");
const loadingState = document.getElementById("loadingState");

// Load existing post
async function loadPost() {
  try {
    console.log("Fetching post with ID:", postId);

    const res = await apiFetch(`http://localhost:5000/posts/${postId}`, {
      headers: { "Content-Type": "application/json" },
    });

    console.log("Response status:", res.status);

    if (!res.ok) {
      throw new Error("Failed to load post");
    }

    const data = await res.json();
    console.log("Fetched data:", data);

    // The API returns {post: {...}}
    const post = data.post;
    console.log("Post object:", post);

    // Check if user owns this post
    if (parseInt(post.user_id) !== loggedUserId) {
      errorMsg.textContent = "You cannot edit this post.";
      errorMsg.classList.add("show");
      saveBtn.disabled = true;
      return;
    }

    // Set content - check both 'content' and 'text' fields
    const postContent = post.content || post.text || "";
    console.log("Post content:", postContent);
    contentInput.value = postContent;

    // Set image if exists
    if (post.image) {
      console.log("Post image:", post.image);
      imagePreview.src = post.image;
      imagePreview.style.display = "block";
    }

    // Show form, hide loading
    loadingState.style.display = "none";
    editForm.style.display = "block";
  } catch (error) {
    console.error("Error loading post:", error);
    loadingState.innerHTML =
      "<div class='error show'>Failed to load post. Please try again.</div>";
  }
}

// Preview new image
imageInput.addEventListener("change", function () {
  const file = this.files[0];
  if (file) {
    fileInfo.textContent = `✓ ${file.name}`;
    fileInfo.classList.add("success");
    fileLabel.classList.add("has-file");

    imagePreview.src = URL.createObjectURL(file);
    imagePreview.style.display = "block";
  }
});

// Save changes
editForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const content = contentInput.value.trim();
  if (!content) {
    errorMsg.textContent = "Content cannot be empty";
    errorMsg.classList.add("show");
    return;
  }

  saveBtn.classList.add("loading");
  saveBtn.disabled = true;
  errorMsg.classList.remove("show");

  try {
    const formData = new FormData();
    formData.append("content", content);

    if (imageInput.files[0]) {
      formData.append("image", imageInput.files[0]);
    }

    const res = await apiFetch(`http://localhost:5000/posts/${postId}`, {
      method: "PUT",
      body: formData,
    });

    const data = await res.json();

    if (res.ok) {
      alert("✅ Post updated successfully!");
      window.location.href = "home.html";
    } else {
      errorMsg.textContent = data.detail || "Failed to update post";
      errorMsg.classList.add("show");
      saveBtn.classList.remove("loading");
      saveBtn.disabled = false;
    }
  } catch (error) {
    console.error("Error updating post:", error);
    errorMsg.textContent = "Network error. Please try again.";
    errorMsg.classList.add("show");
    saveBtn.classList.remove("loading");
    saveBtn.disabled = false;
  }
});

// Cancel button
document.getElementById("cancelBtn").onclick = () => {
  if (confirm("Discard changes and go back?")) {
    window.location.href = "home.html";
  }
};

// Back button
document.getElementById("backBtn").onclick = () => {
  window.location.href = "home.html";
};

// Load post on page load
loadPost();
