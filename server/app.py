import os

from flask import Flask, jsonify, request
from flask_cors import CORS
from openai import OpenAI

from chat_messages import build_messages

app = Flask(__name__)
CORS(app)  # Allow Vue frontend to call the API

# Kilo AI Gateway is OpenAI-compatible. Required env var:
#   KILO_API_KEY   - your Kilo gateway API key
# Optional overrides:
#   KILO_BASE_URL  - defaults to the Kilo gateway endpoint
#   KILO_MODEL     - defaults to deepseek/deepseek-v4-flash
KILO_API_KEY = os.environ.get("KILO_API_KEY")
KILO_BASE_URL = os.environ.get("KILO_BASE_URL", "https://ai-gateway.kilo.ai/api/v1")
KILO_MODEL = os.environ.get("KILO_MODEL", "deepseek/deepseek-v4-flash")


@app.route("/api/chat", methods=["POST"])
def echo_message():
    try:
        messages = build_messages(request.get_json(silent=True))
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    client = OpenAI(api_key=KILO_API_KEY, base_url=KILO_BASE_URL)

    response = client.chat.completions.create(
        model=KILO_MODEL,
        messages=messages,
    )
    return jsonify({"message": response.choices[0].message.content})


if __name__ == "__main__":
    app.run(debug=True, port=5001)
