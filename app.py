import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, send_from_directory
from bs4 import BeautifulSoup

app = Flask(__name__, static_folder='static', template_folder='templates')

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 600  # 10 minutes in seconds

# Simple in-memory cache
cache = {
    'data': None,
    'expiry': 0
}

def parse_xml_feed(xml_content):
    """
    Parses the Atom XML feed and splits multiple release notes per date into separate items.
    """
    root = ET.fromstring(xml_content)
    
    # Namespaces
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        id_el = entry.find('atom:id', ns)
        updated_el = entry.find('atom:updated', ns)
        link_el = entry.find('atom:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry.find('atom:link', ns)
        content_el = entry.find('atom:content', ns)
        
        date_str = title_el.text.strip() if title_el is not None else "Unknown Date"
        entry_id = id_el.text.strip() if id_el is not None else ""
        link_url = link_el.attrib.get('href', '') if link_el is not None else ""
        html_content = content_el.text if content_el is not None else ""
        
        if not html_content:
            continue
            
        # Parse HTML content inside Atom feed and split by <h3> (Feature, Issue, Change, etc.)
        soup = BeautifulSoup(html_content, 'html.parser')
        
        current_type = None
        current_html = []
        current_text = []
        
        # Helper to push item
        def add_item(type_name, html_list, text_list):
            item_html = "".join(html_list)
            # Clean up the html
            item_soup = BeautifulSoup(item_html, 'html.parser')
            # Adjust links to open in a new tab
            for a in item_soup.find_all('a'):
                a['target'] = '_blank'
                a['rel'] = 'noopener noreferrer'
            
            cleaned_html = str(item_soup)
            cleaned_text = " ".join([t.strip() for t in text_list if t.strip()])
            
            # Sub-id to make it unique (e.g. #June_15_2026_Feature_0)
            sub_id = f"{entry_id}_{type_name}_{len(entries)}"
            
            entries.append({
                'id': sub_id,
                'date': date_str,
                'link': link_url,
                'type': type_name,
                'content': cleaned_html,
                'plain_text': cleaned_text
            })

        for child in soup.children:
            # We skip whitespace and navigation structures
            if child.name == 'h3':
                # Save previous category block if exists
                if current_type and (current_html or current_text):
                    add_item(current_type, current_html, current_text)
                
                current_type = child.get_text().strip()
                current_html = []
                current_text = []
            elif child.name in ['p', 'ul', 'ol', 'div', 'blockquote', 'h4', 'h5', 'h6', 'table']:
                if current_type:
                    current_html.append(str(child))
                    current_text.append(child.get_text())
                else:
                    # Content before any h3, default to Feature or Info
                    current_type = "Notice"
                    current_html.append(str(child))
                    current_text.append(child.get_text())
            elif isinstance(child, str) and child.strip():
                if current_type:
                    current_text.append(child)
                    current_html.append(child)
        
        # Save last item of this entry
        if current_type and (current_html or current_text):
            add_item(current_type, current_html, current_text)
            
    return entries

def fetch_and_parse_notes():
    """
    Fetches the BigQuery release notes feed and parses it. Uses cache if valid.
    """
    now = time.time()
    if cache['data'] is not None and now < cache['expiry']:
        return cache['data'], None
        
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleaseNotesTracker/1.0'}
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_data = response.read()
            
        notes = parse_xml_feed(xml_data)
        
        # Update cache
        cache['data'] = notes
        cache['expiry'] = now + CACHE_DURATION
        return notes, None
    except Exception as e:
        # Fallback to cache if request fails
        if cache['data'] is not None:
            return cache['data'], f"Failed to refresh feed: {str(e)}. Showing cached data."
        return [], f"Failed to fetch feed: {str(e)}"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    notes, error = fetch_and_parse_notes()
    return jsonify({
        'success': error is None or len(notes) > 0,
        'notes': notes,
        'error': error
    })

@app.route('/api/notes/refresh', methods=['POST'])
def refresh_notes():
    # Force expiry of cache
    cache['expiry'] = 0
    notes, error = fetch_and_parse_notes()
    return jsonify({
        'success': error is None or len(notes) > 0,
        'notes': notes,
        'error': error
    })

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
