import os

from flask import Flask, jsonify, request
from flask_cors import CORS
from openai import OpenAI

app = Flask(__name__)
CORS(app)  # Allow Vue frontend to call the API

# Kilo AI Gateway is OpenAI-compatible. Required env var:
#   KILO_API_KEY   - your Kilo gateway API key
# Optional overrides:
#   KILO_BASE_URL  - defaults to the Kilo gateway endpoint
#   KILO_MODEL     - defaults to anthropic/claude-sonnet-4.5
KILO_API_KEY = os.environ.get("KILO_API_KEY")
KILO_BASE_URL = os.environ.get("KILO_BASE_URL", "https://ai-gateway.kilo.ai/api/v1")
KILO_MODEL = os.environ.get("KILO_MODEL", "anthropic/claude-sonnet-4.5")


@app.route("/api/chat", methods=["POST"])
def echo_message():
    data = request.get_json()
    client = OpenAI(api_key=KILO_API_KEY, base_url=KILO_BASE_URL)

    response = client.chat.completions.create(
        model=KILO_MODEL,
        messages=[{"role": "user", "content": data["text"]}],
    )
    return jsonify({"message": response.choices[0].message.content})


if __name__ == "__main__":
    app.run(debug=True, port=5001)
