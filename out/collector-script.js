"use strict";
// 这个文件由 generate-collector-script.js 自动生成
// 请勿手动编辑，如需修改请编辑 parser.js 然后重新运行生成脚本
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCollectorScript = getCollectorScript;
function getCollectorScript() {
    return `// 持续监听并累积保存对话数据
class ChatCollector {
    constructor() {
        this.collectedTurns = new Map();
        this.observer = null;
        this.isRunning = false;
        this.saveInterval = null;
    }

    start(duration = 60000, autoScroll = true) {
        if (this.isRunning) {
            console.warn('⚠️ 收集器已在运行中');
            return;
        }

        this.isRunning = true;
        console.log(\`🚀 开始收集对话数据，将持续 \${duration / 1000} 秒...\`);

        const container = document.querySelector('#mc-agent-content-container');
        if (!container) {
            console.error('❌ 未找到对话容器');
            return;
        }

        // 找到滚动容器
        this.scrollContainer = container.closest('.scrollable') || container.parentElement;

        if (autoScroll) {
            console.log('🔄 启用自动滚动模式...');
            this.autoScrollAndCollect();
        } else {
            console.log('📜 手动模式：请滚动页面，我会自动保存所有出现的内容');
            this.collectVisibleTurns();
        }

        this.observer = new MutationObserver(() => {
            this.collectVisibleTurns();
        });

        this.observer.observe(container, {
            childList: true,
            subtree: true,
            attributes: false
        });

        this.saveInterval = setInterval(() => {
            console.log(\`💾 已收集 \${this.collectedTurns.size} 条对话\`);
        }, 5000);

        setTimeout(() => {
            this.stop();
        }, duration);
    }

    // 自动滚动并收集数据
    async autoScrollAndCollect() {
        // 尝试多个可能的滚动容器
        const possibleContainers = [
            document.querySelector('#mc-agent-content-container'),
            document.querySelector('.chat-panel-content'),
            document.querySelector('.scrollable'),
            document.querySelector('[class*="scroll"]'),
            document.querySelector('.monaco-scrollable-element'),
            document.querySelector('#mc-agent-content-container')?.parentElement,
        ].filter(Boolean);

        console.log('🔍 找到的可能滚动容器:', possibleContainers.length);

        // 找到真正可滚动的容器
        let container = null;
        for (const el of possibleContainers) {
            if (el.scrollHeight > el.clientHeight) {
                container = el;
                console.log('✅ 使用滚动容器:', el.className || el.id || el.tagName);
                break;
            }
        }

        if (!container) {
            // 如果找不到，尝试向上查找
            const content = document.querySelector('#mc-agent-content-container');
            let parent = content?.parentElement;
            while (parent && parent !== document.body) {
                if (parent.scrollHeight > parent.clientHeight) {
                    container = parent;
                    console.log('✅ 向上查找到滚动容器:', parent.className || parent.id);
                    break;
                }
                parent = parent.parentElement;
            }
        }

        if (!container) {
            console.error('❌ 未找到可滚动容器，请使用手动模式: collector.start(60000, false)');
            console.log('💡 提示: 可以手动指定容器: collector.scrollContainer = document.querySelector("你的选择器")');
            return;
        }

        this.scrollContainer = container;

        // 先滚动到顶部
        console.log('⬆️ 滚动到顶部...');
        container.scrollTop = 0;
        await this.sleep(800);
        this.collectVisibleTurns();

        // 逐步向下滚动
        const scrollStep = Math.max(container.clientHeight * 0.7, 300);
        let lastScrollTop = -1;
        let samePositionCount = 0;
        let scrollCount = 0;

        console.log(\`📏 容器高度: \${container.clientHeight}px, 内容高度: \${container.scrollHeight}px\`);

        while (this.isRunning && samePositionCount < 3 && scrollCount < 200) {
            container.scrollTop += scrollStep;
            await this.sleep(400); // 等待内容加载
            this.collectVisibleTurns();
            scrollCount++;

            // 检查是否到底
            if (Math.abs(container.scrollTop - lastScrollTop) < 10) {
                samePositionCount++;
            } else {
                samePositionCount = 0;
            }
            lastScrollTop = container.scrollTop;

            if (scrollCount % 5 === 0) {
                console.log(\`📍 进度: \${Math.round(container.scrollTop + container.clientHeight)}/\${container.scrollHeight} (\${Math.round((container.scrollTop + container.clientHeight) / container.scrollHeight * 100)}%)\`);
            }
        }

        console.log(\`✅ 自动滚动完成! 已收集 \${this.collectedTurns.size} 条对话\`);

        // 滚动完成后停止并导出
        if (this.isRunning) {
            this.stop();
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    collectVisibleTurns() {
        const turns = document.querySelectorAll('section.chat-turn');
        let newCount = 0;

        turns.forEach(turn => {
            const messageId = turn.getAttribute('data-message-id');
            if (!messageId) return;

            if (this.collectedTurns.has(messageId)) return;

            const clonedTurn = turn.cloneNode(true);

            // 标记所有动态元素为已处理，避免重复处理
            clonedTurn.querySelectorAll('[data-processed]').forEach(el => {
                el.removeAttribute('data-processed');
            });

            this.collectedTurns.set(messageId, {
                id: messageId,
                role: turn.getAttribute('data-role'),
                index: parseInt(turn.getAttribute('data-turn-index') || 0),
                element: clonedTurn,
                timestamp: new Date().toISOString()
            });

            newCount++;
        });

        if (newCount > 0) {
            console.log(\`✅ 新收集 \${newCount} 条对话，总计 \${this.collectedTurns.size} 条\`);
        }
    }

    stop() {
        if (!this.isRunning) return;

        this.isRunning = false;

        if (this.observer) {
            this.observer.disconnect();
        }

        if (this.saveInterval) {
            clearInterval(this.saveInterval);
        }

        console.log(\`🎉 收集完成！共收集 \${this.collectedTurns.size} 条对话\`);
        console.log('📥 正在生成HTML文件...');

        this.exportToHTML();
    }

    exportToHTML() {
        const sorted = Array.from(this.collectedTurns.values())
            .sort((a, b) => a.index - b.index);

        const styles = \`
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background: #f7f8fa;
            color: #1f2329;
            line-height: 1.6;
            padding: 20px;
        }
        .chat-container { 
            max-width: 1200px;
            margin: 0 auto;
            background: #fff;
            border-radius: 8px;
            padding: 24px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }
        
        /* 对话轮次 */
        .chat-turn { 
            margin-bottom: 32px; 
        }
        
        /* 头部 */
        .chat-turn-heading {
            display: flex;
            align-items: center;
            margin-bottom: 16px;
            gap: 12px;
        }
        .icd-avatar {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .icd-avatar-img {
            width: 28px;
            height: 28px;
            border-radius: 6px;
            overflow: hidden;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #f0f0f0;
        }
        .icd-avatar-img img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
        .icd-avatar-img svg,
        .agent-avatar-container {
            width: 20px;
            height: 20px;
        }
        .icd-avatar-name {
            font-weight: 600;
            font-size: 14px;
            color: #1f2329;
        }
        .user-chat-timestamp { 
            color: #8f959e; 
            font-size: 12px; 
            margin-left: auto; 
        }
        
        /* 用户消息 */
        .user-chat-bubble {
            background: #f7f8fa;
            padding: 16px;
            border-radius: 8px;
            margin-left: 40px;
        }
        .user-chat-line {
            font-size: 14px;
            line-height: 1.6;
            white-space: pre-wrap;
            word-break: break-word;
        }
        
        /* AI回复区域 */
        .assistant-chat-turn-content { 
            margin-left: 40px;
        }
        
        /* 上下文引用 */
        .icube-references-container {
            background: #f7f8fa;
            padding: 12px 16px;
            border-radius: 6px;
            margin-bottom: 16px;
        }
        .ai-deep-thinking-state-bar {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 13px;
            color: #646a73;
        }
        .ai-deep-thinking-state-bar svg,
        .codicon {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }
        
        /* 技能启动和思考过程标题 */
        .icb-plan-reasoning-content__title {
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 8px 10px;
            background: #fff;
            border: 1px solid #e5e6eb;
            border-radius: 6px;
            font-size: 13px;
        }
        .icb-plan-reasoning-content__title_icon svg {
            width: 13px;
            height: 13px;
            flex-shrink: 0;
        }
        .icb-plan-reasoning-content__title_text {
            font-weight: 500;
            color: #1f2329;
        }
        
        /* 思考过程 - 默认展开，可折叠 */
        .icb-plan-reasoning-content {
            margin-bottom: 8px;
        }
        .icb-plan-reasoning-content__content {
            margin-top: 4px;
            padding: 8px 10px 8px 28px;
            background: #fff;
            border: 1px solid #e5e6eb;
            border-radius: 6px;
            color: #646a73;
            font-size: 13px;
            line-height: 1.5;
        }
        .icb-plan-reasoning-content.collapsed .icb-plan-reasoning-content__content {
            display: none;
        }
        .thinking-stream-content-md p {
            margin: 4px 0;
        }
        .thinking-stream-content-md strong {
            font-weight: 600;
            color: #1f2329;
        }
        /* 隐藏空元素 */
        .icb-plan-reasoning-content__content-line:empty,
        .thinking-scroll-shadow {
            display: none;
        }
        
        /* 任务列表 */
        .icd-tasks-list-card-container {
            border: 1px solid #e5e6eb;
            border-radius: 8px;
            margin-bottom: 16px;
            overflow: visible;
            background: #fff;
        }
        .icd-tasks-list-card-header {
            background: #f7f8fa;
            padding: 10px 16px;
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 13px;
            font-weight: 500;
            color: #1f2329;
        }
        .icd-tasks-list-card-header svg {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }
        .icd-tasks-list-card-content {
            padding: 8px 16px;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
        }
        .icd-tasks-list-item-container {
            display: flex;
            align-items: flex-start;
            gap: 8px;
            padding: 6px 0;
            font-size: 13px;
            line-height: 1.5;
        }
        .icd-tasks-list-item-icon svg {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
            margin-top: 2px;
        }
        .icd-tasks-list-item-content.completed {
            color: #8f959e;
        }
        .icd-tasks-list-item-content.in_progress {
            color: #1f2329;
        }
        .icd-tasks-list-item-content.pending {
            color: #8f959e;
        }
        
        /* 搜索/文件操作 */
        .icd-search-workspace-card,
        .icd-file-view {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 10px 12px;
            background: #fff;
            border: 1px solid #e5e6eb;
            border-radius: 6px;
            margin-bottom: 12px;
            font-size: 13px;
            color: #646a73;
        }
        .icd-search-workspace-card svg,
        .icd-file-view-icon svg {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }
        
        /* 文件卡片 */
        .icd-file-card {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 10px 12px;
            background: #fff;
            border: 1px solid #e5e6eb;
            border-radius: 6px;
            margin-bottom: 12px;
            font-size: 13px;
        }
        .icd-file-card__status-icon svg {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }
        .icd-file-card__left-area {
            flex: 1;
            min-width: 0;
        }
        .icd-file-card__file-name {
            font-weight: 500;
            color: #1f2329;
        }
        .icd-file-card__left-area-title {
            color: #8f959e;
            font-size: 12px;
            display: block;
            margin-top: 4px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .icd-file-card__diff {
            margin-left: auto;
            font-size: 12px;
            display: flex;
            gap: 8px;
        }
        .icd-file-card__diff_add { 
            color: #00b42a; 
            font-weight: 500; 
        }
        .icd-file-card__diff_remove { 
            color: #f53f3f; 
            font-weight: 500; 
        }
        
        /* 命令执行 */
        .icd-run-command-card-v2 {
            border: 1px solid #e5e6eb;
            border-radius: 8px;
            margin-bottom: 16px;
            overflow: hidden;
            background: #1e1e1e;
        }
        .icd-run-command-card-v2-cwd {
            background: #2d2d2d;
            color: #cccccc;
            padding: 8px 16px;
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 12px;
        }
        .icd-run-command-card-v2-dir svg,
        .codicon-icube-Terminal {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }
        .icd-run-command-card-v2-command-text {
            background: #1e1e1e;
            color: #4ec9b0;
            padding: 12px 16px;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            font-size: 13px;
            overflow-x: auto;
            line-height: 1.5;
        }
        .terminal-command-prefix {
            color: #858585;
            margin-right: 8px;
        }
        .icd-run-command-card-v2-command-output {
            background: #1e1e1e;
            color: #cccccc;
            padding: 12px 16px;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            font-size: 12px;
            max-height: 300px;
            overflow-y: auto;
            white-space: pre-wrap;
            word-break: break-all;
            line-height: 1.5;
            border-top: 1px solid #3c3c3c;
        }
        
        /* Markdown内容 */
        .chat-markdown {
            padding: 16px;
            background: #fff;
            border-radius: 8px;
            line-height: 1.8;
            font-size: 14px;
        }
        .chat-markdown-p {
            margin: 12px 0;
        }
        .chat-markdown-ul,
        .chat-markdown-ol {
            margin: 12px 0;
            padding-left: 24px;
        }
        .chat-markdown-li {
            margin: 6px 0;
            line-height: 1.6;
        }
        .chat-markdown-code-inline {
            background: #f7f8fa;
            padding: 2px 6px;
            border-radius: 3px;
            font-family: 'Consolas', 'Monaco', monospace;
            font-size: 13px;
            color: #e83e8c;
        }
        .chat-markdown strong { 
            font-weight: 600; 
            color: #1f2329;
        }
        .chat-markdown em { 
            font-style: italic; 
        }
        
        /* 状态栏 - Completed区域紧凑布局 */
        .latest-assistant-bar {
            display: flex;
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            gap: 8px 16px;
            padding: 10px 12px;
            background: #f0f9ff;
            border-radius: 6px;
            margin-top: 16px;
            font-size: 13px;
        }
        .latest-assistant-bar-left-part,
        .latest-assistant-bar-right-part {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 8px;
        }
        .latest-assistant-bar .status {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 6px;
        }
        .latest-assistant-bar > * {
            display: inline-flex;
            align-items: center;
            gap: 4px;
        }
        .latest-assistant-bar svg {
            width: 16px;
            height: 16px;
            flex-shrink: 0;
        }
        .status-text {
            font-weight: 500;
            color: #1f2329;
        }
        /* 确保状态栏子元素在一行 */
        .latest-assistant-bar-item,
        .latest-assistant-bar > span,
        .latest-assistant-bar > div {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            white-space: nowrap;
        }
        
        /* 分隔线 */
        hr {
            border: none;
            border-top: 1px solid #e5e6eb;
            margin: 32px 0;
        }
        
        /* 隐藏不需要的元素 */
        .actions-group,
        .icd-file-card__review-area,
        .assistant-action-bar,
        .icd-run-command-card-v2-copy-btn,
        .icd-run-command-card-v2-command-expand-btn,
        .ai-runCommandCard-historyRunMode,
        .icd-tasks-list-icon-collapse {
            display: none !important;
        }
    </style>
    \`;

        const scripts = \`
    <script>
        document.addEventListener('DOMContentLoaded', function() {
            // 思考过程展开/折叠 - 查找 .icb-plan-reasoning-content 内的 __content
            document.querySelectorAll('.icb-plan-reasoning-content').forEach(container => {
                const title = container.querySelector('.icb-plan-reasoning-content__title');
                const content = container.querySelector('.icb-plan-reasoning-content__content');
                if (title && content) {
                    // 有内容，可以点击切换
                    title.style.cursor = 'pointer';
                    title.setAttribute('title', '点击折叠/展开');
                    title.addEventListener('click', function() {
                        container.classList.toggle('collapsed');
                    });
                }
            });
            
            // 移除任务列表内联高度限制
            document.querySelectorAll('.icd-tasks-list-card-content').forEach(el => {
                el.style.height = 'auto';
                el.style.maxHeight = 'none';
                el.style.overflow = 'visible';
            });
        });
    </script>
    \`;

        let html = \`
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>对话记录 - \${new Date().toLocaleString()}</title>
    \${styles}
</head>
<body>
    <div class="chat-container">
        <h1 style="margin-bottom: 24px;">对话记录</h1>
        <div style="background: #f0f9ff; padding: 12px; border-radius: 6px; margin-bottom: 24px; font-size: 13px; color: #646a73;">
            收集时间: \${new Date().toLocaleString()} | 总计: \${sorted.length} 条对话
        </div>
\`;

        sorted.forEach((turn, index) => {
            html += turn.element.outerHTML;
            if (index < sorted.length - 1) {
                html += '<hr>';
            }
        });

        html += \`
    </div>
    \${scripts}
</body>
</html>
\`;

        this.downloadHTML(html);
    }

    downloadHTML(content) {
        const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = \`chat-\${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.html\`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log('✅ HTML 文件已下载');
    }

    manualStop() {
        console.log('🛑 手动停止收集');
        this.stop();
    }

    status() {
        console.log(\`状态: \${this.isRunning ? '运行中' : '已停止'}\`);
        console.log(\`已收集: \${this.collectedTurns.size} 条对话\`);
        console.log('收集的消息ID:', Array.from(this.collectedTurns.keys()));
    }

    // 自动滚动模式
    async autoScroll(duration = 60000) {
        console.log('🤖 启动自动滚动模式');
        this.start(duration);

        const container = document.querySelector('#mc-agent-content-container');
        if (!container) return;

        const startTime = Date.now();

        container.scrollTop = 0;
        await this.sleep(1000);

        while (Date.now() - startTime < duration) {
            container.scrollTop += 300;
            await this.sleep(500);

            if (container.scrollTop >= container.scrollHeight - container.clientHeight) {
                console.log('📍 到达底部，返回顶部继续...');
                container.scrollTop = 0;
                await this.sleep(1000);
            }
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}`;
}
//# sourceMappingURL=collector-script.js.map