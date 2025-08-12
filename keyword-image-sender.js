/**
 * SillyTavern 关键词触发图片发送插件
 * 功能：检测聊天中的关键词并自动发送关联的本地图片
 */
class KeywordImageSender {
    // 插件元数据
    static pluginName = "KeywordImageSender";
    static pluginAuthor = "AI Assistant";
    static pluginVersion = "1.0.0";
    static pluginDescription = "当检测到预设关键词时，自动发送对应的本地图片";

    constructor() {
        // 关键词与图片的映射关系
        this.keywordMappings = [];
        
        // 插件设置
        this.settings = {
            enabled: true,
            watchUserMessages: true,    // 是否监听用户消息
            watchAiMessages: false,     // 是否监听AI消息
            sendAutomatically: false,   // 是否自动发送，还是提示确认
            caseSensitive: false        // 关键词匹配是否区分大小写
        };
        
        // 缓存图片数据URL
        this.imageCache = new Map();
        
        // 事件监听器引用
        this.messageListener = null;
    }

    // 插件加载时调用
    async onLoad() {
        console.log(`[${KeywordImageSender.pluginName}] 插件已加载`);
        
        // 加载保存的设置和关键词映射
        await this.loadSettings();
        await this.loadKeywordMappings();
        
        // 注册消息监听器
        this.setupMessageListener();
        
        // 创建设置面板
        this.createSettingsPanel();
    }

    // 插件卸载时调用
    onUnload() {
        console.log(`[${KeywordImageSender.pluginName}] 插件已卸载`);
        
        // 移除事件监听器
        this.removeMessageListener();
        
        // 清理DOM元素
        const settingsPanel = document.getElementById("keyword-image-settings");
        if (settingsPanel) settingsPanel.remove();
    }

    // 设置消息监听器
    setupMessageListener() {
        // 移除现有监听器（如果存在）
        this.removeMessageListener();
        
        if (!this.settings.enabled) return;
        
        // 创建消息监听器
        this.messageListener = (event) => {
            const message = event.detail?.text || event.detail?.message;
            if (!message) return;
            
            // 检查消息来源是否符合设置
            const isUserMessage = event.type === "userMessage";
            const isAiMessage = event.type === "aiMessage";
            
            if ((isUserMessage && !this.settings.watchUserMessages) || 
                (isAiMessage && !this.settings.watchAiMessages)) {
                return;
            }
            
            this.checkForKeywords(message);
        };
        
        // 添加事件监听器
        window.addEventListener("userMessage", this.messageListener);
        window.addEventListener("aiMessage", this.messageListener);
    }

    // 移除消息监听器
    removeMessageListener() {
        if (this.messageListener) {
            window.removeEventListener("userMessage", this.messageListener);
            window.removeEventListener("aiMessage", this.messageListener);
            this.messageListener = null;
        }
    }

    // 检查消息中是否有关键词
    checkForKeywords(message) {
        const processedMessage = this.settings.caseSensitive 
            ? message 
            : message.toLowerCase();
        
        // 检查每个关键词
        for (const mapping of this.keywordMappings) {
            const keyword = this.settings.caseSensitive 
                ? mapping.keyword 
                : mapping.keyword.toLowerCase();
            
            if (processedMessage.includes(keyword)) {
                console.log(`[${KeywordImageSender.pluginName}] 检测到关键词: ${mapping.keyword}`);
                this.handleKeywordMatch(mapping);
                break; // 只处理第一个匹配的关键词
            }
        }
    }

    // 处理关键词匹配
    handleKeywordMatch(mapping) {
        const imageData = this.imageCache.get(mapping.id);
        if (!imageData) {
            console.warn(`[${KeywordImageSender.pluginName}] 未找到图片数据: ${mapping.id}`);
            return;
        }
        
        // 根据设置自动发送或显示确认
        if (this.settings.sendAutomatically) {
            this.sendImage(imageData, mapping.caption || `触发关键词: ${mapping.keyword}`);
        } else {
            this.showConfirmationDialog(imageData, mapping);
        }
    }

    // 发送图片
    sendImage(imageData, caption) {
        // 尝试使用SillyTavern的消息发送API
        if (window.sendMessage) {
            // 有些版本支持直接发送带附件的消息
            if (window.sendMessageWithAttachment) {
                window.sendMessageWithAttachment(caption, imageData);
            } else {
                // 否则使用图片链接的方式
                window.sendMessage(`${caption}\n${imageData}`);
            }
        } else {
            // 兼容处理：模拟输入并发送
            const textarea = document.getElementById("text-input");
            if (textarea) {
                textarea.value = `${caption}\n${imageData}`;
                textarea.dispatchEvent(new Event("input"));
                
                // 触发发送按钮点击
                const sendButton = document.querySelector("#send-button, .send-btn, button[type='submit']");
                if (sendButton) {
                    sendButton.click();
                }
            }
        }
    }

