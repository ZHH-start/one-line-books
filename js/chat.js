/* 记账对话流：气泡渲染、纠错、模糊拒绝、流式状态气泡、消息删除、按账本隔离的 pending 缓冲 */
(function (ZH) {
    'use strict';
    var U = ZH.util;
    var FIRST_TOKEN_MS = 30000; // 首 token 超时（思考中阶段）

    function chatListView() {
        return '<div class="chat"><div class="chat-list" id="chatList"></div>' +
            '<div class="chat-input"><input id="chatInput" placeholder="说吧，例如：午饭 35" autocomplete="off">' +
            '<button class="btn primary" id="chatBtn" data-act="chatSend">发送</button></div></div>';
    }

    /* 进行中的状态气泡：思考中 / 回复中 */
    function statusBubbleHtml() {
        var b = ZH.state.chatBusy;
        if (!b) return '';
        var label = b.phase === 'thinking' ? '思考中' : '回复中';
        return '<div class="bubble ai status" id="chatStatus"><span>' + label + '</span><span class="dots"><i></i><i></i><i></i></span></div>';
    }

    function renderChatList() {
        var st = ZH.state, list = U.$('#chatList'); if (!list) return;
        if (!st.chat.length && !st.chatBusy) {
            list.innerHTML = '<div class="empty">试试输入：<br>「昨天打车 28」<br>「更正：是 260」</div>';
            return;
        }
        var h = '';
        st.chat.forEach(function (m, i) {
            if (m.role === 'user') {
                h += '<div class="bubble user' + (m.failed ? ' failed' : '') + '" data-act="userMsg" data-idx="' + i + '">' + U.esc(m.text) + '</div>';
            } else {
                h += '<div class="bubble ai">' + U.esc(m.text);
                if (m.records && m.records.length) {
                    h += '<div>' + m.records.map(function (r) {
                        var kind = U.recordKind(r);
                        return '<span class="chip" data-act="editChip" data-rec="' + encodeURIComponent(JSON.stringify(r)) + '">✎ <span class="' + kind + '">' + U.kindLabel(kind) + '</span> ' + U.esc(r.category) + ' ' + U.fmt(Math.abs(r.amount)) + '</span>';
                    }).join('') + '</div>';
                }
                h += '</div>';
            }
        });
        h += statusBubbleHtml();
        list.innerHTML = h;
    }

    function updateChatButton() {
        var btn = U.$('#chatBtn'); if (!btn) return;
        if (ZH.state.chatBusy) { btn.textContent = '停止'; btn.classList.remove('primary'); btn.classList.add('danger'); }
        else { btn.textContent = '发送'; btn.classList.add('primary'); btn.classList.remove('danger'); }
    }

    /* 仅更新状态气泡，避免整列表重建干扰输入 */
    function updateStatusBubble() {
        var st = ZH.state, el = U.$('#chatStatus');
        var b = st.chatBusy;
        if (!b) { if (el && el.parentNode) el.parentNode.removeChild(el); updateChatButton(); return; }
        if (el) {
            el.innerHTML = '<span>' + (b.phase === 'thinking' ? '思考中' : '回复中') + '</span><span class="dots"><i></i><i></i><i></i></span>';
        } else { renderChatList(); }
    }

    function mountChat() { renderChatList(); updateChatButton(); scrollChat(); }
    function scrollChat() { var l = U.$('#chatList'); if (l) l.scrollTop = l.scrollHeight; }
    function saveAndRender() { ZH.app.saveChat(); renderChatList(); updateChatButton(); scrollChat(); }

    function echoText(action, records) {
        var s = records.map(function (r) {
            return (U.recordKind(r) === 'refund' ? '退款·' : '') + r.category + ' ' + U.fmt(Math.abs(r.amount)) + '（' + (r.note || '') + '）';
        }).join('｜');
        return (action === 'update' ? '更正：已记 ' : '已记 ') + records.length + ' 笔：' + s;
    }
    function pushAI(text, records) {
        var st = ZH.state;
        var msg = { role: 'assistant', text: text };
        if (records) msg.records = records;
        st.chat.push(msg);
        saveAndRender();
    }

    function handleSend() {
        var st = ZH.state;
        if (st.chatBusy) return; // 请求进行中，忽略
        var input = U.$('#chatInput'); if (!input) return;
        var text = (input.value || '').trim();
        if (!text) return;
        input.value = '';
        st.chat.push({ role: 'user', text: text });
        saveAndRender();
        startRequest(text, st.chat.length - 1);
    }

    /* 发起流式请求：状态气泡 + 首 token 超时 + 失败标记 */
    function startRequest(text, userIdx, onDone) {
        var st = ZH.state;
        var ledgerId = st.currentId;
        st.chatBusy = { phase: 'thinking' };
        renderChatList(); updateChatButton(); scrollChat();

        var controller = new AbortController();
        st.chatAbort = controller;
        var timer = setTimeout(function () {
            if (st.chatAbort === controller) { controller.__abortReason = 'timeout'; controller.abort('timeout'); }
        }, FIRST_TOKEN_MS);

        var firstToken = false;
        function onToken() {
            if (firstToken) return;
            firstToken = true;
            clearTimeout(timer);
            if (st.chatBusy && st.chatAbort === controller) { st.chatBusy.phase = 'replying'; updateStatusBubble(); }
        }

        ZH.ai.callAIStream(text, { signal: controller.signal, onToken: onToken }).then(function (json) {
            clearTimeout(timer);
            st.chatBusy = null; st.chatAbort = null;
            if (st.currentId !== ledgerId) return; // 已切换账本，丢弃结果
            var v = ZH.ai.validateAction(json);
            if (!v.ok) { pushAI(v.reason); return; }
            if (v.action === 'reject') { pushAI(v.reason); return; }
            if (v.action === 'add') {
                v.records.forEach(function (r) { st.ledger.records.push(ZH.ai.normalize(r)); });
                ZH.app.saveLedger();
                pushAI(echoText('add', v.records), v.records.map(ZH.ai.normalize));
            } else if (v.action === 'update') {
                var idx = ZH.ai.locateRecord(v.target);
                if (idx < 0) { pushAI('未找到要更正的记录'); return; }
                var nr = ZH.ai.normalize(v.records[0]);
                st.ledger.records[idx] = nr; ZH.app.saveLedger();
                pushAI(echoText('update', [nr]), [nr]);
            } else if (v.action === 'delete') {
                var di = ZH.ai.locateRecord(v.target);
                if (di < 0) { pushAI('未找到要删除的记录'); return; }
                var del = st.ledger.records.splice(di, 1)[0]; ZH.app.saveLedger();
                pushAI('已删除：' + (U.recordKind(del) === 'refund' ? '退款·' : '') + del.category + ' ' + U.fmt(Math.abs(del.amount)) + '（' + (del.note || '') + '）');
            }
            if (onDone) onDone();
        }).catch(function (err) {
            clearTimeout(timer);
            var reason = controller.__abortReason || (controller.signal ? controller.signal.reason : null);
            var aborted = err && err.name === 'AbortError';
            if (st.chatAbort === controller) { st.chatBusy = null; st.chatAbort = null; }
            if (st.currentId !== ledgerId) return;

            if (err && err.code === 'NO_API') {
                failAI(userIdx, '尚未配置 API，请前往设置页配置后再记账。', false);
                if (onDone) onDone();
                return;
            }
            var why = reason === 'timeout' ? 'AI 无响应' : (aborted ? '已停止' : '发送失败，请检查模型api接入配置。');
            if (reason !== 'switch') {
                st.pending.push({ ledgerId: st.currentId, text: text, time: U.nowPrefix() });
                ZH.app.savePending();
            }
            failAI(userIdx, why + '，可删除该消息后重新输入。', true);
            if (onDone) onDone();
        });
    }

    /* 失败：标记末条用户消息，并追加 AI 提示 */
    function failAI(userIdx, aiText, markFailed) {
        var st = ZH.state;
        if (markFailed && st.chat[userIdx]) st.chat[userIdx].failed = true;
        st.chatBusy = null;
        st.chat.push({ role: 'assistant', text: aiText });
        saveAndRender();
    }

    /* 手动停止当前请求 */
    function stopRequest() {
        var st = ZH.state;
        if (st.chatAbort) { try { st.chatAbort.__abortReason = 'user'; st.chatAbort.abort('user'); } catch (e) { } }
    }

    // 点击用户消息：确认删除该消息及其之后的对话
    function askDeleteUserMsg(el) {
        var st = ZH.state, i = parseInt(el.getAttribute('data-idx'), 10);
        if (!st.chat[i] || st.chat[i].role !== 'user') return;
        if (st.chatBusy) { U.toast('请先停止当前发送'); return; }
        var html = '<h3>删除消息</h3><p class="sub">将删除这条消息及其之后的对话记录。已经记入账本的记录不会被连带删除，如需删除可发送“删除”或手动删除。</p>' +
            '<div class="card" style="margin:8px 0">' + U.esc(st.chat[i].text) + '</div>' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button>' +
            '<button class="btn danger" data-act="doDeleteUserMsg" data-idx="' + i + '">删除</button></div>';
        ZH.views.openModal(html);
    }
    // 确认删除：截断到该消息之前
    function doDeleteUserMsg(el) {
        var st = ZH.state, i = parseInt(el.getAttribute('data-idx'), 10);
        if (!st.chat[i] || st.chat[i].role !== 'user') return;
        st.chat = st.chat.slice(0, i);
        ZH.app.saveChat(); ZH.views.closeModal();
        renderChatList(); updateChatButton(); scrollChat();
    }

    /* ---------- 发送失败缓冲（每次打开询问是否处理） ---------- */
    function currentPending() {
        var st = ZH.state;
        return st.pending.filter(function (p) { return p.ledgerId === st.currentId; });
    }
    function askPending() {
        if (!ZH.state.ledger) return;
        var list = currentPending();
        if (!list.length) return;
        var html = '<h3>有待处理的输入</h3><p class="sub">上次发送失败的内容，是否重新发送？</p>';
        list.forEach(function (p) { html += '<div class="card" style="margin:8px 0"><div class="sub">' + U.esc(p.time || '') + '</div><div>' + U.esc(p.text) + '</div></div>'; });
        html += '<div class="modal-actions"><button class="btn" data-act="pendingDiscard">丢弃</button><button class="btn primary" data-act="pendingResend">重新发送</button></div>';
        ZH.views.openModal(html);
    }
    function resendPending() {
        var st = ZH.state;
        var list = currentPending();
        st.pending = st.pending.filter(function (p) { return p.ledgerId !== st.currentId; });
        ZH.app.savePending(); ZH.views.closeModal();
        if (st.view !== 'record') { st.view = 'record'; ZH.app.render(); }
        if (!list.length) return;

        function sendNext(index) {
            if (index >= list.length) return;
            var item = list[index];
            st.chat.push({ role: 'user', text: item.text });
            saveAndRender();
            startRequest(item.text, st.chat.length - 1, function () { sendNext(index + 1); });
        }
        sendNext(0);
    }
    function discardPending() {
        var st = ZH.state;
        st.pending = st.pending.filter(function (p) { return p.ledgerId !== st.currentId; });
        ZH.app.savePending(); ZH.views.closeModal();
    }

    ZH.chat = {
        chatListView: chatListView, renderChatList: renderChatList, mountChat: mountChat,
        handleSend: handleSend, stopRequest: stopRequest,
        askDeleteUserMsg: askDeleteUserMsg, doDeleteUserMsg: doDeleteUserMsg,
        askPending: askPending, resendPending: resendPending, discardPending: discardPending, scrollChat: scrollChat
    };
})(window.ZH = window.ZH || {});
