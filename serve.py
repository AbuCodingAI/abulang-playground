#!/usr/bin/env python3
"""
Simple HTTP server for AbuLang Web IDE
Works on Windows and Linux
"""

import http.server
import socketserver
import webbrowser
import os
import sys
import socket

class MyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Add CORS headers for local development
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()
    
    def log_message(self, format, *args):
        # Suppress log messages for cleaner output
        pass

def find_free_port(start_port=8000, max_attempts=10):
    """Find an available port starting from start_port"""
    for port in range(start_port, start_port + max_attempts):
        try:
            # Try to bind to the port
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.bind(('', port))
                return port
        except OSError:
            continue
    return None

def main():
    # Change to web directory
    web_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(web_dir)
    
    # Find available port
    PORT = find_free_port()
    
    if PORT is None:
        print("Error: Could not find an available port!")
        print("Please close other applications and try again.")
        sys.exit(1)
    
    print("=" * 50)
    print("  AbuLang Web IDE Server")
    print("=" * 50)
    print(f"\nServing from: {web_dir}")
    print(f"Server running at: http://localhost:{PORT}")
    print("\nPress Ctrl+C to stop the server")
    print("=" * 50)
    print()
    
    # Open browser
    webbrowser.open(f'http://localhost:{PORT}')
    
    # Start server
    try:
        with socketserver.TCPServer(("", PORT), MyHTTPRequestHandler) as httpd:
            httpd.allow_reuse_address = True
            try:
                httpd.serve_forever()
            except KeyboardInterrupt:
                print("\n\nServer stopped.")
                sys.exit(0)
    except OSError as e:
        print(f"\nError starting server: {e}")
        print("Try closing other applications using the port.")
        sys.exit(1)

if __name__ == "__main__":
    main()
