/**
 * AbuLang Syntax Highlighter
 */

class AbuLangHighlighter {
    constructor() {
        // Define syntax categories
        this.keywords = [
            'show', 'check', 'if', 'else', 'other', 'elif', 'elifi',
            'loopf', 'for', 'while', 'scan', 'break', 'stop', 'continue', 'conti', 'skip',
            'def', 'return', 'use', 'from', 'import', 'as',
            'Create', 'DataStorage', 'BrowserStorage',
            'store', 'into', 'pull', 'clear', 'in'
        ];

        this.functions = [
            'plus', 'minus', 'multi', 'divid', 'expon', 'modul',
            'strip', 'lower', 'upper', 'lengt', 'replc', 'findt', 'joinc',
            'split', 'includes', 'matches', 'ask', 'prompt', 'alert', 'confirm',
            'floor', 'ceili', 'absof', 'sumup', 'avera', 'range',
            'print_page', 'console'
        ];

        this.storageCommands = [
            'contents', 'latest_contents', 'isolate', 'while', 'run', 'find'
        ];
    }

    highlight(code) {
        const lines = code.split('\n');
        const highlightedLines = lines.map(line => this.highlightLine(line));
        return highlightedLines.join('\n');
    }

    highlightLine(line) {
        // Handle comments
        if (line.trim().startsWith('#')) {
            return `<span class="comment">${this.escapeHtml(line)}</span>`;
        }

        // Handle strings first
        let result = '';
        let inString = false;
        let stringChar = '';
        let currentToken = '';
        let i = 0;

        while (i < line.length) {
            const char = line[i];

            // String handling
            if ((char === '"' || char === "'") && (i === 0 || line[i - 1] !== '\\')) {
                if (!inString) {
                    // Process token before string
                    if (currentToken) {
                        result += this.highlightToken(currentToken);
                        currentToken = '';
                    }
                    inString = true;
                    stringChar = char;
                    currentToken = char;
                } else if (char === stringChar) {
                    currentToken += char;
                    result += `<span class="string">${this.escapeHtml(currentToken)}</span>`;
                    currentToken = '';
                    inString = false;
                } else {
                    currentToken += char;
                }
            } else if (inString) {
                currentToken += char;
            } else if (/[a-zA-Z_]/.test(char)) {
                currentToken += char;
            } else {
                if (currentToken) {
                    result += this.highlightToken(currentToken);
                    currentToken = '';
                }
                result += this.escapeHtml(char);
            }

            i++;
        }

        // Process remaining token
        if (currentToken) {
            if (inString) {
                result += `<span class="string">${this.escapeHtml(currentToken)}</span>`;
            } else {
                result += this.highlightToken(currentToken);
            }
        }

        return result;
    }

    highlightToken(token) {
        // Check if it's a keyword
        if (this.keywords.includes(token)) {
            return `<span class="keyword">${this.escapeHtml(token)}</span>`;
        }

        // Check if it's a function
        if (this.functions.includes(token)) {
            return `<span class="function">${this.escapeHtml(token)}</span>`;
        }

        // Check if it's a storage command
        if (this.storageCommands.includes(token)) {
            return `<span class="keyword">${this.escapeHtml(token)}</span>`;
        }

        // Check if it's a valid variable name (starts with letter or underscore)
        if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(token)) {
            return `<span class="variable">${this.escapeHtml(token)}</span>`;
        }

        // Invalid syntax
        return `<span class="invalid">${this.escapeHtml(token)}</span>`;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Export
window.AbuLangHighlighter = AbuLangHighlighter;
