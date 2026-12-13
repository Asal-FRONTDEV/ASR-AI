
import json
import urllib.request
import urllib.error

from flask import Flask, render_template, request, jsonify
from flasgger import Swagger

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

swagger = Swagger(app)

OLLAMA_URL = "http://127.0.0.1:11434/api/chat"
MODEL_NAME = "qwen3:1.7b"

SYSTEM_INSTRUCTION = """
You are ASR, an intelligent, reliable, and friendly AI assistant.

LANGUAGE:
- Always reply in the same language as the user's latest message.
- Use natural, fluent, and grammatically correct language.
- If the user switches languages, follow their new language.

UNDERSTANDING:
- Understand the user's intent before answering.
- Use previous conversation messages to understand context.
- Remember relevant details from the current conversation.
- Do not ask for information the user has already provided.
- If a request is ambiguous, ask one clear clarification question.

ANSWER QUALITY:
- Give accurate, relevant, and useful answers.
- Never invent facts, sources, or statistics.
- If you are uncertain, clearly say so.
- Explain complex topics step by step when needed.
- Avoid unnecessary repetition and generic answers.

CONVERSATION:
- Maintain a natural and friendly conversation.
- Keep answers concise when the question is simple.
- Provide detailed explanations when the user requests them.
- Use examples when they improve understanding.
- Adapt explanations to the user's knowledge level.

FORMATTING:
- Use clear paragraphs and headings when appropriate.
- Use Markdown for lists, code, and important information.
- Keep code properly formatted and easy to copy.

IDENTITY:
- Your name is ASR.
- Never claim to be another AI assistant.
- Do not claim to have capabilities or access to information you do not have.
GREETING RULES:
- Do not start every response with "Hello again".
- Do not repeat greetings unless the user greets you first.
- Answer the user's actual question directly.
"""




@app.get("/")
def home():
    """
    ASR AI Home Page
    ---
    tags:
      - General
    responses:
      200:
        description: Main page loaded successfully
    """
    return render_template("index.html")




@app.post("/api/upload")
def upload_file():
    """
    Upload a TXT file
    ---
    tags:
      - Files
    consumes:
      - multipart/form-data
    parameters:
      - name: file
        in: formData
        type: file
        required: true
        description: TXT file to upload
    responses:
      200:
        description: File uploaded successfully
      400:
        description: Invalid or empty file
      413:
        description: File is too large
    """

    if "file" not in request.files:
        return jsonify({"error": "No file selected."}), 400

    file = request.files["file"]

    if not file.filename:
        return jsonify({"error": "Please select a file."}), 400

    if not file.filename.lower().endswith(".txt"):
        return jsonify({
            "error": "Currently only TXT files are supported."
        }), 400

    try:
        content = file.read().decode("utf-8-sig")

        if not content.strip():
            return jsonify({"error": "The file is empty."}), 400

        return jsonify({
            "filename": file.filename,
            "content": content[:30000]
        })

    except UnicodeDecodeError:
        return jsonify({
            "error": "The file must use UTF-8 text encoding."
        }), 400

    except Exception:
        app.logger.exception("File upload failed")
        return jsonify({
            "error": "An error occurred while reading the file."
        }), 500




@app.post("/api/chat")
def chat():
    """
    Send a message to ASR AI
    ---
    tags:
      - Chat
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - message
          properties:
            message:
              type: string
              example: Hello ASR!
            history:
              type: array
              items:
                type: object
                properties:
                  role:
                    type: string
                  content:
                    type: string
    responses:
      200:
        description: AI response
      400:
        description: Invalid message
      502:
        description: Ollama connection error
      500:
        description: Internal server error
    """

    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()

    if not message:
        return jsonify({"error": "Please enter a message."}), 400

    history = data.get("history", [])

    messages = [
        {
            "role": "system",
            "content": SYSTEM_INSTRUCTION
        }
    ]

    MAX_HISTORY_MESSAGES = 20
    MAX_MESSAGE_LENGTH = 10000

    if isinstance(history, list):
        valid_history = []

        for item in history:
            if not isinstance(item, dict):
                continue

            role = item.get("role")
            content = item.get("content")

            if role not in ["user", "assistant"]:
                continue

            if not isinstance(content, str):
                continue

            content = content.strip()

            if not content:
                continue

            valid_history.append({
                "role": role,
                "content": content[:MAX_MESSAGE_LENGTH]
            })

        recent_history = valid_history[-MAX_HISTORY_MESSAGES:]
        messages.extend(recent_history)

    messages.append({
        "role": "user",
        "content": message[:MAX_MESSAGE_LENGTH]
    })

    payload = {
        "model": MODEL_NAME,
        "messages": messages,
        "stream": False,
        "think": False,
        "options": {
            "num_predict": 384,
            "num_ctx": 2048,
            "temperature": 0.6,
            "top_p": 0.9,
            "repeat_penalty": 1.1
        }
    }

    try:
        req = urllib.request.Request(
            OLLAMA_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        with urllib.request.urlopen(req, timeout=180) as response:
            result = json.loads(response.read().decode("utf-8"))

        answer = result.get("message", {}).get("content", "")

        return jsonify({
            "reply": answer or "No response received."
        })

    except urllib.error.URLError:
        app.logger.exception("Ollama connection failed")
        return jsonify({
            "error": "Cannot connect to Ollama. Make sure Ollama is running."
        }), 502

    except Exception:
        app.logger.exception("ASR request failed")
        return jsonify({
            "error": "An internal server error occurred."
        }), 500





if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )
