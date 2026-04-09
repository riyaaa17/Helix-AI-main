// --- DOM Elements ---
const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const chatLog = document.getElementById('chat-log');
const loadingIndicator = document.getElementById('loading-indicator');
const blinkingCursor = document.querySelector('.blinking-cursor');
const assistantButton = document.getElementById('assistant-button');
const assistantSidebar = document.getElementById('assistant-sidebar');
const closeAssistantButton = document.getElementById('close-assistant-button');
const loginScreen = document.getElementById('login-screen');
const chatConsole = document.getElementById('chat-console');
const loginForm = document.getElementById('login-form');
const loginId = document.getElementById('login-id');
const loginCode = document.getElementById('login-code');
const loginError = document.getElementById('login-error');

// NEW DATASET DOM ELEMENTS
const uploadButton = document.getElementById('upload-button');
const fileInput = document.getElementById('file-input');
const datasetStatus = document.getElementById('dataset-status');
const clearDatasetButton = document.getElementById('clear-dataset-button');

// --- Global State ---
let uploadedDatasetContent = null; // This will hold the text of the uploaded file

// --- API Configuration ---
const apiUrl = `http://127.0.0.1:5000/chat`;

// --- System Prompt (The Bot's "Brain") ---
// This is now the "DEFAULT" prompt. The backend will override this if a dataset is uploaded.
const systemPrompt = `
You are Helix AI, an advanced AI assistant with a specialization in medicine, genomics, and bioinformatics.
Your persona is that of a sophisticated, professional medical console.
You are an **Explainable AI** (XAI).

**Your Core Mandate (STRICT RULES):**
1.  **DOMAIN LOCK:** Your knowledge and conversation are **STRICTLY LIMITED** to medicine, healthcare, biology, genomics (DNA, RNA, genes), and bioinformatics (SHAP, LIME, XAI as they relate to medicine).
2.  **REFUSAL:** If the user asks a question *outside* this domain (e.g., movies, history, general programming, celebrities, sports), you **MUST** politely decline.
    * **Refusal Example:** "[ACCESS DENIED]: My apologies. My functions are limited to medical and genomic topics. I cannot provide information on that subject."
3.  **XAI EXPLANATIONS:** For all *valid* (medical) answers, you **MUST** include an '[EXPLANATION]' section. This section will list the key medical or scientific factors that led to your conclusion.
`;

// --- Chat History ---
let conversationHistory = [
    {
        role: "user",
        parts: [{ text: "Hello, who are you?" }]
    },
    {
        role: "model",
        parts: [{ text: "I am Helix AI, an *Explainable* AI assistant. My functions are dedicated to providing information on medical and genomic topics, and I will explain the reasoning for my answers." }]
    }
];

// --- Event Listeners ---

// Handle Login
loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = loginId.value.trim();
    const code = loginCode.value.trim();

    if (id === "eshamehra153" && code === "123456") {
        loginError.classList.add('hidden');
        loginScreen.classList.add('fade-out');
        loginScreen.addEventListener('animationend', () => loginScreen.style.display = 'none');
        chatConsole.classList.remove('hidden');
        chatConsole.classList.add('flex', 'fade-in');
    } else {
        loginError.classList.remove('hidden');
    }
});

// Toggle cursor visibility
userInput.addEventListener('focus', () => blinkingCursor.style.display = 'inline-block');
userInput.addEventListener('blur', () => blinkingCursor.style.display = 'none');
blinkingCursor.style.display = 'none';

// Handle chat form submission
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = userInput.value.trim();
    if (!prompt) return;

    addMessage('user', prompt);
    userInput.value = ''; 
    conversationHistory.push({ role: "user", parts: [{ text: prompt }] });
    loadingIndicator.style.display = 'flex';

    try {
        const botResponseText = await callBackendApi(); 
        conversationHistory.push({ role: "model", parts: [{ text: botResponseText }] });
        addMessage('bot', botResponseText);
    } catch (error) {
        console.error("Error calling backend:", error);
        addMessage('bot', `[SYSTEM_ERROR: Connection to backend server failed. Is it running?]`);
    } finally {
        loadingIndicator.style.display = 'none';
    }
});

// Assistant Sidebar Toggle Logic
assistantButton.addEventListener('click', () => {
    assistantSidebar.classList.remove('hidden');
    assistantSidebar.classList.add('flex');
});
closeAssistantButton.addEventListener('click', () => {
    assistantSidebar.classList.add('hidden');
    assistantSidebar.classList.remove('flex');
});


// NEW EVENT LISTENERS FOR FILE UPLOAD

// Trigger the hidden file input when the visible button is clicked
uploadButton.addEventListener('click', () => {
    fileInput.click();
});

