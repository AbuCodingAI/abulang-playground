/**
 * AbuLang JavaScript Interpreter
 * Implements AbuLang syntax in the browser
 */

// Custom DataStorage class - isolated storage that doesn't use browser localStorage
class DataStorage {
    constructor() {
        this.data = {};
    }

    setItem(key, value) {
        this.data[key] = String(value);
    }

    getItem(key) {
        return this.data[key] || null;
    }

    removeItem(key) {
        delete this.data[key];
    }

    clear() {
        this.data = {};
    }

    key(index) {
        const keys = Object.keys(this.data);
        return keys[index] || null;
    }

    get length() {
        return Object.keys(this.data).length;
    }
}

// AbuFileCollector class - manages file operations
class AbuFileCollector {
    constructor() {
        this.files = {};
    }

    // Find a file by name in localStorage
    find(filename) {
        // Ensure .abu extension
        if (!filename.endsWith('.abu')) {
            filename += '.abu';
        }

        // Try to load from localStorage
        const content = localStorage.getItem('abulang_' + filename);

        if (content !== null) {
            this.files[filename] = content;
            return content;
        }

        throw new Error(`File not found: ${filename}`);
    }

    // List all saved files
    list() {
        const files = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('abulang_')) {
                files.push(key.substring(8)); // Remove 'abulang_' prefix
            }
        }
        return files;
    }

    // Get file content
    get(filename) {
        if (this.files[filename]) {
            return this.files[filename];
        }
        return this.find(filename);
    }
}

class AbuLangInterpreter {
    constructor() {
        this.context = {};
        this.output = [];
        this.inputCallback = null;
    }

    // Clear context and output
    reset() {
        this.context = {};
        this.output = [];
    }

    // Add output line
    addOutput(text, type = 'normal') {
        this.output.push({ text: String(text), type });
    }

    // Get all output
    getOutput() {
        return this.output;
    }

    // Translate AbuLang to JavaScript
    translateLine(line) {
        line = line.trim();

        // Skip empty lines and comments
        if (!line || line.startsWith('#') || line.startsWith('//')) {
            return null;
        }

        // show command (also support print)
        if (line.startsWith('show ') || line.startsWith('print(')) {
            let expr;
            if (line.startsWith('show ')) {
                expr = line.substring(5).trim();
            } else {
                // Extract from print(...)
                const match = line.match(/^print\s*\((.+)\)$/);
                if (match) {
                    expr = match[1].trim();
                } else {
                    expr = line.substring(6).trim();
                }
            }
            return `this.addOutput(${this.translateExpression(expr)})`;
        }

        // ask command (simplified - returns prompt for now)
        if (line.startsWith('ask ')) {
            const prompt = line.substring(4).trim();
            return `prompt(${this.translateExpression(prompt)})`;
        }

        // Variable assignment with =:
        if (line.includes('=:')) {
            const [varName, expr] = line.split('=:').map(s => s.trim());
            return this.handleInverseWalrus(varName, expr);
        }

        // Regular variable assignment
        if (line.includes('=') && !line.includes('==') && !line.includes('!=') && !line.includes('<=') && !line.includes('>=')) {
            const [varName, expr] = line.split('=').map(s => s.trim());

            // Handle prompt in assignment
            if (expr.startsWith('prompt ')) {
                const message = expr.substring(7).trim();
                return `this.context.${varName} = prompt(${this.translateExpression(message)})`;
            }

            return `this.context.${varName} = ${this.translateExpression(expr)}`;
        }

        // Import statement - from AbuFile import AbuFileCollector
        if (line.match(/^from\s+AbuFile\s+import\s+(\w+)/i)) {
            const match = line.match(/^from\s+AbuFile\s+import\s+(\w+)/i);
            const className = match[1];
            if (className === 'AbuFileCollector') {
                return `this.context.${className} = new AbuFileCollector()`;
            }
            return `// Unknown class: ${className}`;
        }

        // while run - execute method on object
        if (line.match(/^while\s+run\s+(\w+)\s+(\w+)\((.+)\)/i)) {
            const match = line.match(/^while\s+run\s+(\w+)\s+(\w+)\((.+)\)/i);
            const objName = match[1];
            const method = match[2];
            const args = match[3];
            return `this.context.${objName}.${method}(${this.translateExpression(args)})`;
        }

        // Function definition - def funcName(args):
        if (line.startsWith('def ')) {
            const match = line.match(/^def\s+(\w+)\s*\(([^)]*)\)\s*:?$/);
            if (match) {
                const [, funcName, params] = match;
                const paramList = params.split(',').map(p => p.trim()).filter(p => p);
                // Store params in context so they're accessible inside the function
                const paramAssignments = paramList.map(p => `this.context.${p} = ${p};`).join(' ');
                return `this.context.${funcName} = (${paramList.join(', ')}) => {\n${paramAssignments}`;
            }
        }

