/* ===================================================
   FILE: auth.js
   PURPOSE: All login, register, logout, forgot/reset
            password using Firebase Authentication
   =================================================== */

// ─────────────────────────────────────────────────────────
// REGISTER NEW USER
// Called from register.html form
// ─────────────────────────────────────────────────────────
async function registerUser(name, email, password) {
  try {
    // Firebase creates the user account
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    const user = userCredential.user;

    // Update display name
    await user.updateProfile({ displayName: name });

    // Save extra user info in Firestore
    await db.collection('users').doc(user.uid).set({
      name:      name,
      email:     email,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      role:      'admin'
    });

    showToast('✅ Account created! Redirecting...', 'success');
    setTimeout(() => window.location.href = 'dashboard.html', 1500);

  } catch (error) {
    showToast('❌ ' + getAuthErrorMessage(error.code), 'danger');
  }
}

// ─────────────────────────────────────────────────────────
// LOGIN USER
// ─────────────────────────────────────────────────────────
async function loginUser(email, password) {
  try {
    await auth.signInWithEmailAndPassword(email, password);
    showToast('✅ Login successful!', 'success');
    setTimeout(() => window.location.href = 'dashboard.html', 1000);
  } catch (error) {
    showToast('❌ ' + getAuthErrorMessage(error.code), 'danger');
  }
}

// ─────────────────────────────────────────────────────────
// LOGOUT USER
// ─────────────────────────────────────────────────────────
async function logoutUser() {
  await auth.signOut();
  window.location.href = 'index.html';
}

// ─────────────────────────────────────────────────────────
// FORGOT PASSWORD - Sends reset email
// ─────────────────────────────────────────────────────────
async function forgotPassword(email) {
  try {
    await auth.sendPasswordResetEmail(email);
    showToast('📧 Reset email sent! Check your inbox.', 'success');
  } catch (error) {
    showToast('❌ ' + getAuthErrorMessage(error.code), 'danger');
  }
}

// ─────────────────────────────────────────────────────────
// SESSION GUARD
// Call this at top of every protected page
// Redirects to login if not authenticated
// ─────────────────────────────────────────────────────────
function requireAuth(callback) {
  auth.onAuthStateChanged(user => {
    if (!user) {
      window.location.href = 'index.html';
    } else {
      // Update nav with user name
      const nameEl = document.getElementById('user-name');
      if (nameEl) nameEl.textContent = user.displayName || user.email;
      if (callback) callback(user);
    }
  });
}

// ─────────────────────────────────────────────────────────
// REDIRECT LOGGED-IN USER AWAY FROM AUTH PAGES
// Call on login/register pages
// ─────────────────────────────────────────────────────────
function redirectIfLoggedIn() {
  auth.onAuthStateChanged(user => {
    if (user) window.location.href = 'dashboard.html';
  });
}

// ─────────────────────────────────────────────────────────
// ERROR MESSAGE MAPPER
// Converts Firebase error codes to human-readable messages
// ─────────────────────────────────────────────────────────
function getAuthErrorMessage(code) {
  const messages = {
    'auth/email-already-in-use':    'This email is already registered.',
    'auth/invalid-email':           'Please enter a valid email address.',
    'auth/weak-password':           'Password must be at least 6 characters.',
    'auth/user-not-found':          'No account found with this email.',
    'auth/wrong-password':          'Incorrect password. Please try again.',
    'auth/too-many-requests':       'Too many attempts. Please try again later.',
    'auth/network-request-failed':  'Network error. Check your internet connection.',
  };
  return messages[code] || 'Something went wrong. Please try again.';
}

// ─────────────────────────────────────────────────────────
// TOAST NOTIFICATION HELPER
// Used across all pages to show success/error messages
// ─────────────────────────────────────────────────────────
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✅', danger: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
    <span class="toast-msg">${message}</span>
  `;
  container.appendChild(toast);

  // Auto-remove after 3.5 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = '0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ─────────────────────────────────────────────────────────
// DARK MODE TOGGLE
// Saves preference to localStorage
// ─────────────────────────────────────────────────────────
function initDarkMode() {
  const saved = localStorage.getItem('theme');
  if (saved === 'light') document.body.classList.add('light');

  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('light');
      const isLight = document.body.classList.contains('light');
      localStorage.setItem('theme', isLight ? 'light' : 'dark');
      toggleBtn.textContent = isLight ? '🌙' : '☀️';
    });
    const isLight = document.body.classList.contains('light');
    toggleBtn.textContent = isLight ? '🌙' : '☀️';
  }
}

// Run dark mode init on every page load
document.addEventListener('DOMContentLoaded', initDarkMode);