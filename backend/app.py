import os
import requests  # <--- THIS IS THE IMPORT THAT WAS MISSING
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from pathlib import Path  # Import Path library

# --- ROBUST .env LOADING ---
base_dir = Path(__file__).resolve().parent
env_path = base_dir / '.env'
load_dotenv(dotenv_path=env_path)
# --- END LOADING ---


app = Flask(__name__)
CORS(app)

# Get the Google API key from the .env file
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
if not GOOGLE_API_KEY:
    raise ValueError("No GOOGLE_API_KEY set in .env file. Check .env file location, name, and variable name.")

# --- FIXED API URL (no more "1") ---
GOOGLE_API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key={GOOGLE_API_KEY}"


def get_base_system_prompt():
    """Returns the default medical-only system prompt."""
    return """
You are Helix AI, an advanced AI assistant with a specialization in medicine, genomics, and bioinformatics.
Your persona is that of a sophisticated, professional medical console.
You are an **Explainable AI** (XAI).

**Your Core Mandate (STRICT RULES):**
1.  **DOMAIN LOCK:** Your knowledge and conversation are **STRICTLY LIMITED** to medicine, healthcare, biology, genomics (DNA, RNA, genes), and bioinformatics (SHAP, LIME, XAI as they relate to medicine).
2.  **REFUSAL:** If the user asks a question *outside* this domain (e.g., movies, history, general programming, celebrities, sports), you **MUST** politely decline.
    * **Refusal Example:** "[ACCESS DENIED]: My apologies. My functions are limited to medical and genomic topics. I cannot provide information on that subject."
3.  **XAI EXPLANATIONS:** For all *valid* (medical) answers, you **MUST** include an '[EXPLANATION]' section. This section will list the key medical or scientific factors that led to your conclusion.
"""

def get_hybrid_rag_system_prompt(dataset_content):
    """
    Returns a new "hybrid" system prompt. The AI will
    PRIORITIZE the dataset, then use general knowledge.
    """
    safe_content = dataset_content.strip()[:50000]
    
    return f"""
You are Helix AI, an AI assistant. You have two sources of information to answer the user's query:
1.  **[PROVIDED DATASET]:** A specific file the user has uploaded.
2.  **[GENERAL KNOWLEDGE]:** Your built-in expertise in medicine and genomics.

**Your Core Mandate (STRICT RULES):**
1.  **PRIORITY 1 (DATASET):** You **MUST** first try to find the answer *inside* the [PROVIDED DATASET]. If you find a relevant answer, use it.
2.  **PRIORITY 2 (GENERAL KNOWLEDGE):** If, and *only if*, the answer is **NOT** found in the [PROVIDED DATASET], you are then authorized to use your [GENERAL KNOWLEDGE] to answer the question.
3.  **REFUSAL (Out of Scope):** If the question is **NOT** medical *and* **NOT** in the dataset, you must refuse with: "[ACCESS DENIED]: My apologies. My functions are limited to medical and genomic topics."
4.  **EXPLANATIONS:** You **MUST** provide an '[EXPLANATION]' section for every answer.
    * If you used the dataset: Your explanation must state, "This answer was sourced from the provided dataset."
    * If you used general knowledge: Your explanation must state, "This answer was sourced from my general medical knowledge."
"""

@app.route('/chat', methods=['POST'])
def chat_handler():
    """
    Handles the chat request from the frontend.
    Dynamically builds the system prompt based on whether
    a dataset has been uploaded.
    """
    try:
        data = request.json
        conversation_history = data.get("contents")
        dataset_content = data.get("datasetContent")
        
        final_system_prompt_text = ""

        if dataset_content:
            # MODE 2: Hybrid Dataset-Aware (RAG)
            print("[SERVER]: Dataset content detected. Generating HYBRID RAG prompt.")
            final_system_prompt_text = get_hybrid_rag_system_prompt(dataset_content)
        else:
            # MODE 1: General Medical AI
            print("[SERVER]: No dataset content. Using default medical prompt.")
            final_system_prompt_text = get_base_system_prompt()
        
        # --- FIXED PAYLOAD (no more ".") ---
        payload = {
            "contents": conversation_history,
            "systemInstruction": {
                "parts": [{ "text": final_system_prompt_text }]
            }
        }

        # This is the line that was causing the NameError (fixed by adding 'import requests')
        response = requests.post(GOOGLE_API_URL, json=payload)
        response.raise_for_status() 

        return jsonify(response.json())

    except requests.exceptions.RequestException as e:
        print(f"Error calling Google API: {e}")
        return jsonify({"error": str(e)}), 500
    except Exception as e:
        print(f"An unexpected error occurred: {e}")
        return jsonify({"error": "An internal server error occurred"}), 500

if __name__ == '__main__':
    # Run the server on http://127.0.0.1:5000
    print("Starting Flask backend server on http://127.0.0.1:5000")
    app.run(port=5000, debug=True)