"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCursorCollectorScript = getCursorCollectorScript;
function getCursorCollectorScript() {
    return `
// Cursor IDE Chat Exporter
class CursorChatExporter {
    constructor() {
        this.messages = [];
    }

    export() {
        console.log('Starting Cursor chat export...');
        this.collectAllMessages();

        if (this.messages.length === 0) {
            console.error('No messages found');
            return;
        }

        console.log(\`Found \${this.messages.length} messages\`);
        console.log('Generating HTML file...');
        this.generateHTML();
        console.log('Export completed!');
    }

    collectAllMessages() {
        const messageElements = document.querySelectorAll('[data-message-id]');
        console.log(\`Found \${messageElements.length} message elements\`);

        messageElements.forEach(el => {
            const messageId = el.getAttribute('data-message-id');
            const messageRole = el.getAttribute('data-message-role');
            const messageKind = el.getAttribute('data-message-kind');
            const messageIndex = el.getAttribute('data-message-index');

            // Extract code blocks first
            const codeBlocks = this.extractCodeBlocks(el);

            // Clone element
            const clonedEl = el.cloneNode(true);

            // Fix display and truncation issues
            this.fixDisplay(clonedEl);
            this.fixTruncation(clonedEl);
            this.fixToDoSummary(clonedEl);

            // Rebuild code blocks
            this.rebuildCodeBlocks(clonedEl, codeBlocks);

            this.messages.push({
                id: messageId,
                role: messageRole,
                kind: messageKind,
                index: parseInt(messageIndex || 0),
                element: clonedEl
            });
        });

        this.messages.sort((a, b) => a.index - b.index);
    }

    // Fix message content truncation
    fixTruncation(element) {
        // 1. Remove max-height limit
        element.querySelectorAll('[style*="max-height"]').forEach(el => {
            el.style.maxHeight = 'none';
        });

        // 2. Remove mask-image
        element.querySelectorAll('[style*="mask-image"]').forEach(el => {
            el.style.maskImage = 'none';
            el.style.webkitMaskImage = 'none';
        });

        // 3. Remove overflow: hidden
        element.querySelectorAll('[style*="overflow: hidden"]').forEach(el => {
            if (!el.classList.contains('composer-code-block-container')) {
                el.style.overflow = 'visible';
            }
        });

        // 4. Fix human message input box
        element.querySelectorAll('.aislash-editor-input-readonly').forEach(editor => {
            editor.style.overflow = 'visible';
            editor.style.maxHeight = 'none';

            // Remove parent limits
            let parent = editor.parentElement;
            while (parent && parent !== element) {
                if (parent.style.maxHeight) {
                    parent.style.maxHeight = 'none';
                }
                if (parent.style.overflow === 'hidden') {
                    parent.style.overflow = 'visible';
                }
                if (parent.style.maskImage && parent.style.maskImage !== 'none') {
                    parent.style.maskImage = 'none';
                    parent.style.webkitMaskImage = 'none';
                }
                parent = parent.parentElement;
            }
        });
    }

    // Fix To-Do summary display
    fixToDoSummary(element) {
        // Find to-do summary container
        const todoContainers = element.querySelectorAll('.todo-summary-sticky-container');
        todoContainers.forEach(container => {
            // Remove height and opacity limits
            container.style.height = 'auto';
            container.style.opacity = '1';
            container.style.overflow = 'visible';

            // Remove empty line placeholders
            const emptyLines = container.querySelectorAll('.todo-summary-empty-line');
            emptyLines.forEach(line => {
                line.style.display = 'none';
            });

            // Show content
            const todoContent = container.querySelector('.todo-summary-content');
            if (todoContent) {
                todoContent.style.height = 'auto';
                todoContent.style.maxHeight = 'none';
                todoContent.style.overflow = 'visible';
            }
        });

        // Remove bottom overlay
        const bottomMessages = element.querySelectorAll('.human-execution-message-bottom');
        bottomMessages.forEach(bottom => {
            bottom.style.marginTop = '0';

            const fadeOverlay = bottom.querySelector('.composer-fade-overlay');
            if (fadeOverlay) {
                fadeOverlay.style.display = 'none';
            }
        });
    }

    extractCodeBlocks(element) {
        const codeBlocks = [];
        const containers = element.querySelectorAll('.composer-code-block-container');

        containers.forEach((container, index) => {
            const block = {
                index: index,
                filename: '',
                isDiff: false,
                lines: []
            };

            const filenameEl = container.querySelector('.composer-code-block-filename');
            if (filenameEl) {
                block.filename = filenameEl.textContent.trim();
            }

            const diffEditor = container.querySelector('.monaco-diff-editor');
            block.isDiff = !!diffEditor;

            if (block.isDiff) {
                this.extractDiffLines(container, block);
            } else {
                this.extractNormalLines(container, block);
            }

            if (block.lines.length > 0) {
                codeBlocks.push(block);
                // console.log(\`Extracted code block #\${index}: \${block.filename} (\${block.lines.length} lines)\`);
            }
        });

        return codeBlocks;
    }

    extractDiffLines(container, block) {
        const modifiedEditor = container.querySelector('.editor.modified');
        if (modifiedEditor) {
            const viewLines = modifiedEditor.querySelectorAll('.view-line');
            viewLines.forEach(line => {
                const text = this.extractLineText(line);
                if (text !== null) {
                    const type = this.getLineType(line);
                    block.lines.push({ text: text, type: type });
                }
            });
        }

        if (block.lines.length === 0) {
            const originalEditor = container.querySelector('.editor.original');
            if (originalEditor) {
                const viewLines = originalEditor.querySelectorAll('.view-line');
                viewLines.forEach(line => {
                    const text = this.extractLineText(line);
                    if (text !== null) {
                        const type = this.getLineType(line);
                        block.lines.push({ text: text, type: type });
                    }
                });
            }
        }

        if (block.lines.length === 0) {
            const viewZones = container.querySelectorAll('.view-zones .view-line');
            viewZones.forEach(line => {
                const text = this.extractLineText(line);
                if (text !== null) {
                    block.lines.push({ text: text, type: 'delete' });
                }
            });
        }
    }

    extractNormalLines(container, block) {
        const viewLines = container.querySelectorAll('.view-line');
        viewLines.forEach(line => {
            const text = this.extractLineText(line);
            if (text !== null) {
                block.lines.push({ text: text, type: 'normal' });
            }
        });
    }

    extractLineText(lineElement) {
        const clone = lineElement.cloneNode(true);
        clone.querySelectorAll('.anysphere-icon-button, .codicon, button').forEach(el => el.remove());

        let text = clone.textContent || clone.innerText;
        text = text.replace(/\\u200B/g, '');
        text = text.trimEnd();

        return text;
    }

    getLineType(lineElement) {
        const classes = lineElement.className || '';
        const style = lineElement.getAttribute('style') || '';

        if (classes.includes('line-delete') || classes.includes('delete-line') ||
            lineElement.closest('.line-delete') || lineElement.closest('.delete-line')) {
            return 'delete';
        }

        if (classes.includes('line-insert') || classes.includes('insert-line') ||
            lineElement.closest('.line-insert') || lineElement.closest('.insert-line')) {
            return 'insert';
        }

        if (style.includes('rgba(245, 63, 63') || style.includes('rgb(245, 63, 63')) {
            return 'delete';
        }
        if (style.includes('rgba(0, 180, 42') || style.includes('rgb(0, 180, 42')) {
            return 'insert';
        }

        return 'normal';
    }

    fixDisplay(element) {
        element.classList.remove('hide-if-empty');
        element.style.display = '';
        element.style.opacity = '1';
        element.style.visibility = 'visible';

        element.querySelectorAll('.hide-if-empty').forEach(child => {
            child.classList.remove('hide-if-empty');
        });
    }

    rebuildCodeBlocks(element, codeBlocks) {
        const containers = element.querySelectorAll('.composer-code-block-container');

        containers.forEach((container, index) => {
            if (index >= codeBlocks.length) return;

            const block = codeBlocks[index];

            let contentContainer = container.querySelector('.composer-code-block-content');
            if (!contentContainer) {
                contentContainer = container.querySelector('.composer-diff-block');
            }

            if (contentContainer) {
                // Clear content safely
                while (contentContainer.firstChild) {
                    contentContainer.removeChild(contentContainer.firstChild);
                }

                // Create pre element
                const pre = document.createElement('pre');
                pre.style.cssText = \`
                    font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
                    font-size: 12px;
                    line-height: 18px;
                    margin: 0;
                    padding: 12px;
                    overflow-x: auto;
                    background: #ffffff;
                \`;

                // Add lines
                block.lines.forEach(line => {
                    const lineDiv = document.createElement('div');
                    lineDiv.style.cssText = \`
                        min-height: 18px;
                        padding: 0 4px;
                        \${line.type === 'insert' ? 'background: rgba(0, 180, 42, 0.12);' : ''}
                        \${line.type === 'delete' ? 'background: rgba(245, 63, 63, 0.12);' : ''}
                    \`;
                    lineDiv.textContent = line.text || ' ';
                    pre.appendChild(lineDiv);
                });

                contentContainer.appendChild(pre);
                contentContainer.style.display = 'block';
                contentContainer.style.height = 'auto';
            }
        });
    }

    generateHTML() {
        const styles = \`
<style>
    :root {
        --cursor-text-primary: #1f2329;
        --cursor-text-secondary: #646a73;
        --cursor-text-tertiary: #8f959e;
        --cursor-bg-primary: #ffffff;
        --cursor-bg-secondary: #f8f8f8;
        --cursor-bg-tertiary: #f7f8fa;
        --cursor-stroke-primary: #e5e6eb;
        --cursor-stroke-secondary: #3c3c3c;
        --cursor-green: #00b42a;
        --cursor-red: #f53f3f;
        --cursor-blue: #0066cc;
        --cursor-terminal-bg: #1e1e1e;
        --cursor-terminal-text: #cccccc;
        --cursor-terminal-command: #4ec9b0;
    }
    
    * { margin: 0; padding: 0; box-sizing: border-box; }
    
    body { 
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
        background: var(--cursor-bg-secondary);
        color: var(--cursor-text-primary);
        line-height: 1.6;
        padding: 20px;
    }
    
    .chat-container { 
        max-width: 840px;
        margin: 0 auto;
        background: var(--cursor-bg-primary);
        border-radius: 8px;
        padding: 24px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    
    /* Message base style */
    [data-message-id] {
        margin-bottom: 16px;
        padding: 0 18px;
    }
    
    /* Human message */
    .composer-human-message-container {
        background: color-mix(in srgb, var(--cursor-bg-tertiary) 60%, transparent);
        border-radius: 6px;
        padding: 12px;
    }
    
    /* Fix input truncation */
    .aislash-editor-input-readonly {
        font-size: 13px;
        line-height: 1.5;
        white-space: pre-wrap;
        word-break: break-word;
        overflow: visible !important;
        max-height: none !important;
        mask-image: none !important;
        -webkit-mask-image: none !important;
    }
    
    .aislash-editor-input-readonly p {
        margin: 4px 0;
    }
    
    /* Remove all truncation limits */
    [style*="max-height: 72px"],
    [style*="mask-image: linear-gradient"] {
        max-height: none !important;
        mask-image: none !important;
        -webkit-mask-image: none !important;
        overflow: visible !important;
    }
    
    /* To-Do Summary */
    .todo-summary-sticky-container {
        height: auto !important;
        opacity: 1 !important;
        overflow: visible !important;
    }
    
    .todo-summary-content {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
        padding: 8px;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .todo-summary-empty-line {
        display: none !important;
    }
    
    .human-execution-message-bottom {
        margin-top: 8px !important;
    }
    
    /* Message Group */
    .composer-message-group {
        margin: 4px 0;
    }
    
    .composer-summary-title,
    .collapsible-header-text {
        font-size: 12px;
        color: var(--cursor-text-secondary);
    }
    
    /* Terminal Command */
    .composer-tool-call-container {
        background: var(--cursor-terminal-bg);
        border-radius: 8px;
        border: 1px solid var(--cursor-stroke-secondary);
        padding: 6px 8px;
        margin: 6px 0;
        font-size: 12px;
        color: var(--cursor-terminal-text);
    }
    
    .composer-tool-call-top-header {
        color: var(--cursor-text-secondary);
        margin-bottom: 4px;
        display: flex;
        justify-content: space-between;
        font-size: 12px;
    }
    
    .composer-terminal-command-wrapper {
        display: flex;
        align-items: flex-start;
        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
        padding: 4px 0;
    }
    
    .terminal-command-prefix {
        color: #858585;
        margin-right: 8px;
    }
    
    .shell-command-highlight,
    .monaco-tokenized-source {
        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
        color: var(--cursor-terminal-command);
    }
    
    .composer-terminal-output {
        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
        font-size: 12px;
        line-height: 18px;
        background: var(--cursor-terminal-bg);
        color: var(--cursor-terminal-text);
        white-space: pre-wrap;
        word-break: break-all;
        max-height: 600px;
        overflow-y: auto;
        padding: 8px 0;
        border-top: 1px solid var(--cursor-stroke-secondary);
        margin-top: 4px;
    }
    
    .composer-terminal-output pre {
        margin: 0;
        padding: 0;
    }
    
    /* Code Blocks */
    .composer-code-block-container {
        margin: 8px 0;
        border-radius: 8px;
        border: 1px solid var(--cursor-stroke-primary);
        overflow: hidden;
        background: var(--cursor-bg-primary);
    }
    
    .composer-code-block-header {
        background: var(--cursor-bg-tertiary);
        padding: 6px 12px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid var(--cursor-stroke-primary);
        font-size: 12px;
        min-height: 32px;
    }
    
    .composer-code-block-file-info {
        display: flex;
        align-items: center;
        gap: 6px;
    }
    
    .composer-code-block-filename {
        font-weight: 500;
        color: var(--cursor-text-primary);
    }
    
    .composer-code-block-status {
        margin-left: 8px;
        font-size: 12px;
    }
    
    .composer-code-block-content,
    .composer-diff-block {
        display: block !important;
        background: var(--cursor-bg-primary);
    }
    
    /* Markdown */
    .anysphere-markdown-container-root {
        font-size: 14px;
        line-height: 1.7;
        color: var(--cursor-text-primary);
    }
    
    .markdown-section {
        margin: 8px 0;
    }
    
    .markdown-section p {
        margin: 8px 0;
    }
    
    .markdown-inline-code {
        background: var(--cursor-bg-tertiary);
        padding: 2px 6px;
        border-radius: 4px;
        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
        font-size: 13px;
        color: #e83e8c;
    }
    
    .markdown-section ul,
    .markdown-section ol {
        margin: 8px 0;
        padding-left: 24px;
    }
    
    .markdown-section li {
        margin: 4px 0;
    }
    
    .markdown-think,
    .collapsible-thought {
        font-size: 12px;
        color: var(--cursor-text-secondary);
    }
    
    .mention {
        background: rgba(0, 102, 204, 0.15);
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 13px;
        color: var(--cursor-blue);
    }
    
    /* Hide unwanted elements */
    .restore-button,
    .anysphere-icon-button,
    .composer-pane-controls-feedback,
    .composer-fade-overlay,
    .codicon-copy-two,
    .codicon-expander,
    .codicon-restore,
    .codicon-close,
    .scrollbar,
    .shadow,
    .slider,
    .monaco-sash,
    [aria-hidden="true"].scrollbar,
    .composer-terminal-icon-button,
    .composer-terminal-button,
    .actions,
    .monaco-action-bar,
    .monaco-toolbar,
    .dropdown-label,
    .badge,
    .monaco-editor,
    .monaco-diff-editor,
    .decorationsOverviewRuler,
    .minimap,
    .overflow-guard,
    .inputarea,
    .cursors-layer,
    .contentWidgets,
    .overlayWidgets,
    .overflowingContentWidgets,
    .overflowingOverlayWidgets,
    .blockDecorations-container,
    .view-overlays,
    .view-rulers,
    .glyph-margin,
    .margin-view-zones,
    .margin-view-overlays,
    .glyph-margin-widgets,
    .composer-message-codeblock-expand,
    .lines-content,
    .view-lines,
    .view-line,
    .margin,
    .monaco-scrollable-element {
        display: none !important;
    }
    
    /* Ensure content is visible */
    [data-message-id],
    .composer-rendered-message,
    .composer-tool-former-message,
    .composer-human-message,
    .anysphere-markdown-container-root,
    .composer-code-block-container,
    .composer-code-block-header,
    .composer-code-block-content,
    .composer-diff-block,
    .composer-code-block-content pre,
    .composer-diff-block pre,
    .todo-summary-sticky-container,
    .todo-summary-content {
        display: block !important;
        visibility: visible !important;
        opacity: 1 !important;
    }
    
    hr {
        border: none;
        border-top: 1px solid var(--cursor-stroke-primary);
        margin: 24px 0;
    }
</style>
\`;

        const header = \`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cursor Chat Export - \${new Date().toLocaleString()}</title>
    \${styles}
</head>
<body>
    <div class="chat-container">
        <h1 style="margin-bottom: 24px; color: #1f2329;">Cursor Chat History</h1>
        <div style="background: #f0f9ff; padding: 12px; border-radius: 6px; margin-bottom: 24px; font-size: 13px; color: #646a73;">
            Export Time: \${new Date().toLocaleString()} | Total Messages: \${this.messages.length}
        </div>
\`;

        const footer = \`
    </div>
</body>
</html>\`;

        let messagesHTML = '';
        this.messages.forEach((msg, index) => {
            messagesHTML += msg.element.outerHTML;
            if (index < this.messages.length - 1) {
                messagesHTML += '<hr>';
            }
        });

        const fullHTML = header + messagesHTML + footer;
        this.downloadHTML(fullHTML);
    }

    downloadHTML(content) {
        const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = \`cursor-chat-\${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.html\`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log('HTML file downloaded!');
    }
}

// === Auto Execute ===
const exporter = new CursorChatExporter();
exporter.export();
    `;
}
//# sourceMappingURL=cursor-script.js.map