const forgotForm = document.getElementById("forgotForm");

// Helper function to show loading state
function setLoading(button, isLoading) {
  if (isLoading) {
    button.classList.add("loading");
    button.disabled = true;
  } else {
    button.classList.remove("loading");
    button.disabled = false;
  }
}

// Helper function to show input error
function showError(input) {
  input.classList.add("error");
  setTimeout(() => input.classList.remove("error"), 300);
}

forgotForm.onsubmit = async (e) => {
  e.preventDefault();

  const forgotBtn = document.getElementById("forgotBtn");
  const emailInput = document.getElementById("forgotEmail");
  const email = emailInput.value;

  // Start loading
  setLoading(forgotBtn, true);

  try {
    const res = await fetch(
      "http://127.0.0.1:5000/auth/forgot-password?email=" +
        encodeURIComponent(email),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }
    );

    const data = await res.json();

    if (res.ok) {
      alert(
        data.message || "If this email exists, a reset link has been sent."
      );
      window.location.href = "index.html";
    } else {
      alert(data.detail || data.message || "Failed to request password reset");
      showError(emailInput);
      setLoading(forgotBtn, false);
    }
  } catch (err) {
    console.error(err);
    alert("Network error while requesting password reset");
    showError(emailInput);
    setLoading(forgotBtn, false);
  }
};

// Add smooth focus effect
const emailInput = document.getElementById("forgotEmail");
emailInput.addEventListener("focus", function () {
  this.parentElement.style.transform = "scale(1.02)";
});
emailInput.addEventListener("blur", function () {
  this.parentElement.style.transform = "scale(1)";
});
