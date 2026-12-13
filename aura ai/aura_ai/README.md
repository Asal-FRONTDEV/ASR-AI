# AURA AI

A small AI chatbot demo built with Flask, HTML, CSS, JavaScript, and Google's Gemini Interactions API.

## 1. Requirements
- Python 3.10 or newer
- An API key from Google AI Studio
- Internet connection while chatting

## 2. Install
Open a terminal in this folder:

```bash
python -m venv .venv
```

Windows PowerShell:
```powershell
.venv\Scripts\Activate.ps1
```

Windows CMD:
```bat
.venv\Scripts\activate
```

macOS/Linux:
```bash
source .venv/bin/activate
```

Then:
```bash
pip install -r requirements.txt
```

## 3. Add your API key
1. Create an API key in Google AI Studio: https://aistudio.google.com/
2. Copy `.env.example` and rename the copy to `.env`.
3. Put your key after `GEMINI_API_KEY=` in `.env`.
4. Do not share `.env` or upload it to GitHub.

## 4. Run
```bash
python app.py
```
Open http://127.0.0.1:5000 in your browser.

## 5. How it works
Browser (HTML/CSS/JS) -> Flask endpoint `/api/chat` -> Gemini API -> Flask JSON response -> chat UI.

The browser sends the latest message and the previous interaction ID to Flask. Flask calls Gemini's Interactions API using the secret API key stored in `.env`. Gemini manages the conversation state through `previous_interaction_id`, then Flask returns the generated response and new interaction ID as JSON.

## Notes
- Free-tier availability, model access, rate limits, and regional eligibility can change. Check your Google AI Studio account.
- If the model name is unavailable for your account, change `GEMINI_MODEL` in `.env` to a model currently listed in AI Studio.
- This is a classroom prototype. For public deployment, add authentication, rate limiting, stronger input validation, and production server settings.
