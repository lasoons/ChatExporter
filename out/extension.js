"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const trae_script_1 = require("./trae-script");
const cursor_script_1 = require("./cursor-script");
function activate(context) {
    console.log('Trae Chat Exporter is now active!');
    // Register export command
    const exportCommand = vscode.commands.registerCommand('trae-chat-exporter.exportChat', async () => {
        await exportChat();
    });
    // Register copy script command
    const copyScriptCommand = vscode.commands.registerCommand('trae-chat-exporter.copyScript', async () => {
        await copyScriptToClipboard();
    });
    context.subscriptions.push(exportCommand, copyScriptCommand);
    // Create status bar item
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'trae-chat-exporter.exportChat';
    statusBarItem.text = '$(export) Export Chat';
    statusBarItem.tooltip = 'Export chat history to HTML';
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);
}
function getScriptForCurrentApp() {
    const appName = vscode.env.appName;
    console.log(`Current App Name: ${appName}`);
    if (appName && appName.toLowerCase().includes('cursor')) {
        return (0, cursor_script_1.getCursorCollectorScript)();
    }
    return (0, trae_script_1.getCollectorScript)();
}
async function exportChat() {
    const script = getScriptForCurrentApp();
    const isCursor = vscode.env.appName.toLowerCase().includes('cursor');
    const autoExecSuffix = isCursor
        ? '' // Cursor script already has auto-execute at the bottom
        : '\n\n// Auto start\nconst collector = new ChatCollector(); collector.start();';
    const fullScript = script + autoExecSuffix;
    try {
        // Copy script to clipboard
        await vscode.env.clipboard.writeText(fullScript);
        // Try to open dev tools
        await vscode.commands.executeCommand('workbench.action.toggleDevTools');
        vscode.window.showInformationMessage('Script copied to clipboard. DevTools opened. Paste (Ctrl+V) in Console and press Enter.', 'OK');
    }
    catch (error) {
        // Fallback
        await vscode.env.clipboard.writeText(fullScript);
        vscode.window.showInformationMessage('Script copied to clipboard. Please open DevTools (F12) and paste in Console.', 'OK');
    }
}
async function copyScriptToClipboard() {
    const script = getScriptForCurrentApp();
    const isCursor = vscode.env.appName.toLowerCase().includes('cursor');
    let fullScript = script;
    if (!isCursor) {
        fullScript += '\n\n// Usage:\n// const collector = new ChatCollector();\n// collector.start();  // Auto scroll\n// collector.start(60000, false);  // Manual scroll';
    }
    await vscode.env.clipboard.writeText(fullScript);
    vscode.window.showInformationMessage('Export script copied to clipboard.');
}
function deactivate() { }
//# sourceMappingURL=extension.js.map