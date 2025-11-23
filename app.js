/**
 * AbuLang Web IDE - Main Application
 */

// Initialize interpreter and highlighter
const interpreter = new AbuLangInterpreter();
const highlighter = new AbuLangHighlighter();

// DOM Elements
const codeEditor = document.getElementById('codeEditor');
const output = document.getElementById('output');
const runBtn = document.getElementById('runBtn');
const clearBtn = document.getElementById('clearBtn');
const clearOutputBtn = document.getElementById('clearOutputBtn');
const helpBtn = document.getElementById('helpBtn');
const examplesBtn = document.getElementById('examplesBtn');
const newBtn = document.getElementById('newBtn');
const saveBtn = document.getElementById('saveBtn');
const loadBtn = document.getElementById('loadBtn');

// Modals
const helpModal = document.getElementById('helpModal');
const examplesModal = document.getElementById('examplesModal');

// Example code snippets
const examples = {
    'hello-world': `show "Hello, World!"
show "Welcome to AbuLang!"`,

    'variables': `show "=== Variables Demo ==="
x = 10
y = 5
name = "Abu"

show "x ="
show x
show "y ="
show y
show "name ="
show name

result = plus(x, y)
show "x + y ="
show result`,

    'loops': `show "=== For Loop ==="
loopf i in range(5):
    show i

show "=== While Loop ==="
count = 0
while count < 3:
    show count
    count = plus(count, 1)`,

    'functions': `show "=== Functions Demo ==="

def greet(name):
    show "Hello"
    show name

greet("Abu")
greet("World")

def add(a, b):
    result = plus(a, b)
    show result

add(10, 5)`,

    'libraries': `show "=== DataStorage Demo ==="

Create DataStorage as db

x = "test"
y = "data"

store x into db
store y into db

show "Stored data:"
return contents db`
};

// Run code
function runCode() {
    const code = codeEditor.value;

    if (!code.trim()) {
        displayOutput([{ text: 'No code to run!', type: 'error' }]);
        return;
    }

    output.innerHTML = '<div class="output-line output-info">Running...</div>';

    setTimeout(() => {
        const result = interpreter.run(code);
        displayOutput(result.output);
    }, 100);
}

// Display output
function displayOutput(outputLines) {
    output.innerHTML = '';

    if (outputLines.length === 0) {
        output.innerHTML = '<div class="output-line output-success">✓ Code executed successfully (no output)</div>';
        return;
    }

    outputLines.forEach(line => {
        const div = document.createElement('div');
        div.className = 'output-line';

        if (line.type === 'error') {
            div.className += ' output-error';
            div.textContent = '✗ ' + line.text;
        } else if (line.type === 'success') {
            div.className += ' output-success';
            div.textContent = '✓ ' + line.text;
        } else if (line.type === 'info') {
            div.className += ' output-info';
            div.textContent = 'ℹ ' + line.text;
        } else {
            div.textContent = line.text;
        }

        output.appendChild(div);
    });

    output.scrollTop = output.scrollHeight;
}

// Clear editor
function clearEditor() {
    if (codeEditor.value.trim() && !confirm('Clear all code?')) {
        return;
    }
    codeEditor.value = '';
    codeEditor.focus();
}

// Clear output
function clearOutput() {
    output.innerHTML = '<div class="output-line output-info">Output cleared</div>';
}

// New file
function newFile() {
    if (codeEditor.value.trim() && !confirm('Create new file? Current code will be lost.')) {
        return;
    }
    codeEditor.value = '';
    clearOutput();
    codeEditor.focus();
}

// Save code to file (download)
function saveCode() {
    const code = codeEditor.value;
    let filename = prompt('Enter filename:', 'mycode.abu');

    if (!filename) return;

    // Ensure .abu extension
    if (!filename.endsWith('.abu')) {
        filename += '.abu';
    }

    try {
        // Create a blob with the code
        const blob = new Blob([code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);

        // Create download link
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();

        // Cleanup
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        // Also save to localStorage as backup
        localStorage.setItem('abulang_' + filename, code);

        displayOutput([{ text: `Saved as ${filename} (downloaded to your Downloads/AbuFile folder)`, type: 'success' }]);
    } catch (e) {
        displayOutput([{ text: 'Failed to save: ' + e.message, type: 'error' }]);
    }
}

// Load code from localStorage
function loadCode() {
    const filename = prompt('Enter filename to load:', 'mycode.abu');

    if (!filename) return;

    try {
        const code = localStorage.getItem('abulang_' + filename);

        if (code === null) {
            displayOutput([{ text: `File not found: ${filename}`, type: 'error' }]);
            return;
        }

        codeEditor.value = code;
        displayOutput([{ text: `Loaded ${filename}`, type: 'success' }]);
    } catch (e) {
        displayOutput([{ text: 'Failed to load: ' + e.message, type: 'error' }]);
    }
}

// Load example
function loadExample(exampleName) {
    if (examples[exampleName]) {
        codeEditor.value = examples[exampleName];
        examplesModal.style.display = 'none';
        clearOutput();
        codeEditor.focus();
    }
}

// Event Listeners
runBtn.addEventListener('click', runCode);
clearBtn.addEventListener('click', clearEditor);
clearOutputBtn.addEventListener('click', clearOutput);
newBtn.addEventListener('click', newFile);
saveBtn.addEventListener('click', saveCode);
loadBtn.addEventListener('click', loadCode);

// Help modal
helpBtn.addEventListener('click', () => {
    helpModal.style.display = 'block';
});

// Examples modal
examplesBtn.addEventListener('click', () => {
    examplesModal.style.display = 'block';
});

// Close modals
document.querySelectorAll('.close').forEach(closeBtn => {
    closeBtn.addEventListener('click', function () {
        this.closest('.modal').style.display = 'none';
    });
});

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        e.target.style.display = 'none';
    }
});

// Example buttons
document.querySelectorAll('.example-btn').forEach(btn => {
    btn.addEventListener('click', function () {
        loadExample(this.dataset.example);
    });
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'F5') {
        e.preventDefault();
        runCode();
    }

    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        runCode();
    }

    if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        saveCode();
    }
});

// Tab key support in editor
codeEditor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
        e.preventDefault();
        const start = codeEditor.selectionStart;
        const end = codeEditor.selectionEnd;
        const value = codeEditor.value;

        codeEditor.value = value.substring(0, start) + '    ' + value.substring(end);
        codeEditor.selectionStart = codeEditor.selectionEnd = start + 4;
    }
});

// Initial message
displayOutput([
    { text: 'Welcome to AbuLang Web IDE! 🚀', type: 'success' },
    { text: 'Write your code and press F5 or click Run to execute.', type: 'info' }
]);

// Focus editor on load
codeEditor.focus();
