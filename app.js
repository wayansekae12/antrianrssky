// State management
const state = {
  currentNumber: 0,
  queue: [],
  isMuted: false,
  lastCalled: null,
  callLog: [],
  startTime: new Date(),
};

// DOM Elements
const elements = {
  currentNumber: document.getElementById("currentNumber"),
  currentService: document.getElementById("currentService"),
  queueList: document.getElementById("queueList"),
  registrationForm: document.getElementById("registrationForm"),
  voiceRegister: document.getElementById("voiceRegister"),
  voiceStatus: document.getElementById("voiceStatus"),
  nextQueue: document.getElementById("nextQueue"),
  repeatCall: document.getElementById("repeatCall"),
  resetQueue: document.getElementById("resetQueue"),
  toggleAudio: document.getElementById("toggleAudio"),
  callLog: document.getElementById("callLog"),
  totalQueue: document.getElementById("totalQueue"),
  avgTime: document.getElementById("avgTime"),
};

// Speech Recognition Setup
let recognition = null;
try {
  recognition = new (window.SpeechRecognition ||
    window.webkitSpeechRecognition)();
  recognition.lang = "id-ID";
  recognition.continuous = false;
  recognition.interimResults = false;
} catch (e) {
  console.warn("Speech Recognition tidak didukung di browser ini.");
}

// Speech Synthesis Setup
const synthesis = window.speechSynthesis;
const speak = (text) => {
  if (state.isMuted) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "id-ID";
  synthesis.speak(utterance);
};

// Queue Management
const addToQueue = (name, service) => {
  const queueNumber = state.currentNumber + 1;
  const queueItem = {
    number: queueNumber,
    name,
    service,
    timestamp: new Date(),
  };

  state.queue.push(queueItem);
  state.currentNumber = queueNumber;
  updateUI();
  saveState();

  return queueNumber;
};

const callNext = () => {
  if (state.queue.length === 0) {
    alert("Tidak ada antrian");
    return;
  }

  const called = state.queue.shift();
  state.lastCalled = called;
  state.callLog.unshift({
    ...called,
    calledAt: new Date(),
  });

  updateUI();
  announceNumber(called);
  saveState();
  updateStatistics();
};

const announceNumber = (queueItem) => {
  const announcement = `Nomor antrian ${queueItem.number}, ke ${queueItem.service}, atas nama ${queueItem.name}, silakan masuk.`;
  speak(announcement);
};

// Voice Registration
const startVoiceRegistration = () => {
  if (!recognition) {
    alert("Maaf, browser Anda tidak mendukung Speech Recognition");
    return;
  }

  elements.voiceStatus.textContent = "Mendengarkan...";
  elements.voiceRegister.classList.add("listening");
  recognition.start();
};

const processVoiceInput = (text) => {
  const services = ["poli umum", "poli gigi", "laboratorium", "kebidanan"];
  text = text.toLowerCase();

  let detectedService = null;
  for (const service of services) {
    if (text.includes(service)) {
      detectedService = service.charAt(0).toUpperCase() + service.slice(1);
      break;
    }
  }

  if (detectedService) {
    const name = prompt("Mohon masukkan nama Anda:");
    if (name) {
      const queueNumber = addToQueue(name, detectedService);
      speak(
        `Baik, ${name} telah terdaftar untuk ${detectedService} dengan nomor antrian ${queueNumber}`
      );
    }
  } else {
    speak(
      "Maaf, layanan tidak terdeteksi. Silakan sebutkan jenis layanan yang diinginkan."
    );
  }
};

// Event Listeners
elements.registrationForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("name").value;
  const service = document.getElementById("service").value;

  const queueNumber = addToQueue(name, service);
  speak(`Nomor antrian ${queueNumber} telah didaftarkan`);
  e.target.reset();
});

elements.voiceRegister.addEventListener("click", startVoiceRegistration);

elements.nextQueue.addEventListener("click", callNext);

elements.repeatCall.addEventListener("click", () => {
  if (state.lastCalled) {
    announceNumber(state.lastCalled);
  }
});

elements.toggleAudio.addEventListener("click", () => {
  state.isMuted = !state.isMuted;
  elements.toggleAudio.textContent = state.isMuted ? "🔇 Suara" : "🔊 Suara";
});

if (recognition) {
  recognition.onresult = (event) => {
    const text = event.results[0][0].transcript;
    elements.voiceStatus.textContent = `Terdeteksi: "${text}"`;
    processVoiceInput(text);
  };

  recognition.onend = () => {
    elements.voiceStatus.textContent = "";
    elements.voiceRegister.classList.remove("listening");
  };

  recognition.onerror = (event) => {
    elements.voiceStatus.textContent = `Error: ${event.error}`;
    elements.voiceRegister.classList.remove("listening");
  };
}

// UI Updates
const updateUI = () => {
  // Update current number display
  if (state.lastCalled) {
    elements.currentNumber.textContent = state.lastCalled.number;
    elements.currentService.textContent = state.lastCalled.service;
  } else {
    elements.currentNumber.textContent = "-";
    elements.currentService.textContent = "-";
  }

  // Update queue list
  elements.queueList.innerHTML = state.queue
    .slice(0, 5)
    .map(
      (item) => `<li>Nomor ${item.number} - ${item.service} (${item.name})</li>`
    )
    .join("");

  // Update call log
  elements.callLog.innerHTML = state.callLog
    .slice(0, 10)
    .map(
      (item) =>
        `<li>${item.number} - ${item.service} (${formatTime(
          item.calledAt
        )})</li>`
    )
    .join("");

  // Update statistics
  elements.totalQueue.textContent = state.currentNumber;
  updateStatistics();
};

// Statistics
const updateStatistics = () => {
  if (state.callLog.length > 0) {
    const totalTime = state.callLog.reduce((sum, call, index, array) => {
      if (index === array.length - 1) return sum;
      const next = array[index + 1];
      return sum + (call.calledAt - next.calledAt);
    }, 0);

    const avgTimeMs = totalTime / Math.max(1, state.callLog.length - 1);
    elements.avgTime.textContent = `${Math.round(avgTimeMs / 1000)} detik`;
  }
};

// Utilities
const formatTime = (date) => {
  return new Date(date).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

// Local Storage
const saveState = () => {
  const saveData = {
    currentNumber: state.currentNumber,
    queue: state.queue,
    lastCalled: state.lastCalled,
    callLog: state.callLog,
  };
  localStorage.setItem("queueSystem", JSON.stringify(saveData));
};

const loadState = () => {
  const saved = localStorage.getItem("queueSystem");
  if (saved) {
    const data = JSON.parse(saved);
    state.currentNumber = data.currentNumber;
    state.queue = data.queue;
    state.lastCalled = data.lastCalled;
    state.callLog = data.callLog;
    updateUI();
  }
};

// Reset Queue System
const resetQueueSystem = () => {
  if (
    confirm(
      "Apakah Anda yakin ingin mereset semua antrian? Ini akan menghapus semua data antrian."
    )
  ) {
    state.currentNumber = 0;
    state.queue = [];
    state.lastCalled = null;
    state.callLog = [];
    state.startTime = new Date();
    localStorage.removeItem("queueSystem");
    updateUI();
    speak("Sistem antrian telah direset");
  }
};

// Event listener for reset button
elements.resetQueue.addEventListener("click", resetQueueSystem);

// Initialize
loadState();