        // return contents DS (must be before general return statement)
        if (line.match(/^return\s+contents\s+(\w+)/i)) {
            const match = line.match(/^return\s+contents\s+(\w+)/i);
            const storage = match[1];
            return `this.addOutput(Object.keys(this.context.${storage}.data).map(k => k + ': ' + this.context.${storage}.getItem(k)).join('\\n'))`;
        }

        // return statement
        if (line.startsWith('return ')) {
            const expr = line.substring(7).trim();
            if (expr) {
                return `return ${this.translateExpression(expr)}`;
            }
            return 'return';
        }

        // Control flow - check (if)
        if (line.startsWith('check ') || line.startsWith('if ')) {
            const condition = line.replace(/^(check|if)\s+/, '').replace(/:$/, '');
            return `if (${this.translateExpression(condition)}) {`;
        }

        // elif
        if (line.startsWith('elifi ') || line.startsWith('elif ')) {
            const condition = line.replace(/^(elifi|elif)\s+/, '').replace(/:$/, '');
            return `} else if (${this.translateExpression(condition)}) {`;
        }

        // else
        if (line.startsWith('other') || line.startsWith('else')) {
            return '} else {';
        }

        // Loop - loopf (for) or scan
        if (line.startsWith('loopf ') || line.startsWith('for ') || line.startsWith('scan ')) {
            const match = line.match(/(?:loopf|for|scan)\s+(\w+)\s+in\s+(.+):/);
            if (match) {
                const [, varName, iterable] = match;
                return `for (const ${varName} of ${this.translateExpression(iterable)}) {\nthis.context.${varName} = ${varName};`;
            }
        }

        // while loop
        if (line.startsWith('while ')) {
            const condition = line.replace(/^while\s+/, '').replace(/:$/, '');
            return `while (${this.translateExpression(condition)}) {`;
        }

        // break
        if (line === 'break' || line === 'stop') {
            return 'break';
        }

        // continue
        if (line === 'conti' || line === 'continue' || line === 'skip') {
            return 'continue';
        }

        // print_page command
        if (line.startsWith('print_page')) {
            return 'this.print_page()';
        }

        // alert command (browser alert dialog)
        if (line.startsWith('alert ')) {
            const message = line.substring(6).trim();
            return `alert(${this.translateExpression(message)})`;
        }

        // confirm command (browser confirm dialog)
        if (line.startsWith('confirm ')) {
            const message = line.substring(8).trim();
            return `confirm(${this.translateExpression(message)})`;
        }

        // prompt command (browser prompt dialog)
        if (line.startsWith('prompt ')) {
            const message = line.substring(7).trim();
            return `prompt(${this.translateExpression(message)})`;
        }

        // Create DataStorage as DS (isolated storage)
        if (line.match(/^Create\s+DataStorage\s+as\s+(\w+)/i)) {
            const match = line.match(/^Create\s+DataStorage\s+as\s+(\w+)/i);
            const varName = match[1];
            return `this.context.${varName} = new DataStorage()`;
        }

        // Create BrowserStorage as DS (uses actual localStorage)
        if (line.match(/^Create\s+BrowserStorage\s+as\s+(\w+)/i)) {
            const match = line.match(/^Create\s+BrowserStorage\s+as\s+(\w+)/i);
            const varName = match[1];
            return `this.context.${varName} = localStorage`;
        }

