// ==================== API & AUTH ====================
async function apiFetch(url, options = {}) {
  let access = localStorage.getItem("access_token");
  options.headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${access}`,
  };

  let response = await fetch(url, options);
  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) {
      alert("Session expired");
      localStorage.clear();
      location.href = "index.html";
      return;
    }
    options.headers["Authorization"] = `Bearer ${localStorage.getItem(
      "access_token"
    )}`;
    response = await fetch(url, options);
  }
  return response;
}

async function refreshAccessToken() {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return false;
  const res = await fetch("http://127.0.0.1:5000/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  localStorage.setItem("access_token", data.access_token);
  return true;
}

const currentUserId = parseInt(localStorage.getItem("user_id"));
if (!localStorage.getItem("access_token") || !currentUserId)
  location.href = "index.html";

// ==================== TOAST ====================
(function () {
  const css = `.toast{position:fixed;bottom:20px;right:20px;background:rgba(17,25,40,.95);backdrop-filter:blur(12px);color:#fff;padding:16px 24px;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.3);z-index:9999;opacity:0;transform:translateX(100px);transition:all .4s cubic-bezier(.68,-.55,.265,1.55);max-width:350px;border-left:4px solid #667eea;cursor:pointer}.toast.show{opacity:1;transform:translateX(0)}`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
})();

function showToast(msg, cb = null) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  if (cb) t.onclick = cb;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("show"), 50);
  setTimeout(() => {
    t.classList.remove("show");
    setTimeout(() => t.remove(), 400);
  }, 4200);
}

// ==================== WEBSOCKET NOTIFS ====================
const socket = new WebSocket(`ws://localhost:5000/ws/${currentUserId}`);
socket.onmessage = (e) => {
  let p;
  try {
    p = JSON.parse(e.data);
  } catch {
    return;
  }
  if (p.event !== "message") return;
  const d = p.data;
  if (d.sender_id == currentUserId) return;
  const short =
    d.message.substring(0, 40) + (d.message.length > 40 ? "..." : "");
  if (d.type === "private") {
    showToast(
      ` ${d.sender_name || "User"}: ${short}`,
      () => (location.href = `chat_private.html?user_id=${d.sender_id}`)
    );
  } else {
    showToast(
      ` ${d.sender_name || "User"}: ${short}`,
      () => (location.href = "global_chat.html")
    );
  }
};

// ==================== FILE INPUT UI ====================
// File input handler
const fileInput = document.getElementById("postImage");
const fileLabel = document.getElementById("fileLabel");
const fileInfo = document.getElementById("fileInfo");

fileInput.addEventListener("change", function () {
  if (this.files && this.files[0]) {
    const fileName = this.files[0].name;
    fileInfo.textContent = `✓ ${fileName}`;
    fileInfo.classList.add("success");
    fileLabel.classList.add("has-file");
  } else {
    fileInfo.textContent = "Choose an image (optional)";
    fileInfo.classList.remove("success");
    fileLabel.classList.remove("has-file");
  }
});

// ==================== LOAD POSTS ====================
const postsContainer = document.getElementById("postsContainer");
let page = 0,
  loading = false,
  hasMore = true;
const limit = 5;

