import * as vscode from 'vscode';
import { getCollectorScript } from './trae-script';
import { getCursorCollectorScript } from './cursor-script';

export function activate(context: vscode.ExtensionContext) {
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

function getScriptForCurrentApp(): string {
    const appName = vscode.env.appName;
    console.log(`Current App Name: ${appName}`);

    if (appName && appName.toLowerCase().includes('cursor')) {
        return getCursorCollectorScript();
    }
    return getCollectorScript();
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

        vscode.window.showInformationMessage(
            'Script copied to clipboard. DevTools opened. Paste (Ctrl+V) in Console and press Enter.',
            'OK'
        );
    } catch (error) {
        // Fallback
        await vscode.env.clipboard.writeText(fullScript);

        vscode.window.showInformationMessage(
            'Script copied to clipboard. Please open DevTools (F12) and paste in Console.',
            'OK'
        );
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

export function deactivate() { }
