require('dotenv').config();
const express = require("express");
const { OpenAI } = require("openai");
const { v4: uuidv4 } = require("uuid");

const app = express();
const port = 3000;

app.use(express.json());
app.use(express.static("public"));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const memory = {};            // Stores full transcript
const instructionUsed = {};   // Tracks if instruction has been used per session

function detectSpeaker(text) {
  const questionWords = ["what", "why", "how", "can you", "tell me", "?"];
  return questionWords.some(w => text.toLowerCase().includes(w))
    ? "INTERVIEWER"
    : "INTERVIEWEE";
}

app.post("/process", async (req, res) => {
  try {
    const { text, sessionId, user, roleType, instruction } = req.body;

    if (!memory[sessionId]) memory[sessionId] = [];

    const speaker = detectSpeaker(text);

    memory[sessionId].push({ speaker, text });

    let suggestedAnswer = null;

    if (speaker === "INTERVIEWER") {
      let systemPrompt = `
You are an AI interview copilot assisting a candidate.

Candidate:
Name: ${user.name}
Experience: ${user.experience}
Skills: ${user.skills}
Interview Role: ${roleType}

Rules:
- Generate answers ONLY for the interviewee
- Provide bullet points ONLY
- Maximum 6 bullets
- Each bullet under 15 words
- No paragraphs
- Return strictly JSON in this format:
{
  "bullets": [
    "bullet 1",
    "bullet 2"
  ]
}
- Clear, professional, confident
`;

      if (!instructionUsed[sessionId] && instruction) {
        systemPrompt = `IMPORTANT:\n${instruction}\n\n${systemPrompt}`;
        instructionUsed[sessionId] = true;
      }

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...memory[sessionId].map(m => ({ role: "user", content: `${m.speaker}: ${m.text}` }))
        ]
      });

      try {
        const jsonResponse = JSON.parse(completion.choices[0].message.content);
        suggestedAnswer = jsonResponse.bullets || [];
      } catch {
        // fallback if AI ignores JSON instruction
        suggestedAnswer = completion.choices[0].message.content
          .split("\n")
          .filter(line => line.trim());
      }

      memory[sessionId].push({ speaker: "AI", text: suggestedAnswer });
    }

    res.json({
      speaker,
      transcript: memory[sessionId],
      suggestedAnswer
    });

  } catch (err) {
    console.error("OpenAI API error:", err);
    res.status(500).json({ error: "AI processing failed" });
  }
});

app.listen(port, () => {
  console.log(`🎤 Interview Copilot running at http://localhost:${port}`);
});
