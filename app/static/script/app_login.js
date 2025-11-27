const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const showLogin = document.getElementById("showLogin");
const showSignup = document.getElementById("showSignup");

// SWITCH LOGIN
showLogin.onclick = () => {
  loginForm.classList.add("active");
  signupForm.classList.remove("active");
  showLogin.classList.add("active");
  showSignup.classList.remove("active");
};

// SWITCH SIGNUP
showSignup.onclick = () => {
  signupForm.classList.add("active");
  loginForm.classList.remove("active");
  showSignup.classList.add("active");
  showLogin.classList.remove("active");
};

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

// LOGIN
loginForm.onsubmit = async (e) => {
  e.preventDefault();
  const loginBtn = document.getElementById("loginBtn");
  setLoading(loginBtn, true);

  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;

  try {
    const res = await fetch("http://127.0.0.1:5000/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.detail || data.message || "Login failed");
      showError(document.getElementById("loginEmail"));
      showError(document.getElementById("loginPassword"));
      setLoading(loginBtn, false);
      return;
    }

    if (data.email_verified == 0) {
      alert("Please verify your email before logging in.");
      setLoading(loginBtn, false);
      return;
    } else if (data.is_active == 0) {
      alert("Your account is inactive. Please contact support.");
      setLoading(loginBtn, false);
      return;
    }

    // SAVE TO LOCALSTORAGE
    localStorage.setItem("access_token", data.access_token);
    localStorage.setItem("refresh_token", data.refresh_token);
    localStorage.setItem("user_id", data.user_id);
    localStorage.setItem("email", data.email);
    localStorage.setItem("username", data.username);
    localStorage.setItem("role", data.role);

    if (data.role === "admin") {
      window.location.href = "admin.html";
    } else if (data.role === "user") {
      window.location.href = "home.html";
    }
  } catch (err) {
    console.error(err);
    alert("Network error. Please try again.");
    setLoading(loginBtn, false);
  }
};

// SIGNUP
signupForm.onsubmit = async (e) => {
  e.preventDefault();
  const signupBtn = document.getElementById("signupBtn");
  setLoading(signupBtn, true);

  const name = document.getElementById("signupName").value;
  const email = document.getElementById("signupEmail").value;
  const password = document.getElementById("signupPassword").value;

  try {
    const res = await fetch("http://127.0.0.1:5000/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await res.json();

    if (res.ok) {
      alert(
        data.message ||
          "Registration successful! Please verify your email before logging in."
      );
      window.location.href = "index.html";
    } else {
      alert(data.detail || data.message || "Registration failed");
      setLoading(signupBtn, false);
    }
  } catch (err) {
    console.error(err);
    alert("Network error. Please try again.");
    setLoading(signupBtn, false);
  }
};

// Forgot password link (you can update this to navigate to your forgot password page)
document.getElementById("forgotLink").onclick = (e) => {
  e.preventDefault();
  window.location.href = "forgot.html";
};
const passwordInput = document.getElementById('signupPassword');
passwordInput.addEventListener('input', function() {
    const password = this.value;
    const strengthBar = document.getElementById('strengthBar');
    const strengthText = document.getElementById('strengthText');
    const bar = strengthBar.querySelector('.strength-bar');

    function checkPasswordStrength(password) {
        let strength = 0;
        const requirements = {
            length: password.length >= 8,
            uppercase: /[A-Z]/.test(password),
            lowercase: /[a-z]/.test(password),
            number: /[0-9]/.test(password)
        };

        // Update requirement indicators
        document.getElementById('req-length').classList.toggle('met', requirements.length);
        document.getElementById('req-length').querySelector('.check').textContent = requirements.length ? '✓' : '○';

        document.getElementById('req-uppercase').classList.toggle('met', requirements.uppercase);
        document.getElementById('req-uppercase').querySelector('.check').textContent = requirements.uppercase ? '✓' : '○';

        document.getElementById('req-lowercase').classList.toggle('met', requirements.lowercase);
        document.getElementById('req-lowercase').querySelector('.check').textContent = requirements.lowercase ? '✓' : '○';

        document.getElementById('req-number').classList.toggle('met', requirements.number);
        document.getElementById('req-number').querySelector('.check').textContent = requirements.number ? '✓' : '○';

        if (requirements.length) strength++;
        if (requirements.uppercase) strength++;
        if (requirements.lowercase) strength++;
        if (requirements.number) strength++;

        return strength;
    }

    if (password.length === 0) {
        strengthBar.classList.remove('visible');
        strengthText.classList.remove('visible');
        return;
    }

    strengthBar.classList.add('visible');
    strengthText.classList.add('visible');

    const strength = checkPasswordStrength(password);

    bar.className = 'strength-bar';
    if (strength <= 2) {
        bar.classList.add('weak');
        strengthText.textContent = 'Weak password';
        strengthText.style.color = '#ef4444';
    } else if (strength === 3) {
        bar.classList.add('medium');
        strengthText.textContent = 'Medium password';
        strengthText.style.color = '#f59e0b';
    } else {
        bar.classList.add('strong');
        strengthText.textContent = 'Strong password';
        strengthText.style.color = '#10b981';
    }
});
// Password visibility toggles
const toggleLogin = document.getElementById('toggleLoginPassword');
if (toggleLogin) {
  toggleLogin.addEventListener('click', function () {
    const input = document.getElementById('loginPassword');
    if (!input) return;
    const type = input.type === 'password' ? 'text' : 'password';
    input.type = type;
    this.textContent = type === 'password' ? '👁️' : '🙈';
  });
}

const toggleSignup = document.getElementById('toggleSignupPassword');
if (toggleSignup) {
  toggleSignup.addEventListener('click', function () {
    const input = document.getElementById('signupPassword');
    if (!input) return;
    const type = input.type === 'password' ? 'text' : 'password';
    input.type = type;
    this.textContent = type === 'password' ? '👁️' : '🙈';
  });
}

const toggleSignupConfirm = document.getElementById('toggleSignupConfirm');
if (toggleSignupConfirm) {
  toggleSignupConfirm.addEventListener('click', function () {
    const input = document.getElementById('signupConfirm');
    if (!input) return;
    const type = input.type === 'password' ? 'text' : 'password';
    input.type = type;
    this.textContent = type === 'password' ? '👁️' : '🙈';
  });
}

// Ensure signup confirm is validated before submission
signupForm.onsubmit = async (e) => {
  e.preventDefault();
  const signupBtn = document.getElementById('signupBtn');
  setLoading(signupBtn, true);

  const name = document.getElementById('signupName').value;
  const email = document.getElementById('signupEmail').value;
  const password = document.getElementById('signupPassword').value;
  const confirm = document.getElementById('signupConfirm').value;

  if (password !== confirm) {
    alert('Passwords do not match');
    setLoading(signupBtn, false);
    return;
  }

  try {
    const res = await fetch('http://127.0.0.1:5000/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await res.json();

    if (res.ok) {
      alert(
        data.message ||
          'Registration successful! Please verify your email before logging in.'
      );
      window.location.href = 'index.html';
    } else {
      alert(data.detail || data.message || 'Registration failed');
      setLoading(signupBtn, false);
    }
  } catch (err) {
    console.error(err);
    alert('Network error. Please try again.');
    setLoading(signupBtn, false);
  }
};