async function loadPosts(append = false) {
  if (loading || !hasMore) return;
  loading = true;

  // if (!append) postsContainer.innerHTML = '<div class="loading">Loading posts...</div>';

  const res = await apiFetch(
    `http://127.0.0.1:5000/posts/?skip=${page * limit}&limit=${limit}`
  );
  const data = await res.json();

  if (append)
    document.querySelectorAll("#loadingMore").forEach((el) => el.remove());

  if (data.posts.length === 0) {
    hasMore = false;
    if (page === 0)
      postsContainer.innerHTML =
        '<div class="loading">No posts yet. Be the first!</div>';
    loading = false;
    return;
  }
  if (data.posts.length < limit) hasMore = false;

  for (const post of data.posts) {
    const userRes = await apiFetch(
      `http://127.0.0.1:5000/users/${post.user_id}`
    );
    const user = await userRes.json();
    const isOwn = post.user_id === currentUserId;

    const card = document.createElement("div");
    card.className = "post-card";
    card.innerHTML = `
                    <div class="post-header">
                        <div class="post-user" onclick="location.href='user_details.html?id=${
                          post.user_id
                        }'">
                            ${user.name || user.username || "User"}
                        </div>
                            <div class="post-actions" id="actions-${
                              post.id
                            }"></div>
                    </div>
                    <div class="post-content">${post.content}</div>
                    ${
                      post.image
                        ? `<img src="${post.image}" class="post-image" onclick="window.open(this.src,'_blank')">`
                        : ""
                    }
                    <button class="toggleCommentsBtn">Comments (${
                      post.comments_count || 0
                    })</button>
                    <div class="comments-dropdown" style="display:none;"></div>
                `;
    postsContainer.appendChild(card);

    // DELETE button only for own posts (no edit anymore)
    if (isOwn) {
      const actionsDiv = card.querySelector(`#actions-${post.id}`);

      const editBtn = document.createElement("button");
      editBtn.className = "btn-icon btn-edit";
      editBtn.innerHTML = "✏️";
      editBtn.title = "Edit post";
      editBtn.onclick = () => {
        window.location.href = `edit_post.html?id=${post.id}`;
      };

      const deleteBtn = document.createElement("button");
      deleteBtn.className = "btn-icon btn-delete";
      deleteBtn.innerHTML = "🗑️";
      deleteBtn.title = "Delete post";
      deleteBtn.onclick = () => deletePost(post.id);

      actionsDiv.appendChild(editBtn);
      actionsDiv.appendChild(deleteBtn);
    }

    // ==================== COMMENTS & REPLIES ====================
    const dropdown = card.querySelector(".comments-dropdown");
    const toggleBtn = card.querySelector(".toggleCommentsBtn");

    toggleBtn.onclick = async () => {
      if (dropdown.style.display === "block") {
        dropdown.style.display = "none";
        dropdown.innerHTML = "";
        return;
      }

      dropdown.style.display = "block";
      dropdown.innerHTML =
        '<div style="padding:12px;text-align:center;color:#888;">Loading comments...</div>';

      // Récupère TOUS les commentaires du post
      const comRes = await apiFetch(
        `http://127.0.0.1:5000/comments/post/${post.id}`
      );
      const commentsData = await comRes.json();
      console.log(commentsData);

      // Séparation claire
      const rootComments = commentsData.comments.filter(
        (c) => c.parent_comment_id === null
      );
      const replies = commentsData.comments.filter(
        (c) => c.parent_comment_id !== null
      );

      dropdown.innerHTML = "";

      // Fonction de rendu récursif
      const renderComment = async (c, depth = 0) => {
        const userRes = await apiFetch(
          `http://127.0.0.1:5000/users/${c.user_id}`
        );
        const u = await userRes.json();

        const div = document.createElement("div");
        div.className = depth ? "comment reply" : "comment";
        div.innerHTML = `
                            <strong>${u.name || u.username}</strong>: ${
          c.content
        }
                        `;

        // Zone de réponse
        div.onclick = () => {
          const existing = div.querySelector(".reply-box");
          if (existing) {
            existing.remove();
            return;
          }

          const box = document.createElement("div");
          box.className = "reply-box";
          box.innerHTML = `
                                <input type="text" placeholder="Reply..." />
                                <button>Send</button>
                            `;
          div.appendChild(box);
          const inp = box.querySelector("input");
          inp.focus();

          const send = async () => {
            const text = inp.value.trim();
            if (!text) return;
            const fd = new FormData();
            fd.append("content", text);
            const r = await apiFetch(
              `http://127.0.0.1:5000/comments/reply/${c.id}`,
              { method: "POST", body: fd }
            );
            if (r.ok) {
              const newReply = await renderComment(
                { user_id: currentUserId, content: text },
                depth + 1
              );
              div.appendChild(newReply);
              box.remove();
            }
          };

          inp.onkeypress = (e) => {
            if (e.key === "Enter") send();
          };
          box.querySelector("button").onclick = send;
        };

        return div;
      };

      // Affichage des commentaires principaux
      for (const c of rootComments) {
        const el = await renderComment(c);
        dropdown.appendChild(el);

        // Ajouter les réponses existantes sous le commentaire
        replies
          .filter((r) => r.parent_comment_id === c.id)
          .forEach(async (r) => {
            const replyEl = await renderComment(r, 1);
            el.appendChild(replyEl);
          });
      }

      // Zone "Add comment"
      const addBox = document.createElement("div");
      addBox.className = "add-comment";
      addBox.innerHTML = `<input type="text" placeholder="Write a comment..." /><button>Add</button>`;
      dropdown.appendChild(addBox);

      const addInp = addBox.querySelector("input");
      const addBtn = addBox.querySelector("button");

      const addComment = async () => {
        const text = addInp.value.trim();
        if (!text) return;
        const fd = new FormData();
        fd.append("content", text);
        const r = await apiFetch(
          `http://127.0.0.1:5000/comments/post/${post.id}`,
          { method: "POST", body: fd }
        );
        if (r.ok) {
          const newC = await renderComment({
            user_id: currentUserId,
            content: text,
          });
          dropdown.insertBefore(newC, addBox);
          addInp.value = "";
        }
      };
      addInp.onkeypress = (e) => {
        if (e.key === "Enter") addComment();
      };
      addBtn.onclick = addComment;
    };
  }

  page++;
  loading = false;
}

// ==================== DELETE POST ====================
async function deletePost(id) {
  if (!confirm("Delete this post?")) return;
  const r = await apiFetch(`http://127.0.0.1:5000/posts/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${localStorage.getItem("access_token")}`,
    },
  });
  if (r.ok) {
    showToast("Post deleted");
    window.location.reload();

  } else showToast("Error deleting post");
}

// ==================== CREATE POST ====================
document.getElementById("createPostForm").onsubmit = async (e) => {
  e.preventDefault();
  const content = document.getElementById("postContent").value.trim();
  const image = fileInput.files[0];
  if (!content) return alert("Content required");

  const fd = new FormData();
  fd.append("content", content);
  if (image) fd.append("image", image);

  const r = await apiFetch("http://127.0.0.1:5000/posts/upload", {
    method: "POST",
    body: fd,
  });
  if (r.ok) {
    showToast("Post created!");
    e.target.reset();
    fileInfo.textContent = "Choose an image (optional)";
    fileInfo.style.color = "";
        window.location.reload();

  } else {
    const err = await r.json();
    alert(err.detail || "Error");
  }
};

// ==================== NAV ====================
document.getElementById("globalChatBtn").onclick = () =>
  (location.href = "global_chat.html");
document.getElementById("privateChatBtn").onclick = () =>
  (location.href = "chat_private.html");
document.getElementById("userDetailsBtn").onclick = () =>
  (location.href = `user_details.html?id=${currentUserId}`);
document.getElementById("logoutBtn").onclick = () => {
  localStorage.clear();
  location.href = "index.html";
};

// ==================== INFINITE SCROLL ====================
window.addEventListener("scroll", () => {
  if (
    window.innerHeight + window.scrollY >= document.body.offsetHeight - 500 &&
    !loading &&
    hasMore
  ) {
    loadPosts(true);
  }
});

// Initial load
loadPosts();
