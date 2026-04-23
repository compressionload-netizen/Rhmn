// public/client.js
(() => {
  const socket = io(); // connects to same origin

  // screens
  const screenCreate = document.getElementById('screen-create');
  const screenJoin = document.getElementById('screen-join');
  const screenChat = document.getElementById('screen-chat');

  // create
  const btnCreate = document.getElementById('btn-create');
  const createPassword = document.getElementById('create-password');
  const createName = document.getElementById('create-name');
  const createResult = document.getElementById('create-result');
  const btnGoJoin = document.getElementById('btn-go-join');

  // join
  const btnJoin = document.getElementById('btn-join');
  const joinRoomInput = document.getElementById('join-room');
  const joinPassword = document.getElementById('join-password');
  const joinName = document.getElementById('join-name');
  const joinError = document.getElementById('join-error');
  const btnBackCreate = document.getElementById('btn-back-create');

  // chat
  const roomTitle = document.getElementById('room-title');
  const presenceEl = document.getElementById('presence');
  const messagesEl = document.getElementById('messages');
  const formMessage = document.getElementById('form-message');
  const inputMessage = document.getElementById('input-message');
  const typingIndicator = document.getElementById('typing-indicator');
  const btnLeave = document.getElementById('btn-leave');

  let currentRoomId = null;
  let displayName = null;
  let typingTimeout = null;

  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }
  function clearChildren(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  // Toggle to join screen
  btnGoJoin.addEventListener('click', () => {
    hide(screenCreate); show(screenJoin);
  });
  btnBackCreate.addEventListener('click', () => {
    hide(screenJoin); show(screenCreate);
  });

  // Create room (POST /create)
  btnCreate.addEventListener('click', async () => {
    createResult.style.display = 'none';
    const password = createPassword.value || '';
    const name = createName.value || 'Host';
    if (password.length < 3) {
      alert('Password must be at least 3 characters.');
      return;
    }
    try {
      const res = await fetch('/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Create failed');
      const roomId = data.roomId;
      createResult.style.display = 'block';
      createResult.innerHTML = `
        <div>Room created. Share this link and the password with your friend:</div>
        <pre class="small">Location: ${location.origin}/?room=${roomId}</pre>
        <pre class="small">Room ID: ${roomId}</pre>
        <div class="tiny muted">Password is required to join — share it privately.</div>
        <div class="row" style="margin-top:8px;">
          <button id="btn-open-room">Open room</button>
        </div>
      `;
      document.getElementById('btn-open-room').addEventListener('click', () => {
        // auto-fill join inputs and open chat
        joinRoomInput.value = roomId;
        joinPassword.value = password;
        joinName.value = name;
        // go to join flow
        hide(screenCreate); show(screenJoin);
      });
    } catch (err) {
      createResult.style.display = 'block';
      createResult.textContent = 'Error creating room: ' + err.message;
    }
  });

  // Handle URL param ?room=...
  (function handleQuery() {
    const url = new URL(location.href);
    const r = url.searchParams.get('room');
    if (r) {
      // Prefill join room id
      joinRoomInput.value = r;
      hide(screenCreate);
      show(screenJoin);
    }
  })();

  function appendMessage(el) {
    const div = document.createElement('div');
    div.className = 'msg';
    div.innerHTML = el;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // join room (emit join-room via socket)
  btnJoin.addEventListener('click', () => {
    joinError.style.display = 'none';
    const roomId = joinRoomInput.value.trim();
    const pwd = joinPassword.value;
    const name = joinName.value.trim() || 'Friend';
    if (!roomId || !pwd) {
      joinError.style.display = 'block';
      joinError.textContent = 'Room ID and password are required.';
      return;
    }
    displayName = name;
    socket.emit('join-room', { roomId, password: pwd, name });
  });

  socket.on('join-error', (data) => {
    joinError.style.display = 'block';
    joinError.textContent = data && data.message ? data.message : 'Failed to join.';
  });

  socket.on('joined', (data) => {
    currentRoomId = data.roomId;
    roomTitle.textContent = `Room: ${currentRoomId}`;
    clearChildren(messagesEl);
    hide(screenCreate); hide(screenJoin); show(screenChat);
    appendMessage(`<div class="system">You joined the room as <strong>${displayName}</strong>.</div>`);
  });

  // presence, system messages, messages
  socket.on('presence', (p) => {
    presenceEl.textContent = `${p.count || 0} people`;
  });

  socket.on('system-message', (m) => {
    appendMessage(`<div class="system">${escapeHtml(m.text)}</div>`);
  });

  socket.on('message', (m) => {
    const time = new Date(m.ts).toLocaleTimeString();
    appendMessage(`<div class="bubble"><div class="from">${escapeHtml(m.from)} <span class="tiny muted">${time}</span></div><div class="text">${escapeHtml(m.text)}</div></div>`);
  });

  socket.on('typing', (t) => {
    if (t && t.typing) {
      typingIndicator.textContent = `${t.from} is typing…`;
    } else {
      typingIndicator.textContent = '';
    }
  });

  // message send
  formMessage.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputMessage.value.trim();
    if (!text) return;
    socket.emit('message', { text });
    inputMessage.value = '';
    // Stop typing
    socket.emit('typing', false);
  });

  // typing indicator
  inputMessage.addEventListener('input', () => {
    socket.emit('typing', true);
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      socket.emit('typing', false);
    }, 900);
  });

  // leave room (reload to home)
  btnLeave.addEventListener('click', () => {
    location.reload();
  });

  // utility
  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, function (s) {
      return ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[s];
    });
  }
})();