        // use localStorage as ls (shorthand for BrowserStorage)
        if (line.match(/^use\s+localStorage\s+as\s+(\w+)/i)) {
            const match = line.match(/^use\s+localStorage\s+as\s+(\w+)/i);
            const varName = match[1];
            return `this.context.${varName} = localStorage`;
        }

        // console command (run JavaScript in console)
        if (line.startsWith('console ')) {
            const command = line.substring(8).trim();
            return `console.log(${this.translateExpression(command)})`;
        }

        // store x as type into DS (with type conversion)
        if (line.match(/^store\s+(\w+)\s+as\s+(int|str|float|string|number)\s+into\s+(\w+)/i)) {
            const match = line.match(/^store\s+(\w+)\s+as\s+(int|str|float|string|number)\s+into\s+(\w+)/i);
            const value = match[1];
            const type = match[2].toLowerCase();
            const storage = match[3];

            let conversion = '';
            if (type === 'int' || type === 'number') {
                conversion = `parseInt(this.context.${value})`;
            } else if (type === 'float') {
                conversion = `parseFloat(this.context.${value})`;
            } else if (type === 'str' || type === 'string') {
                conversion = `String(this.context.${value})`;
            }

            return `this.context.${storage}.setItem('${value}_${type}', ${conversion})`;
        }

        // store x into DS (default string conversion)
        if (line.match(/^store\s+(\w+)\s+into\s+(\w+)/i)) {
            const match = line.match(/^store\s+(\w+)\s+into\s+(\w+)/i);
            const value = match[1];
            const storage = match[2];
            return `this.context.${storage}.setItem('${value}', String(this.context.${value}))`;
        }

        // pull x as new_x from DS (pull with rename)
        if (line.match(/^pull\s+(\w+)\s+as\s+(\w+)\s+from\s+(\w+)/i)) {
            const match = line.match(/^pull\s+(\w+)\s+as\s+(\w+)\s+from\s+(\w+)/i);
            const sourceKey = match[1];
            const targetVar = match[2];
            const storage = match[3];
            return `this.context.${targetVar} = this.context.${storage}.getItem('${sourceKey}')`;
        }

        // retrieve type from DS (get all values of a specific type)
        if (line.match(/^retrieve\s+(int|str|float|string|number)\s+from\s+(\w+)/i)) {
            const match = line.match(/^retrieve\s+(int|str|float|string|number)\s+from\s+(\w+)/i);
            const type = match[1].toLowerCase();
            const storage = match[2];
            return `this.addOutput(Object.keys(this.context.${storage}.data).filter(k => k.endsWith('_${type}')).map(k => k + ': ' + this.context.${storage}.getItem(k)).join('\\n'))`;
        }

        // pull x from DS (pull with same name)
        if (line.match(/^pull\s+(\w+)\s+from\s+(\w+)/i)) {
            const match = line.match(/^pull\s+(\w+)\s+from\s+(\w+)/i);
            const varName = match[1];
            const storage = match[2];
            return `this.context.${varName} = this.context.${storage}.getItem('${varName}')`;
        }

        // from contents DS isolate ab
        if (line.match(/^from\s+contents\s+(\w+)\s+isolate\s+(\w+)/i)) {
            const match = line.match(/^from\s+contents\s+(\w+)\s+isolate\s+(\w+)/i);
            const storage = match[1];
            const pattern = match[2];
            return `this.addOutput(Object.keys(this.context.${storage}.data).filter(k => k.includes('${pattern}')).map(k => k + ': ' + this.context.${storage}.getItem(k)).join('\\n'))`;
        }

        // latest_contents DS x
        if (line.match(/^latest_contents\s+(\w+)\s+(.+)/i)) {
            const match = line.match(/^latest_contents\s+(\w+)\s+(.+)/i);
            const storage = match[1];
            const count = match[2].trim();
            return `this.addOutput(Object.keys(this.context.${storage}.data).slice(-${this.translateExpression(count)}).map(k => k + ': ' + this.context.${storage}.getItem(k)).join('\\n'))`;
        }

