# LLM Canvas

LLM Canvas is a Vue client and Flask server for asking follow-up questions about selected parts of an LLM reply.

## Repository layout

- `client/` — Vue 3 application served by Vite.
- `server/` — Flask API that forwards chat requests through the Kilo OpenAI-compatible gateway.
- `GLOSSARY.md` — canonical domain vocabulary.
- `docs/adr/` — recorded architecture decisions.

## Requirements

- Python 3
- Node.js and npm
- A Kilo gateway API key

## Server setup

From the repository root:

```sh
cd server
python -m venv venv
source venv/bin/activate        # macOS/Linux
# venv\\Scripts\\activate       # Windows PowerShell
pip install -r requirements.txt
```

Configure the gateway credentials before starting the server:

```sh
export KILO_API_KEY="your_api_key"
export KILO_BASE_URL="https://ai-gateway.kilo.ai/api/v1"  # optional
export KILO_MODEL="deepseek/deepseek-v4-flash"            # optional
python app.py
```

An export lasts for the current terminal session. To make the key available in new Bash terminals, add the `export KILO_API_KEY=...` line to `~/.bashrc`, then run `source ~/.bashrc` once. Restart the server after setting the key.

The API listens on `http://127.0.0.1:5001`.

## Client setup

In a second terminal, from the repository root:

```sh
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173/`.

## Start both together

After installing the server and client dependencies and exporting `KILO_API_KEY`, run from the repository root on macOS/Linux:

```sh
export KILO_API_KEY="your-kilo-api-key"  # once per terminal session
./dev.py
```

This starts the API on `http://127.0.0.1:5001` and the client on `http://127.0.0.1:5173`. It uses `server/venv/bin/python` when available, otherwise the Python running the script. Missing or blank credentials stop the launcher with setup instructions before either service starts. Press Ctrl+C to stop both; if either service exits, the other stops too.

## Build and test

```sh
cd client
npm run build
npm test
```

`npm test` runs the Playwright test suite. The server tests can be run with:

```sh
cd server
venv/bin/python -m unittest discover -s tests
```

Test the combined launcher from the repository root with:

```sh
python3 -m unittest discover -s tests
```
