const start = document.getElementById("start");
const pause = document.getElementById("pause");
const transcriptBox = document.getElementById("transcript");
const sessionId = crypto.randomUUID();
let isPaused = false;

// Timer for inactivity
let inactivityTimer;
const INACTIVITY_LIMIT = 2 * 60 * 1000; // 2 minutes in ms

const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
recognition.continuous = true;
recognition.interimResults = false;
recognition.lang = "en-US";

// Reset inactivity timer
function resetInactivityTimer() {
  if (inactivityTimer) clearTimeout(inactivityTimer);
  inactivityTimer = setTimeout(() => {
    recognition.stop();
    alert("Microphone stopped due to 2 minutes of inactivity.");
  }, INACTIVITY_LIMIT);
}

recognition.onresult = async (event) => {
  resetInactivityTimer(); // reset timer on speech
  const text = event.results[event.results.length - 1][0].transcript;

  const payload = {
    text,
    sessionId,
    roleType: document.getElementById("role").value,
    instruction: document.getElementById("instruction").value,
    user: {
      name: document.getElementById("name").value,
      experience: document.getElementById("experience").value,
      skills: document.getElementById("skills").value
    }
  };

  const res = await fetch("/process", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();

  transcriptBox.innerHTML = "";
  data.transcript.forEach(item => {
    const div = document.createElement("div");
    div.className = item.speaker === "AI" ? "ai-text" : "user-text";

    if (item.speaker === "AI" && Array.isArray(item.text)) {
      div.innerHTML = item.text.map(b => `• ${b}`).join("<br>");
    } else if (item.speaker === "AI") {
      div.innerHTML = item.text.split("\n").map(b => `• ${b}`).join("<br>");
    } else {
      div.textContent = `${item.speaker}: ${item.text}`;
    }

    transcriptBox.appendChild(div);
  });

  transcriptBox.scrollTop = transcriptBox.scrollHeight;
};

recognition.onend = () => {
  if (!isPaused) recognition.start();
};

start.onclick = () => {
  isPaused = false;
  recognition.start();
  resetInactivityTimer(); // start timer when mic starts
};

pause.onclick = () => {
  isPaused = true;
  recognition.stop();
  if (inactivityTimer) clearTimeout(inactivityTimer);
};
