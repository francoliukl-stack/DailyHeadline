/**
 * 德语语音翻译器
 * German Speech Translator
 *
 * 使用 Web Speech API 进行语音识别
 * 使用 MyMemory API 进行翻译
 */

"use strict";

(function() {
    // ========================================
    // 配置常量
    // ========================================

    const CONFIG = {
        // 语言配置
        languages: {
            de: { name: '德语', flag: '🇩🇪', code: 'de-DE' },
            en: { name: '英语', flag: '🇬🇧', code: 'en-US' },
            zh: { name: '中文', flag: '🇨🇳', code: 'zh-CN' },
            fr: { name: '法语', flag: '🇫🇷', code: 'fr-FR' },
            es: { name: '西班牙语', flag: '🇪🇸', code: 'es-ES' },
            it: { name: '意大利语', flag: '🇮🇹', code: 'it-IT' },
            pt: { name: '葡萄牙语', flag: '🇵🇹', code: 'pt-PT' },
            ru: { name: '俄语', flag: '🇷🇺', code: 'ru-RU' },
            ja: { name: '日语', flag: '🇯🇵', code: 'ja-JP' },
            ko: { name: '韩语', flag: '🇰🇷', code: 'ko-KR' }
        },
        // 历史记录最大数量
        maxHistory: 20,
        // 本地存储键
        storageKey: 'german_translator_history'
    };

    // ========================================
    // 状态管理
    // ========================================

    const state = {
        isRecording: false,
        recognition: null,
        currentTranscript: '',
        history: [],
        targetLang: 'en'
    };

    // ========================================
    // DOM 元素
    // ========================================

    const elements = {
        micBtn: document.getElementById('micBtn'),
        status: document.getElementById('status'),
        sourceText: document.getElementById('sourceText'),
        targetText: document.getElementById('targetText'),
        targetLang: document.getElementById('targetLang'),
        targetLangLabel: document.getElementById('targetLangLabel'),
        copySource: document.getElementById('copySource'),
        copyTarget: document.getElementById('copyTarget'),
        speakBtn: document.getElementById('speakBtn'),
        historyList: document.getElementById('historyList'),
        clearHistory: document.getElementById('clearHistory'),
        swapBtn: document.getElementById('swapBtn')
    };

    // ========================================
    // 初始化
    // ========================================

    function init() {
        // 检查浏览器支持
        if (!checkBrowserSupport()) {
            return;
        }

        // 初始化语音识别
        initSpeechRecognition();

        // 加载历史记录
        loadHistory();

        // 绑定事件
        bindEvents();

        // 设置初始状态
        updateStatus('ready', '准备就绪');
    }

    // ========================================
    // 浏览器支持检查
    // ========================================

    function checkBrowserSupport() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            showError('您的浏览器不支持语音识别功能。请使用 Chrome、Edge 或 Safari 浏览器。');
            elements.micBtn.disabled = true;
            return false;
        }

        return true;
    }

    // ========================================
    // 语音识别初始化
    // ========================================

    function initSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        state.recognition = new SpeechRecognition();

        // 配置语音识别
        state.recognition.lang = 'de-DE'; // 德语
        state.recognition.continuous = true;
        state.recognition.interimResults = true;
        state.recognition.maxAlternatives = 1;

        // 识别结果事件
        state.recognition.onresult = handleRecognitionResult;

        // 开始事件
        state.recognition.onstart = () => {
            state.isRecording = true;
            elements.micBtn.classList.add('recording');
            updateStatus('listening', '正在录音...');
        };

        // 结束事件
        state.recognition.onend = () => {
            state.isRecording = false;
            elements.micBtn.classList.remove('recording');

            if (state.currentTranscript) {
                updateStatus('processing', '正在翻译...');
                translateText(state.currentTranscript);
            } else {
                updateStatus('ready', '准备就绪');
            }
        };

        // 错误事件
        state.recognition.onerror = (event) => {
            console.error('语音识别错误:', event.error);
            state.isRecording = false;
            elements.micBtn.classList.remove('recording');

            let errorMessage = '语音识别出错';
            switch (event.error) {
                case 'no-speech':
                    errorMessage = '未检测到语音，请重试';
                    break;
                case 'audio-capture':
                    errorMessage = '无法访问麦克风';
                    break;
                case 'not-allowed':
                    errorMessage = '请允许使用麦克风';
                    break;
                case 'network':
                    errorMessage = '网络错误，请检查连接';
                    break;
            }
            updateStatus('ready', errorMessage);
            showToast(errorMessage);
        };
    }

    // ========================================
    // 事件绑定
    // ========================================

    function bindEvents() {
        // 麦克风按钮
        elements.micBtn.addEventListener('click', toggleRecording);

        // 目标语言选择
        elements.targetLang.addEventListener('change', handleLanguageChange);

        // 复制按钮
        elements.copySource.addEventListener('click', () => copyText('source'));
        elements.copyTarget.addEventListener('click', () => copyText('target'));

        // 朗读按钮
        elements.speakBtn.addEventListener('click', speakTranslation);

        // 清空历史
        elements.clearHistory.addEventListener('click', clearHistory);

        // 交换按钮（显示提示）
        elements.swapBtn.addEventListener('click', () => {
            showToast('源语言固定为德语');
        });
    }

    // ========================================
    // 录音控制
    // ========================================

    function toggleRecording() {
        if (state.isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    }

    function startRecording() {
        state.currentTranscript = '';
        elements.sourceText.innerHTML = '<span class="placeholder">正在聆听...</span>';
        elements.targetText.innerHTML = '<span class="placeholder">等待翻译...</span>';

        try {
            state.recognition.start();
        } catch (e) {
            console.error('启动语音识别失败:', e);
            showToast('启动录音失败，请重试');
        }
    }

    function stopRecording() {
        try {
            state.recognition.stop();
        } catch (e) {
            console.error('停止语音识别失败:', e);
        }
    }

    // ========================================
    // 识别结果处理
    // ========================================

    function handleRecognitionResult(event) {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;

            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }

        if (finalTranscript) {
            state.currentTranscript += finalTranscript;
        }

        // 显示识别结果
        const displayText = state.currentTranscript +
            (interimTranscript ? `<span style="color: #94a3b8;">${interimTranscript}</span>` : '');

        elements.sourceText.innerHTML = displayText || '<span class="placeholder">正在聆听...</span>';
    }

    // ========================================
    // 翻译功能
    // ========================================

    async function translateText(text) {
        if (!text.trim()) {
            updateStatus('ready', '准备就绪');
            return;
        }

        const targetLang = elements.targetLang.value;

        try {
            // 使用 MyMemory 免费翻译 API
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=de|${targetLang}`;

            const response = await fetch(url);
            const data = await response.json();

            if (data.responseStatus === 200 && data.responseData) {
                const translatedText = data.responseData.translatedText;
                elements.targetText.textContent = translatedText;

                // 添加到历史记录
                addToHistory(text, translatedText, targetLang);

                updateStatus('ready', '翻译完成');
            } else {
                throw new Error('翻译失败');
            }
        } catch (error) {
            console.error('翻译错误:', error);

            // 如果API失败，使用备用翻译（本地词典）
            const fallbackTranslation = getFallbackTranslation(text, targetLang);
            elements.targetText.textContent = fallbackTranslation;

            addToHistory(text, fallbackTranslation, targetLang);
            updateStatus('ready', '翻译完成（离线模式）');
        }
    }

    // ========================================
    // 备用翻译（基础词典）
    // ========================================

    function getFallbackTranslation(text, targetLang) {
        // 基础德英词典
        const dictionary = {
            'hallo': { en: 'Hello', zh: '你好', fr: 'Bonjour', es: 'Hola', it: 'Ciao', pt: 'Olá', ru: 'Привет', ja: 'こんにちは', ko: '안녕하세요' },
            'guten morgen': { en: 'Good morning', zh: '早上好', fr: 'Bonjour', es: 'Buenos días', it: 'Buongiorno', pt: 'Bom dia', ru: 'Доброе утро', ja: 'おはようございます', ko: '좋은 아침이에요' },
            'guten tag': { en: 'Good day', zh: '你好', fr: 'Bonjour', es: 'Buenos días', it: 'Buongiorno', pt: 'Bom dia', ru: 'Добрый день', ja: 'こんにちは', ko: '안녕하세요' },
            'guten abend': { en: 'Good evening', zh: '晚上好', fr: 'Bonsoir', es: 'Buenas noches', it: 'Buonasera', pt: 'Boa noite', ru: 'Добрый вечер', ja: 'こんばんは', ko: '좋은 저녁이에요' },
            'auf wiedersehen': { en: 'Goodbye', zh: '再见', fr: 'Au revoir', es: 'Adiós', it: 'Arrivederci', pt: 'Adeus', ru: 'До свидания', ja: 'さようなら', ko: '안녕히 가세요' },
            'danke': { en: 'Thank you', zh: '谢谢', fr: 'Merci', es: 'Gracias', it: 'Grazie', pt: 'Obrigado', ru: 'Спасибо', ja: 'ありがとう', ko: '감사합니다' },
            'bitte': { en: 'Please / You\'re welcome', zh: '请 / 不客气', fr: 'S\'il vous plaît', es: 'Por favor', it: 'Prego', pt: 'Por favor', ru: 'Пожалуйста', ja: 'どうぞ', ko: '부탁합니다' },
            'ja': { en: 'Yes', zh: '是', fr: 'Oui', es: 'Sí', it: 'Sì', pt: 'Sim', ru: 'Да', ja: 'はい', ko: '네' },
            'nein': { en: 'No', zh: '不', fr: 'Non', es: 'No', it: 'No', pt: 'Não', ru: 'Нет', ja: 'いいえ', ko: '아니요' },
            'wie geht es ihnen': { en: 'How are you?', zh: '您好吗？', fr: 'Comment allez-vous?', es: '¿Cómo está?', it: 'Come sta?', pt: 'Como está?', ru: 'Как дела?', ja: 'お元気ですか？', ko: '어떻게 지내세요?' },
            'ich liebe dich': { en: 'I love you', zh: '我爱你', fr: 'Je t\'aime', es: 'Te amo', it: 'Ti amo', pt: 'Eu te amo', ru: 'Я тебя люблю', ja: '愛してる', ko: '사랑해요' },
            'entschuldigung': { en: 'Excuse me / Sorry', zh: '对不起', fr: 'Excusez-moi', es: 'Disculpe', it: 'Scusi', pt: 'Desculpe', ru: 'Извините', ja: 'すみません', ko: '실례합니다' },
            'ich verstehe nicht': { en: 'I don\'t understand', zh: '我不明白', fr: 'Je ne comprends pas', es: 'No entiendo', it: 'Non capisco', pt: 'Não entendo', ru: 'Я не понимаю', ja: '分かりません', ko: '이해가 안 돼요' }
        };

        const lowerText = text.toLowerCase().trim();

        if (dictionary[lowerText] && dictionary[lowerText][targetLang]) {
            return dictionary[lowerText][targetLang];
        }

        // 如果没有匹配，返回原文并标注
        return `[翻译服务暂不可用] ${text}`;
    }

    // ========================================
    // 状态更新
    // ========================================

    function updateStatus(type, message) {
        const statusDot = elements.status.querySelector('.status-dot');
        const statusText = elements.status.querySelector('.status-text');

        elements.status.className = 'status ' + type;
        statusText.textContent = message;
    }

    // ========================================
    // 语言切换
    // ========================================

    function handleLanguageChange() {
        const lang = elements.targetLang.value;
        const langInfo = CONFIG.languages[lang];

        elements.targetLangLabel.textContent = `${langInfo.flag} ${langInfo.name}翻译 ${elements.targetLang.options[elements.targetLang.selectedIndex].text.split(' ').pop()} Translation`;

        // 如果已有翻译结果，重新翻译
        if (state.currentTranscript) {
            translateText(state.currentTranscript);
        }
    }

    // ========================================
    // 复制功能
    // ========================================

    function copyText(type) {
        const element = type === 'source' ? elements.sourceText : elements.targetText;
        const text = element.textContent;

        if (!text || text.includes('等待') || text.includes('翻译结果')) {
            showToast('没有可复制的内容');
            return;
        }

        navigator.clipboard.writeText(text).then(() => {
            showToast('已复制到剪贴板');
        }).catch(() => {
            showToast('复制失败');
        });
    }

    // ========================================
    // 朗读功能
    // ========================================

    function speakTranslation() {
        const text = elements.targetText.textContent;

        if (!text || text.includes('翻译结果') || text.includes('等待')) {
            showToast('没有可朗读的内容');
            return;
        }

        const lang = elements.targetLang.value;
        const langCode = CONFIG.languages[lang]?.code || 'en-US';

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = langCode;
        utterance.rate = 0.9;

        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);

        showToast('正在朗读...');
    }

    // ========================================
    // 历史记录
    // ========================================

    function loadHistory() {
        try {
            const saved = localStorage.getItem(CONFIG.storageKey);
            if (saved) {
                state.history = JSON.parse(saved);
                renderHistory();
            }
        } catch (e) {
            console.error('加载历史记录失败:', e);
        }
    }

    function saveHistory() {
        try {
            localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.history));
        } catch (e) {
            console.error('保存历史记录失败:', e);
        }
    }

    function addToHistory(source, target, targetLang) {
        const item = {
            source,
            target,
            targetLang,
            timestamp: Date.now()
        };

        state.history.unshift(item);

        // 限制历史记录数量
        if (state.history.length > CONFIG.maxHistory) {
            state.history = state.history.slice(0, CONFIG.maxHistory);
        }

        saveHistory();
        renderHistory();
    }

    function renderHistory() {
        if (state.history.length === 0) {
            elements.historyList.innerHTML = '<p class="empty-hint">暂无翻译记录</p>';
            return;
        }

        const html = state.history.map(item => {
            const langInfo = CONFIG.languages[item.targetLang];
            const time = new Date(item.timestamp).toLocaleString('zh-CN');

            return `
                <div class="history-item">
                    <div class="history-source">
                        <span>🇩🇪</span>
                        <span>${escapeHtml(item.source)}</span>
                    </div>
                    <div class="history-target">
                        <span>${langInfo?.flag || '🌐'}</span>
                        <span>${escapeHtml(item.target)}</span>
                    </div>
                    <div class="history-time">${time}</div>
                </div>
            `;
        }).join('');

        elements.historyList.innerHTML = html;
    }

    function clearHistory() {
        if (state.history.length === 0) {
            showToast('历史记录已为空');
            return;
        }

        if (confirm('确定要清空所有翻译历史吗？')) {
            state.history = [];
            saveHistory();
            renderHistory();
            showToast('历史记录已清空');
        }
    }

    // ========================================
    // 工具函数
    // ========================================

    function showToast(message) {
        // 移除旧的 toast
        const oldToast = document.querySelector('.toast');
        if (oldToast) {
            oldToast.remove();
        }

        // 创建新的 toast
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        document.body.appendChild(toast);

        // 显示
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // 3秒后隐藏
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = message;

        const inputSection = document.querySelector('.input-section');
        inputSection.appendChild(errorDiv);
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ========================================
    // 启动应用
    // ========================================

    document.addEventListener('DOMContentLoaded', init);

})();
