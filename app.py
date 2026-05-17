import os
import json
from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from dotenv import load_dotenv
from datetime import datetime, timedelta
import google.generativeai as genai
from PIL import Image

# Load environment variables
load_dotenv()

app = Flask(__name__)

# Configure Database
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///receipts.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

def get_malaysia_time():
    return datetime.utcnow() + timedelta(hours=8)

# Define Receipt Model
class Receipt(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    merchant_name = db.Column(db.String(100), nullable=True)
    date = db.Column(db.String(20), nullable=True)
    total_amount = db.Column(db.String(50), nullable=True)
    currency = db.Column(db.String(10), nullable=True)
    created_at = db.Column(db.DateTime, default=get_malaysia_time)

    def to_dict(self):
        return {
            'id': self.id,
            'merchant_name': self.merchant_name,
            'date': self.date,
            'total_amount': self.total_amount,
            'currency': self.currency,
            'created_at': self.created_at.isoformat()
        }

# Create tables
with app.app_context():
    db.create_all()

# Configure Gemini API
genai.configure(api_key=os.environ.get("GEMINI_API_KEY"))

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/extract', methods=['POST'])
def extract_receipt():
    if 'receipt' not in request.files:
        return jsonify({'error': 'No receipt image provided'}), 400
        
    file = request.files['receipt']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    try:
        # Open the image using PIL
        image = Image.open(file)
        
        # Prepare the prompt
        prompt = """
        Analyze this receipt image and extract the following information. 
        Return ONLY a valid JSON object with the following keys, without any markdown formatting like ```json:
        - merchant_name (string)
        - date (string, format YYYY-MM-DD if possible, otherwise exactly as shown)
        - total_amount (number or string containing the final total)
        - currency (string, e.g. USD, EUR, GBP, MYR. Infer from symbol if not explicitly written)
        
        If a field is not found or unreadable, set its value to null.
        """
        
        # Dynamically find an available model that supports image generation
        available_models = []
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                available_models.append(m.name)
        
        # Prefer models in this order (newer models first)
        preferred_models = [
            'models/gemini-2.5-flash',
            'models/gemini-2.5-flash-latest',
            'models/gemini-1.5-flash', 
            'models/gemini-1.5-flash-latest'
        ]
        
        selected_model_name = None
        for pref in preferred_models:
            if pref in available_models:
                selected_model_name = pref
                break
                
        # If no preferred model is found, just use the first available one that has 'vision' or 'flash' in it
        if not selected_model_name:
            for m in available_models:
                if 'vision' in m or 'flash' in m:
                    selected_model_name = m
                    break
                    
        # Ultimate fallback to any model
        if not selected_model_name and available_models:
            selected_model_name = available_models[0]
            
        print(f"Using dynamically selected model: {selected_model_name}")
        
        if not selected_model_name:
            return jsonify({'error': 'No suitable models found for this API key'}), 404
            
        # Call the Gemini model (strip the 'models/' prefix since GenerativeModel prepends it)
        model_name_clean = selected_model_name.replace('models/', '')
        response = genai.GenerativeModel(model_name_clean).generate_content([prompt, image])
        
        # Clean up the response text to parse JSON
        response_text = response.text.strip()
        
        # Sometimes the model might still wrap in markdown despite instructions
        if response_text.startswith('```json'):
            response_text = response_text[7:]
        if response_text.startswith('```'):
            response_text = response_text[3:]
        if response_text.endswith('```'):
            response_text = response_text[:-3]
            
        # Parse the JSON string into a Python dictionary
        extracted_data = json.loads(response_text.strip())
        
        return jsonify(extracted_data)
        
    except Exception as e:
        print(f"Error processing receipt: {str(e)}")
        return jsonify({'error': f'Failed to process receipt: {str(e)}'}), 500

@app.route('/api/receipts', methods=['POST'])
def save_receipt():
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        new_receipt = Receipt(
            merchant_name=data.get('merchant_name'),
            date=data.get('date'),
            total_amount=data.get('total_amount'),
            currency=data.get('currency')
        )
        
        db.session.add(new_receipt)
        db.session.commit()
        
        return jsonify({'message': 'Receipt saved successfully', 'receipt': new_receipt.to_dict()}), 201
        
    except Exception as e:
        print(f"Error saving receipt: {str(e)}")
        db.session.rollback()
        return jsonify({'error': f'Failed to save receipt: {str(e)}'}), 500


@app.route('/api/receipts/<int:receipt_id>', methods=['DELETE'])
def delete_receipt(receipt_id):
    try:
        receipt = Receipt.query.get(receipt_id)
        if not receipt:
            return jsonify({'error': 'Receipt not found'}), 404
            
        db.session.delete(receipt)
        db.session.commit()
        return jsonify({'message': 'Receipt deleted successfully'}), 200
    except Exception as e:
        print(f"Error deleting receipt: {str(e)}")
        db.session.rollback()
        return jsonify({'error': f'Failed to delete receipt: {str(e)}'}), 500

@app.route('/dashboard')
def dashboard():
    receipts = Receipt.query.order_by(Receipt.created_at.desc()).all()
    return render_template('dashboard.html', receipts=receipts)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