        // clear DS
        if (line.match(/^clear\s+(\w+)/i)) {
            const match = line.match(/^clear\s+(\w+)/i);
            const storage = match[1];
            return `this.context.${storage}.clear(); this.addOutput('Cleared ${storage}', 'success')`;
        }

        // Function call - funcName(args)
        if (line.match(/^(\w+)\s*\(/)) {
            return this.translateExpression(line);
        }

        // Return as-is for JavaScript compatibility
        return line;
    }

    // Translate expressions
    translateExpression(expr) {
        expr = expr.trim();

        // Handle string literals
        if (expr.startsWith('"') || expr.startsWith("'")) {
            return expr;
        }

        // Handle numbers
        if (!isNaN(expr) && expr !== '') {
            return expr;
        }

        // Handle comparisons with strings (preserve string literals)
        if (expr.includes('==') || expr.includes('!=') || expr.includes('<') || expr.includes('>')) {
            // Split by comparison operators but preserve strings
            const parts = expr.split(/(==|!=|<=|>=|<|>)/);
            const translated = parts.map((part, i) => {
                // Don't translate operators
                if (i % 2 === 1) return part;
                // Don't translate string literals
                if (part.trim().startsWith('"') || part.trim().startsWith("'")) return part;
                // Translate variables
                return this.translateExpression(part);
            });
            return translated.join('');
        }

        // Built-in function names
        const builtInFunctions = ['range', 'plus', 'minus', 'multi', 'divid', 'expon', 'modul',
            'strip', 'lower', 'upper', 'lengt', 'print_page', 'floor', 'ceili', 'absof',
            'sumup', 'avera', 'replc', 'findt', 'joinc', 'split', 'includes', 'matches', 'ask'];

        // First, replace built-in function calls
        builtInFunctions.forEach(funcName => {
            const regex = new RegExp(`\\b${funcName}\\s*\\(`, 'g');
            expr = expr.replace(regex, `this.${funcName}(`);
        });

        // Then replace variable references (but not inside strings)
        const keywords = ['true', 'false', 'null', 'undefined', 'this', 'let', 'const', 'var', 'prompt', 'alert', 'confirm'];

        // Split by strings to avoid replacing inside them
        const parts = [];
        let current = '';
        let inString = false;
        let stringChar = '';

        for (let i = 0; i < expr.length; i++) {
            const char = expr[i];
            if ((char === '"' || char === "'") && (i === 0 || expr[i - 1] !== '\\')) {
                if (!inString) {
                    inString = true;
                    stringChar = char;
                    if (current) parts.push({ type: 'code', value: current });
                    current = char;
                } else if (char === stringChar) {
                    inString = false;
                    current += char;
                    parts.push({ type: 'string', value: current });
                    current = '';
                } else {
                    current += char;
                }
            } else {
                current += char;
            }
        }
        if (current) parts.push({ type: inString ? 'string' : 'code', value: current });

        // Process only code parts
        expr = parts.map(part => {
            if (part.type === 'string') return part.value;

            return part.value.replace(/\b([a-zA-Z_]\w*)\b/g, (match, offset, string) => {
                // Don't translate keywords or built-in functions
                if (keywords.includes(match) || builtInFunctions.includes(match)) {
                    return match;
                }
                // Don't translate if it's already prefixed with 'this.'
                if (offset > 0 && string.substring(offset - 5, offset) === 'this.') {
                    return match;
                }
                return `this.context.${match}`;
            });
        }).join('');

        return expr;
    }

