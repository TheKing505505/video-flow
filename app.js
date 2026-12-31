'use strict';

(() => {
  const USER_EMAIL_DOMAIN = 'robloxcrew-chat.com';
  const ROOM_PATH = 'rooms/general';
  const MAX_MESSAGES = 50;
  const MAX_MESSAGE_LENGTH = 500;

  const $ = (id) => document.getElementById(id);
  const authView = $('authView');
  const chatView = $('chatView');
  const authForm = $('authForm');
  const authMessage = $('authMessage');
  const chatMessage = $('chatMessage');
  const usernameInput = $('usernameInput');
  const passwordInput = $('passwordInput');
  const authSubmit = $('authSubmit');
  const loginTab = $('loginTab');
  const registerTab = $('registerTab');
  const messagesEl = $('messages');
  const messageInput = $('messageInput');
  const messageForm = $('messageForm');
  const sendBtn = $('sendBtn');
  const connectionLabel = $('connectionLabel');
  const openChatBtn = $('openChatBtn');
  const closeAuthBtn = $('closeAuthBtn');
  const minimizeBtn = $('minimizeBtn');
  const isPopup = new URLSearchParams(window.location.search).get("popup") === "1";

let panelOpen = isPopup;
if (!isPopup) {
    document.body.classList.remove("popup-mode");
} else {
    document.body.classList.add("popup-mode");
}
document.body.classList.toggle("popup-mode", isPopup);

  let isRegisterMode = false;
  let isRegistering = false;
  let currentUser = null;
  let currentProfile = null;
  let unsubscribeMessages = null;
  let sending = false;

  function usernameToEmail(username) {
    return `${username.toLowerCase()}@${USER_EMAIL_DOMAIN}`;
  }

  function setFeedback(element, message, success = false) {
    element.textContent = message || '';
    element.classList.toggle('success', Boolean(success));
  }

  function showAuth() {
    authView.classList.toggle('hidden', !panelOpen);
    chatView.classList.add('hidden');
    openChatBtn.classList.toggle('hidden', panelOpen);
  }

  function showChat() {
    authView.classList.add('hidden');
    chatView.classList.toggle('hidden', !panelOpen);
    openChatBtn.classList.toggle('hidden', panelOpen);
  }

  function minimizePanel() {
    panelOpen = false;
    authView.classList.add('hidden');
    chatView.classList.add('hidden');
    openChatBtn.classList.remove('hidden');
  }

openChatBtn.addEventListener("click", () => {
    const popupUrl = new URL(window.location.href);

    popupUrl.searchParams.set("popup", "1");

    const chatWindow = window.open(
        popupUrl.toString(),
        "RobloxMiniChat",
        "popup=yes,width=460,height=260,resizable=yes,scrollbars=no"
    );

    if (!chatWindow) {
        alert("Trình duyệt đã chặn cửa sổ phụ. Hãy cho phép Pop-ups cho website này nhé!");
        return;
    }

    // Cũng áp dụng kích thước mới nếu cửa sổ chat đã được mở từ trước.
    chatWindow.resizeTo(460, 260);
    chatWindow.focus();
});
  closeAuthBtn.addEventListener('click', minimizePanel);
  minimizeBtn.addEventListener('click', minimizePanel);

  function setAuthMode(register) {
    isRegisterMode = Boolean(register);
    loginTab.classList.toggle('active', !isRegisterMode);
    registerTab.classList.toggle('active', isRegisterMode);
    authSubmit.textContent = isRegisterMode ? 'Tạo tài khoản' : 'Đăng nhập';
    passwordInput.autocomplete = isRegisterMode ? 'new-password' : 'current-password';
    setFeedback(authMessage, '');
  }

  function formatTime(value) {
    const date = new Date(Number(value));
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }

  function renderMessages(items) {
    if (!items.length) {
      messagesEl.innerHTML = '<div class="empty-state"><div class="empty-icon">💬</div><strong>Chưa có tin nhắn</strong><span>Gửi lời chào đầu tiên cho cả đội.</span></div>';
      return;
    }

    // Rebuild using DOM APIs and textContent so messages cannot inject HTML.
    messagesEl.replaceChildren();
    for (const item of items) {
      const row = document.createElement('article');
      row.className = `message${item.uid === currentUser.uid ? ' mine' : ''}`;

      const head = document.createElement('div');
      head.className = 'message-head';
      const name = document.createElement('span');
      name.className = 'message-name';
      name.textContent = String(item.username || 'Người chơi').slice(0, 18);
      const time = document.createElement('span');
      time.className = 'message-time';
      time.textContent = formatTime(item.createdAt);
      head.append(name, time);

      const bubble = document.createElement('div');
      bubble.className = 'message-bubble';
      bubble.textContent = String(item.text || '').slice(0, MAX_MESSAGE_LENGTH);
      row.append(head, bubble);
      messagesEl.append(row);
    }

    // Luôn đưa khung chat đến tin mới nhất sau mỗi lần nhận cập nhật.
    requestAnimationFrame(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
  }

  function startMessageListener() {
    if (unsubscribeMessages) unsubscribeMessages();
    const roomRef = firebase.firestore().doc(ROOM_PATH);
    connectionLabel.textContent = 'Đang kết nối...';

    // Initialize atomically so room creation cannot overwrite a message sent at the same time.
    firebase.firestore().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(roomRef);
      if (!snapshot.exists) transaction.set(roomRef, { messages: [] });
    }).catch((error) => console.warn('Room initialization:', error));

    unsubscribeMessages = roomRef.onSnapshot((snapshot) => {
      const messages = snapshot.exists && Array.isArray(snapshot.data().messages)
        ? snapshot.data().messages.slice(-MAX_MESSAGES)
        : [];
      connectionLabel.textContent = 'Đang hoạt động';
      renderMessages(messages);
    }, (error) => {
      console.error('Message listener error:', error);
      connectionLabel.textContent = 'Mất kết nối';
      setFeedback(chatMessage, 'Không tải được tin nhắn. Kiểm tra Firestore Rules và kết nối mạng.');
    });
  }

  async function register(username, password) {
    isRegistering = true;
    let credential = null;
    try {
      credential = await firebase.auth().createUserWithEmailAndPassword(usernameToEmail(username), password);
      await firebase.firestore().collection('users').doc(credential.user.uid).set({
        uid: credential.user.uid,
        username,
        usernameLower: username.toLowerCase(),
        createdAt: Date.now()
      });
      currentUser = credential.user;
      currentProfile = { uid: credential.user.uid, username, usernameLower: username.toLowerCase() };
      showChat();
      startMessageListener();
    } catch (error) {
      if (credential && credential.user) {
        try { await credential.user.delete(); } catch (cleanupError) { console.error('Auth cleanup failed:', cleanupError); }
      }
      throw error;
    } finally {
      isRegistering = false;
    }
  }

  async function signIn(username, password) {
    await firebase.auth().signInWithEmailAndPassword(usernameToEmail(username), password);
  }

  function friendlyAuthError(error) {
    const code = error && error.code;
    const map = {
      'auth/email-already-in-use': 'Tên đăng nhập này đã được sử dụng.',
      'auth/invalid-email': 'Tên đăng nhập không hợp lệ.',
      'auth/weak-password': 'Mật khẩu cần ít nhất 8 ký tự.',
      'auth/user-not-found': 'Không tìm thấy tài khoản này.',
      'auth/wrong-password': 'Mật khẩu chưa đúng.',
      'auth/invalid-credential': 'Tên đăng nhập hoặc mật khẩu chưa đúng.',
      'auth/too-many-requests': 'Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.',
      'auth/operation-not-allowed': 'Chưa bật Email/Password trong Firebase Authentication.',
      'permission-denied': 'Firestore Rules từ chối thao tác. Kiểm tra Rules trong Firebase.',
      'firestore/permission-denied': 'Firestore Rules từ chối thao tác. Kiểm tra Rules trong Firebase.'
    };
    return map[code] || error.message || 'Không thể thực hiện thao tác.';
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setFeedback(authMessage, '');
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!/^[A-Za-z0-9_]{3,18}$/.test(username)) {
      setFeedback(authMessage, 'Tên đăng nhập dài 3–18 ký tự, chỉ gồm chữ không dấu, số và dấu gạch dưới.');
      return;
    }
    if (password.length < 8) {
      setFeedback(authMessage, 'Mật khẩu cần ít nhất 8 ký tự.');
      return;
    }

    authSubmit.disabled = true;
    authSubmit.textContent = 'Đang xử lý...';
    try {
      if (isRegisterMode) await register(username, password);
      else await signIn(username, password);
    } catch (error) {
      console.error('Authentication error:', error);
      setFeedback(authMessage, friendlyAuthError(error));
    } finally {
      authSubmit.disabled = false;
      authSubmit.textContent = isRegisterMode ? 'Tạo tài khoản' : 'Đăng nhập';
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    if (!currentUser || sending) return;
    const text = messageInput.value.trim();
    if (!text) return;
    if (text.length > MAX_MESSAGE_LENGTH) {
      setFeedback(chatMessage, `Tin nhắn tối đa ${MAX_MESSAGE_LENGTH} ký tự.`);
      return;
    }

    sending = true;
    sendBtn.disabled = true;
    setFeedback(chatMessage, '');
    const newMessage = {
      id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      uid: currentUser.uid,
      username: currentProfile.username,
      text,
      createdAt: Date.now()
    };

    try {
      const roomRef = firebase.firestore().doc(ROOM_PATH);
      await firebase.firestore().runTransaction(async (transaction) => {
        const snapshot = await transaction.get(roomRef);
        const oldMessages = snapshot.exists && Array.isArray(snapshot.data().messages)
          ? snapshot.data().messages
          : [];
        const nextMessages = [...oldMessages, newMessage].slice(-MAX_MESSAGES);
        transaction.set(roomRef, { messages: nextMessages });
      });
      messageInput.value = '';
      messageInput.style.height = 'auto';
      messageInput.focus();
    } catch (error) {
      console.error('Send message error:', error);
      setFeedback(chatMessage, 'Chưa gửi được tin nhắn. Kiểm tra Firestore Rules hoặc thử lại.');
    } finally {
      sending = false;
      sendBtn.disabled = false;
    }
  }

  async function handleLogout() {
    if (unsubscribeMessages) unsubscribeMessages();
    unsubscribeMessages = null;
    await firebase.auth().signOut();
  }

  function initializeFirebase() {
    if (typeof firebase === 'undefined') {
      setFeedback(authMessage, 'Không tải được Firebase SDK. Kiểm tra kết nối Internet.');
      authSubmit.disabled = true;
      return;
    }
    const config = window.FIREBASE_CONFIG;
    if (!config || !config.apiKey || config.apiKey === 'PASTE_API_KEY_HERE' || !config.projectId || config.projectId === 'PASTE_PROJECT_ID') {
      setFeedback(authMessage, 'Bạn chưa điền Firebase Web config trong firebase-config.js.');
      authSubmit.disabled = true;
      return;
    }

    try {
      if (!firebase.apps.length) firebase.initializeApp(config);
      firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      firebase.auth().onAuthStateChanged(async (user) => {
        if (isRegistering) return;
        if (!user) {
          currentUser = null;
          currentProfile = null;
          if (unsubscribeMessages) unsubscribeMessages();
          unsubscribeMessages = null;
          showAuth();
          connectionLabel.textContent = 'Chưa đăng nhập';
          return;
        }

        try {
          const profileSnapshot = await firebase.firestore().collection('users').doc(user.uid).get();
          if (!profileSnapshot.exists) {
            await firebase.auth().signOut();
            setFeedback(authMessage, 'Tài khoản chưa có hồ sơ nhóm. Hãy đăng ký bằng mã nhóm hợp lệ.');
            return;
          }
          currentUser = user;
          currentProfile = profileSnapshot.data();
          showChat();
          startMessageListener();
        } catch (error) {
          console.error('Profile load error:', error);
          setFeedback(authMessage, 'Không đọc được hồ sơ. Kiểm tra Firestore Rules.');
          await firebase.auth().signOut();
        }
      });
    } catch (error) {
      console.error('Firebase initialization error:', error);
      setFeedback(authMessage, 'Firebase config chưa đúng. Kiểm tra lại firebase-config.js.');
      authSubmit.disabled = true;
    }
  }

  loginTab.addEventListener('click', () => setAuthMode(false));
  registerTab.addEventListener('click', () => setAuthMode(true));
  authForm.addEventListener('submit', handleAuthSubmit);
  messageForm.addEventListener('submit', handleSend);
  $('logoutBtn').addEventListener('click', handleLogout);

  messageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      messageForm.requestSubmit();
    }
  });
  messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto';
    messageInput.style.height = `${Math.min(messageInput.scrollHeight, 105)}px`;
  });

  setAuthMode(false);
  initializeFirebase();
})();
