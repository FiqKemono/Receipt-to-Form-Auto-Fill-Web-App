# Receipt-to-Form Auto-Fill Web App

A premium, glassmorphism-styled web application that automatically extracts information from receipt images and populates a web form using the Google Gemini AI API.

## Features
- **Beautiful UI**: Dark mode, glassmorphism aesthetics with interactive micro-animations.
- **AI Extraction**: Uses Google's `gemini-2.5-flash` multimodal AI to accurately parse receipts.
- **Auto-Fill Form**: Automatically populates Merchant Name, Date, Total Amount, and Currency.
- **Drag & Drop**: Intuitive file upload zone.
- **Persistent Storage**: Saves scanned receipts to a SQLite database.
- **Dashboard**: A premium dashboard page to view the history of scanned receipts.

## Tech Stack
- **Frontend**: Vanilla HTML5, CSS3, JavaScript
- **Backend**: Python (Flask)
- **Database**: SQLite (SQLAlchemy)
- **AI Model**: Google `gemini-2.5-flash` (via `google-generativeai` SDK)
- **Prompt**: Strict JSON schema extraction instruction to ensure reliable data parsing.

## How to Run Locally

### Prerequisites
- Python 3.8+ installed on your system.
- A Google Gemini API Key.

### 1. Set Up Environment Variables
Create a `.env` file in the root directory and add your Gemini API Key:
```env
GEMINI_API_KEY=your_api_key_here
```

### 2. Install Dependencies
It's recommended to use a virtual environment:
```bash
python -m venv venv
# On Windows:
venv\Scripts\activate
# On Mac/Linux:
source venv/bin/activate

pip install -r requirements.txt
```

### 3. Run the App
```bash
python app.py
```
The application will be accessible at `http://localhost:5000`.

## Model & Prompt Used
**Model**: `gemini-2.5-flash`
**Prompt**: 
> "Analyze this receipt image and extract the following information. Return ONLY a valid JSON object with the following keys, without any markdown formatting like ```json:
> - merchant_name (string)
> - date (string, format YYYY-MM-DD if possible, otherwise exactly as shown)
> - total_amount (number or string containing the final total)
> - currency (string, e.g. USD, EUR, GBP, MYR. Infer from symbol if not explicitly written)
> If a field is not found or unreadable, set its value to null."