    // Handle inverse walrus operator
    handleInverseWalrus(varName, expr) {
        // Parse expression like "6y" -> value=6, compareVar=y
        const match = expr.match(/^(\d+(?:\.\d+)?)([a-zA-Z_]\w*)$/);

        if (match) {
            // Format: 6y (number followed by variable)
            const value = match[1];
            const compareVar = match[2];

            return `
                this.context.${varName} = ${value};
                if (this.context.${compareVar} !== undefined) {
                    if (this.context.${varName} > this.context.${compareVar}) {
                        this.addOutput("${varName}>${compareVar} " + this.context.${varName});
                    } else if (this.context.${varName} < this.context.${compareVar}) {
                        this.addOutput("${varName}<${compareVar} " + this.context.${varName});
                    } else {
                        this.addOutput("${varName}==${compareVar} " + this.context.${varName});
                    }
                }
            `;
        } else {
            // Regular expression (e.g., "2*y" or just "y")
            const varMatch = expr.match(/\b([a-zA-Z_]\w*)\b/);
            const compareVar = varMatch ? varMatch[1] : null;

            return `
                this.context.${varName} = ${this.translateExpression(expr)};
                if (this.context.${compareVar} !== undefined) {
                    if (this.context.${varName} > this.context.${compareVar}) {
                        this.addOutput("${varName}>${compareVar} " + this.context.${varName});
                    } else if (this.context.${varName} < this.context.${compareVar}) {
                        this.addOutput("${varName}<${compareVar} " + this.context.${varName});
                    } else {
                        this.addOutput("${varName}==${compareVar} " + this.context.${varName});
                    }
                }
            `;
        }
    }

    // Built-in functions
    // Math operations
    plus(a, b) { return a + b; }
    minus(a, b) { return a - b; }
    multi(a, b) { return a * b; }
    divid(a, b) { return a / b; }
    expon(a, b) { return Math.pow(a, b); }
    modul(a, b) { return a % b; }
    floor(x) { return Math.floor(x); }
    ceili(x) { return Math.ceil(x); }
    absof(x) { return Math.abs(x); }
    sumup(arr) { return arr.reduce((a, b) => a + b, 0); }
    avera(arr) { return this.sumup(arr) / arr.length; }

    // String operations
    strip(text) { return String(text).trim(); }
    lower(text) { return String(text).toLowerCase(); }
    upper(text) { return String(text).toUpperCase(); }
    lengt(text) { return text.length; }
    replc(text, a, b) { return String(text).replace(a, b); }
    findt(text, word) { return String(text).indexOf(word); }
    joinc(arr) { return arr.join(' '); }
    split(text, sep) { return String(text).split(sep); }
    includes(text, substr) { return String(text).includes(substr); }

    // Utility functions
    range(n) { return Array.from({ length: n }, (_, i) => i); }
    matches(text, pattern) {
        const regex = new RegExp(pattern);
        return regex.test(String(text));
    }
    ask(promptText) { return prompt(promptText); }
    print_page() { window.print(); }

    // Run AbuLang code
    run(code) {
        this.reset();

        try {
            const lines = code.split('\n');
            let jsCode = '';
            let indentLevel = 0;
            let maxIterations = 10000; // Safety limit
            let iterations = 0;

            for (let line of lines) {
                iterations++;
                if (iterations > maxIterations) {
                    throw new Error('Code execution timeout - possible infinite loop');
                }

                const translated = this.translateLine(line);

                if (translated === null) continue;

                // Handle closing braces
                if (line.trim() && !line.trim().startsWith('#')) {
                    const currentIndent = line.search(/\S/);
                    if (currentIndent === -1) continue; // Empty line

                    // Close blocks when dedenting
                    while (indentLevel > 0 && currentIndent < indentLevel) {
                        jsCode += '}\n';
                        indentLevel -= 4;
                    }

                    // Track indent for blocks (check if line opens a block)
                    if (translated.includes('{') && (translated.endsWith('{') || translated.includes('{\n'))) {
                        indentLevel = currentIndent + 4;
                    }
                }

                jsCode += translated + '\n';
            }

            // Close any remaining blocks
            while (indentLevel > 0) {
                jsCode += '}\n';
                indentLevel -= 4;
            }

            // Add safety wrapper for execution
            jsCode = `
                let __iterations = 0;
                const __maxIterations = 100000;
                const __originalLoop = this.context;
                ${jsCode}
            `;

            // Debug: log generated JavaScript
            console.log('Generated JavaScript:', jsCode);

            // Execute the JavaScript code
            const func = new Function(jsCode);
            func.call(this);

            return { success: true, output: this.output };

        } catch (error) {
            this.addOutput(`Error: ${error.message}`, 'error');
            return { success: false, output: this.output, error: error.message };
        }
    }
}

// Export for use in app.js
window.AbuLangInterpreter = AbuLangInterpreter;
