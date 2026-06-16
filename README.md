# BigQuery Release Notes Dashboard

A premium, dark-themed developer dashboard for monitoring, searching, filtering, and tweeting Google Cloud BigQuery release notes. The application automatically fetches the official Google Cloud Atom feed, splits combined date entries into individual categorized updates, and caches data to maintain peak performance.

## 🚀 Features

- **Granular Update Splitting**: Splits grouped release notes (by date) into distinct, actionable items based on category headings (`Feature`, `Issue`, `Change`, `Breaking`, etc.).
- **Smart Twitter/X Sharing**: Select any update to generate a formatted tweet. The frontend automatically truncates the update text to ensure the combined post (Prefix + Snippet + Link) fits within Twitter's 280-character limit.
- **Live Search & Filter**: Instant search capabilities by keywords, along with chip filters to drill down into specific categories.
- **Fast & Reliable Caching**: Features a 10-minute in-memory server cache to minimize requests to Google's feed server, with a fail-safe fallback to cached data if the feed fails.
- **Interactive UI**: Clean sidebar navigation, category-colored badges, active state indicators, custom scrollbars, and micro-animations built purely with Vanilla CSS.

---

## 🛠 Tech Stack

- **Backend**: Python 3, Flask, BeautifulSoup4 (HTML Parsing)
- **Frontend**: Semantic HTML5, Vanilla CSS3 (Custom Variables, Flexbox, Grid), Vanilla ES6+ JavaScript (State Management)

---

## 📂 Project Structure

```text
├── app.py                  # Flask backend & Atom/HTML parsing engine
├── templates/
│   └── index.html          # Semantic HTML5 dashboard layout
├── static/
│   ├── css/
│   │   └── style.css       # Custom dark CSS design system & animations
│   └── js/
│   │   └── main.js        # Data fetching, state management & sharing logic
├── .gitignore              # Standard git exclusions
└── README.md               # Project documentation
```

---

## 💻 Getting Started

### Prerequisites

Make sure you have **Python 3** installed on your machine. You can verify it by running:
```bash
python --version
```

### Installation

1. Clone or copy this project to your local directory.
2. Install the required Python packages:
   ```bash
   pip install flask requests beautifulsoup4
   ```
   *(Or `python -m pip install flask requests beautifulsoup4`)*

### Running the Application

1. Start the Flask server:
   ```bash
   python app.py
   ```
2. Open your web browser and navigate to:
   👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## ⚙️ How it Works

1. **Fetch**: On load or refresh, the backend fetches the Atom XML feed from `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`.
2. **Parse & Segment**: `xml.etree.ElementTree` extracts entries by date. BeautifulSoup processes each entry's HTML and splits it by `<h3>` tags into unique update objects.
3. **Cache**: The response is cached for 600 seconds. A force refresh can be triggered by clicking **Refresh Feed** in the UI.
4. **Interactive State**: The frontend handles sorting (newest/oldest), live keyword highlights, stats updates, copying to clipboard, and X intent composition.