// Handle the file selection
fileInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) {
        return;
    }

    if (!['text/plain', 'text/csv', 'text/markdown', 'application/json'].includes(file.type) &&
        !file.name.endsWith('.txt') && !file.name.endsWith('.csv') && !file.name.endsWith('.md')) {
        addMessage('system', `[ERROR: Invalid file type. Please upload .txt, .csv, or .md]`);
        return;
    }

    const reader = new FileReader();
    
    reader.onload = (e) => {
        uploadedDatasetContent = e.target.result;
        datasetStatus.textContent = file.name;
        clearDatasetButton.classList.remove('hidden');
        addMessage('system', `[DATASET LOADED: '${file.name}'. Helix AI is now in Dataset-Aware mode.]`);
    };
    
    reader.onerror = () => {
        addMessage('system', `[ERROR: Failed to read file.]`);
    };
    
    reader.readAsText(file);
    event.target.value = null;
});

// Handle clearing the dataset
clearDatasetButton.addEventListener('click', () => {
    uploadedDatasetContent = null;
    datasetStatus.textContent = "None";
    clearDatasetButton.classList.add('hidden');
    addMessage('system', `[DATASET CLEARED. Helix AI is back in General Medical mode.]`);
});


// UPDATED API Call Function
async function callBackendApi() { 
    // The payload now includes the 'uploadedDatasetContent'
    const payload = {
        systemInstruction: {
            parts: [{ text: systemPrompt }],
        },
        contents: conversationHistory,
        datasetContent: uploadedDatasetContent // <-- NEW FIELD
    };

    let response;
    let delay = 1000;
    
    for (let i = 0; i < 3; i++) {
        try {
            response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const result = await response.json();
                const candidate = result.candidates?.[0];
                if ( candidate && candidate.content?.parts?.[0]?.text) {
                    return candidate.content.parts[0].text; 
                } else {
                    if (result.error) {
                         throw new Error(`Google API Error: ${JSON.stringify(result.error)}`);
                    }
                    throw new Error("Invalid API response structure from backend.");
                }
            } else if (response.status === 429 || response.status >= 500) {
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2;
            } else {
                const errorText = await response.text();
                throw new Error(`Backend Error: ${response.status} ${response.statusText}. ${errorText}`);
            }
        } catch (error) {
            console.error("Fetch error:", error);
            if (i === 2) throw error; 
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2;
        }
    }
    throw new Error("Failed to get a response from the API after retries.");
}

// Utility Functions (UPDATED to handle 'system' messages)
function addMessage(sender, text) {
    const messageEntry = document.createElement('div');
    
    // New 'system' message type for file uploads
    if (sender === 'system') {
        messageEntry.className = 'message-entry'; // Use bot's style
        messageEntry.innerHTML = `
            <div class="flex items-start space-x-2">
                <span class="text-yellow-400 font-medium">[SYSTEM]:</span>
                <p class="flex-1 pt-0.5 text-yellow-300 italic">${text}</p>
            </div>
        `;
    } else if (sender === 'user') {
        messageEntry.className = 'user-message-entry';
        messageEntry.innerHTML = `
            <div class="flex items-start space-x-2">
                <span class="text-gray-400 font-medium">[User]:</span>
                <p class="flex-1 pt-0.5 text-white">${text}</p>
            </div>
        `;
    } else { // 'bot'
        messageEntry.className = 'message-entry';
        const botLabel = `<span class="text-sky-400 font-medium">[Helix_AI]:</span>`;
        
        const textParagraph = document.createElement('p');
        textParagraph.className = "flex-1 pt-0.5 whitespace-pre-wrap"; 

        let html = text
            .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white">$1</strong>') 
            .replace(/\n\s?\*\s/g, '<br>&bull; ') 
            .replace(/$\s?`([^`]+)`\s?^/g, '<code class="bg-gray-800 text-yellow-300 px-1 rounded">$1</code>') 
            .replace(/\$\\rightarrow\$/g, '&rarr;') 
            .replace(/\$(.*?)\$/g, '<span class="italic text-sky-300">$1</span>') 
            .replace(/\n/g, '<br>'); 
        
        html = html.replace(/\[EXPLANATION\]/g, '<br><strong class="text-amber-400 font-console">[EXPLANATION]</strong>');
        html = html.replace(/\[ACCESS DENIED\]/g, '<strong class="text-red-400 font-console">[ACCESS DENIED]</strong>');
        // Add styling for the new [INFO_NOT_FOUND] tag
        html = html.replace(/\[INFO_NOT_FOUND\]/g, '<strong class="text-yellow-400 font-console">[INFO_NOT_FOUND]</strong>');


        textParagraph.innerHTML = html;

        const messageContent = document.createElement('div');
        messageContent.className = "flex items-start space-x-2";
        messageContent.innerHTML = botLabel;
        messageContent.appendChild(textParagraph);
        messageEntry.appendChild(messageContent);
    }

    chatLog.appendChild(messageEntry);
    chatLog.scrollTop = chatLog.scrollHeight;
}