    // 显示发送确认对话框
    showConfirmationDialog(imageData, mapping) {
        // 检查对话框是否已存在
        let dialog = document.getElementById("keyword-image-dialog");
        if (dialog) dialog.remove();
        
        // 创建新对话框
        dialog = document.createElement("div");
        dialog.id = "keyword-image-dialog";
        dialog.className = "fixed bottom-6 right-6 bg-gray-800 border border-gray-700 rounded-lg shadow-xl p-4 z-50 max-w-sm";
        dialog.innerHTML = `
            <div class="flex flex-col gap-3">
                <h3 class="font-semibold text-white text-lg">检测到关键词</h3>
                <p class="text-gray-300 text-sm">是否发送与"${mapping.keyword}"相关的图片？</p>
                <img src="${imageData}" alt="预览图" class="w-full h-48 object-contain rounded-md border border-gray-700">
                <div class="flex gap-2 mt-2">
                    <button class="confirm-send flex-1 bg-green-600 hover:bg-green-500 text-white py-2 px-4 rounded transition-colors">
                        发送图片
                    </button>
                    <button class="cancel-send flex-1 bg-gray-600 hover:bg-gray-500 text-white py-2 px-4 rounded transition-colors">
                        取消
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(dialog);
        
        // 确认发送
        dialog.querySelector(".confirm-send").addEventListener("click", () => {
            this.sendImage(imageData, mapping.caption || `触发关键词: ${mapping.keyword}`);
            dialog.remove();
        });
        
        // 取消发送
        dialog.querySelector(".cancel-send").addEventListener("click", () => {
            dialog.remove();
        });
        
        // 15秒后自动关闭
        setTimeout(() => {
            if (document.body.contains(dialog)) {
                dialog.remove();
            }
        }, 15000);
    }

    // 添加新的关键词映射
    addKeywordMapping(keyword, imageFile, caption = "") {
        const id = Date.now().toString();
        
        // 读取图片文件并缓存
        const reader = new FileReader();
        reader.onload = (e) => {
            this.imageCache.set(id, e.target.result);
            
            // 添加到映射列表
            const newMapping = { id, keyword, caption };
            this.keywordMappings.push(newMapping);
            
            // 保存并更新UI
            this.saveKeywordMappings();
            this.updateMappingsList();
        };
        reader.readAsDataURL(imageFile);
        
        return id;
    }

    // 删除关键词映射
    removeKeywordMapping(id) {
        this.keywordMappings = this.keywordMappings.filter(m => m.id !== id);
        this.imageCache.delete(id);
        this.saveKeywordMappings();
        this.updateMappingsList();
    }

    // 更新关键词映射
    updateKeywordMapping(id, updates) {
        const index = this.keywordMappings.findIndex(m => m.id === id);
        if (index !== -1) {
            this.keywordMappings[index] = { ...this.keywordMappings[index], ...updates };
            this.saveKeywordMappings();
            this.updateMappingsList();
        }
    }

    // 创建设置面板
    createSettingsPanel() {
        // 检查SillyTavern的插件设置API
        if (window.registerPluginSettings) {
            window.registerPluginSettings(
                KeywordImageSender.pluginName,
                {
                    label: "关键词图片发送器",
                    form: this.generateSettingsForm()
                }
            );
        } else {
            // 兼容模式：创建独立的设置面板
            this.createStandaloneSettingsPanel();
        }
    }

    // 生成设置表单
    generateSettingsForm() {
        return [
            {
                type: "checkbox",
                id: "enabled",
                label: "启用插件",
                value: this.settings.enabled,
                onChange: (value) => {
                    this.settings.enabled = value;
                    this.saveSettings();
                    this.setupMessageListener();
                }
            },
            {
                type: "checkbox",
                id: "watchUserMessages",
                label: "监听用户消息",
                value: this.settings.watchUserMessages,
                onChange: (value) => {
                    this.settings.watchUserMessages = value;
                    this.saveSettings();
                }
            },
            {
                type: "checkbox",
                id: "watchAiMessages",
                label: "监听AI消息",
                value: this.settings.watchAiMessages,
                onChange: (value) => {
                    this.settings.watchAiMessages = value;
                    this.saveSettings();
                }
            },
            {
                type: "checkbox",
                id: "sendAutomatically",
                label: "自动发送图片（无需确认）",
                value: this.settings.sendAutomatically,
                onChange: (value) => {
                    this.settings.sendAutomatically = value;
                    this.saveSettings();
                }
            },
            {
                type: "checkbox",
                id: "caseSensitive",
                label: "关键词匹配区分大小写",
                value: this.settings.caseSensitive,
                onChange: (value) => {
                    this.settings.caseSensitive = value;
                    this.saveSettings();
                }
            },
            {
                type: "custom",
                html: `
                    <div class="mt-4">
                        <h3 class="font-semibold mb-2">关键词与图片映射</h3>
                        <div id="keyword-mappings-list" class="space-y-3">
                            ${this.renderMappingsList()}
                        </div>
                        <button id="add-new-mapping" class="mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors text-sm">
                            添加新映射
                        </button>
                        <input type="file" id="image-upload-input" accept="image/*" class="hidden" />
                    </div>
                `,
                onRender: (container) => {
                    // 添加新映射按钮事件
                    container.querySelector("#add-new-mapping").addEventListener("click", () => {
                        this.showAddMappingDialog();
                    });
                    
                    // 绑定现有映射的事件
                    this.bindMappingEvents();
                }
            }
        ];
    }

    // 渲染映射列表
    renderMappingsList() {
        if (this.keywordMappings.length === 0) {
            return '<p class="text-gray-400 text-sm italic">暂无关键词映射，请点击"添加新映射"按钮创建</p>';
        }
        
        return this.keywordMappings.map(mapping => {
            const imageData = this.imageCache.get(mapping.id) || '';
            return `
                <div class="mapping-item p-3 bg-gray-800 rounded-md border border-gray-700 flex flex-col md:flex-row gap-3 items-start md:items-center">
                    <img src="${imageData}" alt="预览" class="w-20 h-20 object-cover rounded-md border border-gray-600">
                    <div class="flex-1 w-full">
                        <div class="flex flex-col sm:flex-row gap-2 mb-2 w-full">
                            <div class="flex-1">
                                <label class="text-xs text-gray-400 block mb-1">关键词</label>
                                <input type="text" value="${mapping.keyword}" 
                                       class="keyword-input w-full bg-gray-700 border border-gray-600 rounded px-2 py-1 text-sm"
                                       data-id="${mapping.id}">
                            </div>
                            <div class="flex-1">
                                <label class="text-xs text-gray-400 block mb-1">图片说明（可选）</label>
                                <input type="text" value="${mapping.caption || ''}" 
                                       class="caption-input w-full bg-gray-700 border border-gray-600 rounded px-2 py-1 text-sm"
                                       data-id="${mapping.id}">
                            </div>
                        </div>
                        <button class="delete-mapping text-red-400 hover:text-red-300 text-sm flex items-center" data-id="${mapping.id}">
                            <i class="fa fa-trash mr-1"></i> 删除
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 更新映射列表UI
    updateMappingsList() {
        const listContainer = document.getElementById("keyword-mappings-list");
        if (listContainer) {
            listContainer.innerHTML = this.renderMappingsList();
            this.bindMappingEvents();
        }
    }

    // 绑定映射项的事件
    bindMappingEvents() {
        // 删除按钮事件
        document.querySelectorAll(".delete-mapping").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const id = e.currentTarget.dataset.id;
                if (confirm("确定要删除这个映射吗？")) {
                    this.removeKeywordMapping(id);
                }
            });
        });
        
        // 关键词输入框事件
        document.querySelectorAll(".keyword-input").forEach(input => {
            input.addEventListener("change", (e) => {
                const id = e.currentTarget.dataset.id;
                this.updateKeywordMapping(id, { keyword: e.currentTarget.value.trim() });
            });
        });
        
        // 说明输入框事件
        document.querySelectorAll(".caption-input").forEach(input => {
            input.addEventListener("change", (e) => {
                const id = e.currentTarget.dataset.id;
                this.updateKeywordMapping(id, { caption: e.currentTarget.value.trim() });
            });
        });
    }

    // 显示添加映射对话框
    showAddMappingDialog() {
        // 创建对话框
        const dialog = document.createElement("div");
        dialog.className = "fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4";
        dialog.innerHTML = `
            <div class="bg-gray-800 border border-gray-700 rounded-lg w-full max-w-md p-5">
                <h3 class="text-xl font-semibold mb-4 text-white">添加关键词与图片映射</h3>
                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-1">关键词</label>
                        <input type="text" id="new-keyword" class="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white">
                        <p class="text-xs text-gray-400 mt-1">当检测到这个词时会触发图片发送</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-1">图片说明（可选）</label>
                        <input type="text" id="new-caption" class="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white">
                        <p class="text-xs text-gray-400 mt-1">发送图片时将显示的文字说明</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-300 mb-1">选择图片</label>
                        <input type="file" id="new-image" accept="image/*" class="w-full text-sm text-gray-300">
                        <div id="new-image-preview" class="mt-2 hidden">
                            <img src="" alt="图片预览" class="max-w-full max-h-48 object-contain border border-gray-600 rounded">
                        </div>
                    </div>
                    <div class="flex gap-3 mt-6">
                        <button id="confirm-add-mapping" class="flex-1 bg-green-600 hover:bg-green-500 text-white py-2 px-4 rounded transition-colors">
                            添加映射
                        </button>
                        <button id="cancel-add-mapping" class="flex-1 bg-gray-600 hover:bg-gray-500 text-white py-2 px-4 rounded transition-colors">
                            取消
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(dialog);
        
        // 图片预览功能
        const imageInput = dialog.querySelector("#new-image");
        const previewContainer = dialog.querySelector("#new-image-preview");
        const previewImage = previewContainer.querySelector("img");
        
        imageInput.addEventListener("change", (e) => {
            if (e.target.files && e.target.files[0]) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    previewImage.src = e.target.result;
                    previewContainer.classList.remove("hidden");
                };
                reader.readAsDataURL(e.target.files[0]);
            }
        });
        
        // 确认添加
        dialog.querySelector("#confirm-add-mapping").addEventListener("click", () => {
            const keyword = dialog.querySelector("#new-keyword").value.trim();
            const caption = dialog.querySelector("#new-caption").value.trim();
            const imageFile = imageInput.files[0];
            
            if (!keyword) {
                alert("请输入关键词");
                return;
            }
            
            if (!imageFile) {
                alert("请选择图片文件");
                return;
            }
            
            this.addKeywordMapping(keyword, imageFile, caption);
            dialog.remove();
        });
        
        // 取消添加
        dialog.querySelector("#cancel-add-mapping").addEventListener("click", () => {
            dialog.remove();
        });
    }

    // 创建独立的设置面板（兼容旧版本）
    createStandaloneSettingsPanel() {
        const panel = document.createElement("div");
        panel.id = "keyword-image-settings";
        panel.className = "hidden"; // 默认隐藏
        panel.innerHTML = `
            <div class="plugin-settings">
                <h2>关键词图片发送器设置</h2>
                <div class="settings-form">
                    <!-- 这里会通过JS动态生成表单 -->
                </div>
            </div>
        `;
        
        document.body.appendChild(panel);
        
        // 简单的兼容处理提示
        console.log("[KeywordImageSender] 检测到旧版本SillyTavern，部分功能可能受限");
    }

    // 保存设置到本地存储
    async saveSettings() {
        try {
            await window.savePluginData(
                KeywordImageSender.pluginName,
                this.settings
            );
        } catch (error) {
            console.error("[KeywordImageSender] 保存设置失败:", error);
            // 降级使用localStorage
            localStorage.setItem(
                `st_plugin_${KeywordImageSender.pluginName}_settings`,
                JSON.stringify(this.settings)
            );
        }
    }

    // 从本地存储加载设置
    async loadSettings() {
        try {
            const saved = await window.loadPluginData(
                KeywordImageSender.pluginName
            );
            if (saved) {
                this.settings = { ...this.settings, ...saved };
            }
        } catch (error) {
            console.error("[KeywordImageSender] 加载设置失败:", error);
            // 降级使用localStorage
            const saved = localStorage.getItem(
                `st_plugin_${KeywordImageSender.pluginName}_settings`
            );
            if (saved) {
                this.settings = { ...this.settings, ...JSON.parse(saved) };
            }
        }
    }

    // 保存关键词映射
    async saveKeywordMappings() {
        // 只保存必要信息，不包含图片数据
        const mappingsToSave = this.keywordMappings.map(m => ({
            id: m.id,
            keyword: m.keyword,
            caption: m.caption
        }));
        
        try {
            await window.savePluginData(
                `${KeywordImageSender.pluginName}_mappings`,
                mappingsToSave
            );
        } catch (error) {
            console.error("[KeywordImageSender] 保存映射失败:", error);
            localStorage.setItem(
                `st_plugin_${KeywordImageSender.pluginName}_mappings`,
                JSON.stringify(mappingsToSave)
            );
        }
    }

    // 加载关键词映射
    async loadKeywordMappings() {
        try {
            const saved = await window.loadPluginData(
                `${KeywordImageSender.pluginName}_mappings`
            );
            if (saved && Array.isArray(saved)) {
                this.keywordMappings = saved;
            }
        } catch (error) {
            console.error("[KeywordImageSender] 加载映射失败:", error);
            const saved = localStorage.getItem(
                `st_plugin_${KeywordImageSender.pluginName}_mappings`
            );
            if (saved) {
                this.keywordMappings = JSON.parse(saved);
            }
        }
    }
}

// 注册插件
if (window.registerPlugin) {
    window.registerPlugin(KeywordImageSender);
} else {
    // 兼容旧版本SillyTavern
    console.log("[KeywordImageSender] 尝试兼容旧版本插件系统");
    if (window.plugins) {
        window.plugins[KeywordImageSender.pluginName] = new KeywordImageSender();
        window.plugins[KeywordImageSender.pluginName].onLoad();
    }
}
    