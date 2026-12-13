
const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const messagesEl = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const sendBtn = document.getElementById("sendBtn");
const newChatBtn = document.getElementById("newChatBtn");
const chatList = document.getElementById("chatList");

const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const fileStatus = document.getElementById("fileStatus");

let pendingFileContent = "";
let pendingFileName = "";


let conversations = JSON.parse(
  localStorage.getItem("asrConversations") || "[]"
);

if (conversations.length === 0) {
  const oldHistory = JSON.parse(
    localStorage.getItem("asrConversationHistory") || "[]"
  );

  if (oldHistory.length > 0) {
    conversations.push({
      id: Date.now().toString(),
      title: oldHistory[0].content.slice(0, 30),
      messages: oldHistory
    });
  }
}

let activeChatId = localStorage.getItem("asrActiveChat");

function saveConversations() {
  localStorage.setItem(
    "asrConversations",
    JSON.stringify(conversations)
  );

  localStorage.setItem("asrActiveChat", activeChatId);
}

function getActiveChat() {
  return conversations.find(chat => chat.id === activeChatId);
}

function addMessage(role, text) {
  welcome.style.display = "none";

  const row = document.createElement("div");
  row.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "assistant" ? "✦" : "Y";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

  row.append(avatar, bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollIntoView({ behavior: "smooth", block: "end" });

  return bubble;
}


function renderChatList() {
  chatList.replaceChildren();

  conversations.forEach(chat => {
    const item = document.createElement("div");
    item.className = "chat-list-item";

    const selectBtn = document.createElement("button");
    selectBtn.className = "chat-item";
    selectBtn.textContent = chat.title || "New conversation";

    if (chat.id === activeChatId) {
      selectBtn.classList.add("active");
    }

    selectBtn.addEventListener("click", () => {
      if (sendBtn.disabled) return;
      activeChatId = chat.id;
      saveConversations();
      renderCurrentChat();
    });

    const actions = document.createElement("div");
    actions.className = "chat-actions";

    const renameBtn = document.createElement("button");
    renameBtn.textContent = "✎";
    renameBtn.title = "Rename conversation";

    renameBtn.addEventListener("click", () => {
      const newName = prompt("Enter a new conversation name:", chat.title);

      if (newName && newName.trim()) {
        chat.title = newName.trim().slice(0, 40);
        saveConversations();
        renderChatList();
      }
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "×";
    deleteBtn.title = "Delete conversation";

    deleteBtn.addEventListener("click", () => {
      if (!confirm("Delete this conversation?")) return;

      conversations = conversations.filter(c => c.id !== chat.id);

      if (activeChatId === chat.id) {
        activeChatId = conversations[0]?.id || null;
      }

      if (conversations.length === 0) {
        createNewChat();
      } else {
        saveConversations();
        renderCurrentChat();
      }
    });

    actions.append(renameBtn, deleteBtn);
    item.append(selectBtn, actions);
    chatList.appendChild(item);
  });
}


function renderCurrentChat() {
  messagesEl.replaceChildren();

  const chat = getActiveChat();

  if (!chat || chat.messages.length === 0) {
    welcome.style.display = "block";
  } else {
    welcome.style.display = "none";

    chat.messages.forEach(item => {
  addMessage(
    item.role,
    item.display || item.content
  );
});
  }

  renderChatList();
}

function createNewChat() {
  const newChat = {
    id: Date.now().toString(),
    title: "New conversation",
    messages: []
  };

  conversations.unshift(newChat);
  activeChatId = newChat.id;

  saveConversations();
  renderCurrentChat();
  input.focus();
}


async function sendMessage(text) {
  const message = text.trim() || (
    pendingFileContent
      ? "Please analyze the uploaded file."
      : ""
  );

  const apiMessage = pendingFileContent
    ? `${message}\n\nUploaded file: ${pendingFileName}\n\nFile content:\n${pendingFileContent}`
    : message;

  if (!message || sendBtn.disabled) return;

  const chat = getActiveChat();
  if (!chat) return;

  addMessage("user", pendingFileName
    ? `${message}\n📎 ${pendingFileName}`
    : message
  );

  input.value = "";
  input.style.height = "auto";
  sendBtn.disabled = true;

  const typing = addMessage("assistant", "ASR is thinking...");
  typing.classList.add("typing");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: apiMessage,
        history: chat.messages
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }

    typing.textContent = data.reply;
    typing.classList.remove("typing");

    chat.messages.push(
      {
        role: "user",
        content: apiMessage,
        display: pendingFileName
          ? `${message}\n📎 ${pendingFileName}`
          : message
      },
      {
        role: "assistant",
        content: data.reply
      }
    );

    if (chat.messages.length === 2) {
      chat.title = message.slice(0, 30);
    }

    pendingFileContent = "";
    pendingFileName = "";
    fileInput.value = "";
    fileStatus.textContent = "";

    saveConversations();
    renderChatList();

  } catch (error) {
    typing.textContent = `Error: ${error.message}`;
    typing.classList.remove("typing");

  } finally {
    sendBtn.disabled = false;
    input.focus();
  }
}


form.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(input.value);
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 150)}px`;
});

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    sendMessage(button.dataset.prompt);
  });
});

newChatBtn.addEventListener("click", () => {
  if (sendBtn.disabled) return;
  createNewChat();
});


if (!getActiveChat()) {
  if (conversations.length > 0) {
    activeChatId = conversations[0].id;
  } else {
    conversations.push({
      id: Date.now().toString(),
      title: "New conversation",
      messages: []
    });

    activeChatId = conversations[0].id;
  }
}


uploadBtn.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];

  if (!file) return;

  fileStatus.textContent = "Reading file...";
  pendingFileContent = "";
  pendingFileName = "";

  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "File upload failed.");
    }

    pendingFileContent = data.content;
    pendingFileName = data.filename;

    fileStatus.textContent = `📎 ${data.filename} — Ready`;

  } catch (error) {
    fileStatus.textContent = `Error: ${error.message}`;
    fileInput.value = "";
  }
});

const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const sidebar = document.querySelector(".sidebar");

mobileMenuBtn.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("mobile-open");

  mobileMenuBtn.setAttribute("aria-expanded", isOpen);
});

function closeMobileMenu() {
  sidebar.classList.remove("mobile-open");
  mobileMenuBtn.setAttribute("aria-expanded", "false");
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMobileMenu();
  }
});
saveConversations();
renderCurrentChat();
