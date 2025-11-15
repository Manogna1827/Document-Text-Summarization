// server.js — FULLY FIXED FOR OPENAI RESPONSES API (FINAL VERSION)

require("dotenv").config();
const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const Tesseract = require("tesseract.js");
const axios = require("axios");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

//  Create uploads directory if missing
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${file.originalname}`),
});
const upload = multer({ storage });

// Extract text from PDF or Image
async function extractText(filePath, mimeType) {
  const ext = path.extname(filePath).toLowerCase();

  // PDF extraction
  if (mimeType === "application/pdf" || ext === ".pdf") {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  }

  // Image OCR
  const { data: { text } } = await Tesseract.recognize(filePath, "eng");
  return text;
}

// FINAL FIXED SUMMARY FUNCTION (100% WORKING)
async function generateSummary(text, length = "medium") {
  const lengthMap = {
    short: "3–4 sentences",
    medium: "6–8 sentences",
    long: "10–14 sentences",
  };

  const prompt = `
You are a professional document summarizer.

Summarize the following document using these rules:
1. Summary length must be: ${lengthMap[length]}.
2. This rule is STRICT — do NOT shorten or compress below the requested length.
3. Provide ${length === "short" ? "2–3" : length === "medium" ? "4–6" : "6–10"} detailed bullet key points.
4. Provide 3 improvement suggestions.

Return ONLY valid JSON in this format:
{
  "summary": "",
  "key_points": [],
  "improvements": []
}

Document text:
${text.slice(0, 20000)}
`;

  const payload = {
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    input: prompt,
    max_output_tokens: 800,
  };

  const response = await axios.post(
    "https://api.openai.com/v1/responses",
    payload,
    {
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );

  //  FIX: Correct extraction for Responses API
  const rawText = response.data.output[0].content[0].text;

  return JSON.parse(rawText.trim());
}

// Upload + Summarize Route
app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file)
      return res.status(400).json({ error: "No file uploaded" });

    const filePath = req.file.path;
    const mime = req.file.mimetype;
    const length = req.body.length || "medium";

    // Extract text
    const text = await extractText(filePath, mime);

    if (!text.trim())
      return res.status(422).json({ error: "No readable text found" });

    console.log("✅ Extracted text length:", text.length);
    console.log("✅ Sending request to OpenAI...");

    // Generate summary
    const summaryData = await generateSummary(text, length);

    fs.unlinkSync(filePath); // delete uploaded file after processing

    res.json({
      extracted_text: text,
      summary: summaryData.summary,
      key_points: summaryData.key_points,
      improvements: summaryData.improvements,
    });
  } catch (err) {
    console.error("❌ FULL ERROR:", err.response?.data || err.message);

    res.status(500).json({
      error: "Failed to summarize document",
      details: err.response?.data || err.message,
    });
  }
});

//  Test route
app.get("/api/ping", (req, res) => res.json({ status: "ok" }));

//  Start server
app.listen(process.env.PORT || 3000, () =>
  console.log("✅ Server running on port", process.env.PORT || 3000)
);
