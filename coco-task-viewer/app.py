import os
import json
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# File path to the annotations subset
SUBSET_FILE = os.path.join(os.path.dirname(__file__), "annotations_subset.json")

def load_data():
    if not os.path.exists(SUBSET_FILE):
        return None
    try:
        with open(SUBSET_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        app.logger.error(f"Error loading annotations subset: {e}")
        return None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/data')
def get_data():
    data = load_data()
    if data is None:
        return jsonify({
            "error": "Dataset annotations not found or failed to load. Please run download_coco_tasks.py first."
        }), 404
    return jsonify(data)

if __name__ == '__main__':
    # Start the server on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
