// Main UI Controller — Cờ Tỷ Phú Việt Nam: Phiên bản Bốn Mùa (GDD v1.2)
import { BOARD_TILES, COLOR_GROUPS, SEASONS, PLAYER_PRESETS, getTileGridPos } from './data/boardData.js';
import { soundEngine } from './audio/soundEngine.js';
import { WeatherFX } from './fx/weatherCanvas.js';
import { Dice3DController } from './fx/dice3d.js';
import { GameEngine } from './engine/gameEngine.js';
import { RoomClient } from './net/roomClient.js';
import { P2PDataManager } from './net/voiceChat.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const fmt = (n) => `$${Number(n).toLocaleString('en-US')}`;

const TOKEN_COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#84CC16', '#10B981', '#14B8A6',
  '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#EC4899',
  '#E11D48', '#B45309', '#475569', '#0F172A',
];

const TOKEN_ICONS = [
  '🐉', '🐱', '🐶', '🐰', '🦊', '🐼', '🦁', '🐯', '🐸',
  '🐧', '🦄', '🦋', '🪷', '🏮', '🏯', '⛵', '✈️', '🏎️',
  '🚀', '🚲', '👑', '💎', '💰', '🏆', '⭐', '🌸', '🍀',
  '🔥', '⚡', '🎯', '🎩', '👾', '🧸', '🍓', '🌙', '☀️',
];

function renderTokenInner(token) {
  if (typeof token === 'string' && token.startsWith('data:image/')) {
    return `<img class="token-img" src="${token}" alt="avatar" />`;
  }
  return token || '🐉';
}

function resizeImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function openTokenCustomizer({ name, color, token, onSave }) {
  let selColor = color || '#EF4444';
  let selToken = token || '🐉';

  const updatePreview = () => {
    const circle = $('#tc-preview');
    if (circle) {
      circle.style.background = selColor;
      circle.innerHTML = renderTokenInner(selToken);
    }
    $$('.color-swatch-btn[data-color]').forEach((b) =>
      b.classList.toggle('active', (b.dataset.color || '').toLowerCase() === selColor.toLowerCase())
    );
    $$('.icon-choice-btn').forEach((b) =>
      b.classList.toggle('active', b.dataset.icon === selToken)
    );
    const customInput = $('#tc-custom-color');
    if (customInput) customInput.value = selColor;
  };

  openModal(`
    <div class="modal-title">🎨 Cá nhân hóa quân cờ — ${name}</div>
    <div class="token-preview-wrap">
      <div id="tc-preview" class="token-preview-circle" style="background:${selColor}">${renderTokenInner(selToken)}</div>
      <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;">Màu nền cũng sẽ là màu đánh dấu các ô đất bạn sở hữu</div>
    </div>

    <label class="config-label">1. Chọn màu nền quân cờ</label>
    <div class="color-palette-grid">
      ${TOKEN_COLORS.map((c) => `<button type="button" class="color-swatch-btn" data-color="${c}" style="background:${c}" title="${c}"></button>`).join('')}
      <label class="color-swatch-btn" style="background:conic-gradient(red,yellow,lime,aqua,blue,magenta,red);display:grid;place-items:center;overflow:hidden;" title="Chọn màu tự do">
        <input id="tc-custom-color" type="color" value="${selColor}" style="opacity:0;width:100%;height:100%;cursor:pointer;" />
      </label>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
      <label class="config-label" style="margin-bottom:0;">2. Chọn biểu tượng hoặc tải ảnh riêng</label>
      <label class="mp-btn small primary" style="cursor:pointer;">
        🖼️ Tải ảnh từ máy
        <input id="tc-upload-img" type="file" accept="image/*" style="display:none;" />
      </label>
    </div>
    <div class="icon-picker-grid">
      ${TOKEN_ICONS.map((ic) => `<button type="button" class="icon-choice-btn" data-icon="${ic}">${ic}</button>`).join('')}
    </div>

    <div class="modal-actions">
      <button type="button" id="tc-cancel" class="btn btn-ghost">Hủy</button>
      <button type="button" id="tc-save" class="btn btn-primary">✨ Lưu quân cờ</button>
    </div>
  `);

  updatePreview();

  $$('.color-swatch-btn[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.playClick();
      selColor = btn.dataset.color;
      updatePreview();
    });
  });

  $('#tc-custom-color')?.addEventListener('input', (e) => {
    selColor = e.target.value;
    updatePreview();
  });

  $$('.icon-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.playClick();
      selToken = btn.dataset.icon;
      updatePreview();
    });
  });

  $('#tc-upload-img')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      selToken = await resizeImageToDataUrl(file);
      updatePreview();
      showToast('🖼️ Đã nạp ảnh biểu tượng thành công!', 'good');
    } catch {
      showToast('Không thể đọc file ảnh này.', 'danger');
    }
  });

  $('#tc-cancel')?.addEventListener('click', () => {
    soundEngine.playClick();
    closeModal();
  });
  $('#tc-save')?.addEventListener('click', () => {
    soundEngine.playClick();
    closeModal();
    onSave({ color: selColor, token: selToken });
  });
}

// ==================== TRẠNG THÁI ỨNG DỤNG ====================
const weatherFX = new WeatherFX($('#weather-canvas'));
const dice3D = new Dice3DController($('#dice-container'));
const roomClient = new RoomClient();
const voiceChat = new P2PDataManager(roomClient, {
  onP2PStatusChange: (openCount) => updateP2PBadge(openCount),
  onP2PMessage: (peerId, msg) => handleIncomingP2PMessage(peerId, msg),
});

function updateP2PBadge(openCount) {
  const badge = $('#hud-p2p-badge');
  if (!badge) return;
  const active = roomClient.isActive && openCount > 0;
  badge.classList.toggle('hidden', !active);
  if (active) {
    badge.textContent = `⚡ P2P (${openCount})`;
    badge.style.color = '#10b981';
    badge.style.borderColor = '#10b981';
  }
}

const lobbyState = {
  season: 'spring',
  diceCount: 2,
  playerCount: 4,
  afkSeconds: 25,
  endMode: 'survival',
  timeLimitMinutes: 60,
  players: PLAYER_PRESETS.map((p) => ({
    ...p,
    name: p.defaultName,
    mode: 'human', // 'human' | 'open' (không có Bot AI)
    isBot: false,
    remoteClientId: null,
  })),
};

let engine = null;
let remoteSnapshot = null; // dùng khi là người tham gia (Guest)
let persistedLogs = [];    // lưu toàn bộ nhật ký hiện tại (dùng cho cả Local, Host & Guest)
let pendingPrompts = new Map(); // host chờ trả lời modal từ guest
let snapshotSeq = 0;
let lastAppliedSeq = 0;
let lastAppliedMatchId = 0;
let lastDiceRollId = 0;
let lastShownDiceRollId = 0;
let lastDiceWasSpecial = false;
let selectedTileId = 0;
let afkInterval = null;
let afkRemaining = 0;
let clockInterval = null;

const PERSIST_KEY = 'cotyphu_full_state_v1';
let saveStateTimer = null;

function savePersistedState(immediate = false) {
  const doSave = () => {
    try {
      const inGame = $('#game-screen')?.classList.contains('active');
      const payload = {
        savedAt: Date.now(),
        screen: inGame ? 'game' : 'lobby',
        season: lobbyState.season,
        selectedTileId,
        lobbyState: {
          ...lobbyState,
          players: lobbyState.players.map((p) => ({ ...p })),
        },
        roomMeta: roomClient.isActive
          ? {
              code: roomClient.code,
              clientId: roomClient.clientId,
              role: roomClient.role,
              slotIndex: roomClient.slotIndex,
              lanIp: roomClient.lanIp,
              port: roomClient.port,
            }
          : null,
        engineState: engine ? engine.exportState() : null,
        snapshotSeq,
        remoteSnapshot: roomClient.isGuest ? remoteSnapshot : null,
        logs: engine ? engine.logs.slice(0, 120) : persistedLogs.slice(0, 120),
      };
      localStorage.setItem(PERSIST_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  };
  if (immediate) {
    clearTimeout(saveStateTimer);
    doSave();
    return;
  }
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(doSave, 120);
}

window.addEventListener('beforeunload', () => savePersistedState(true));

// Tự động khởi động nhạc nền ngay khi mở web; nếu trình duyệt tạm treo thì tự resume sớm nhất
function tryAutoStartAudio() {
  soundEngine.init();
  if (soundEngine.bgmEnabled && !soundEngine.bgmTimer) {
    soundEngine.startBGM(lobbyState.season);
  }
  if (soundEngine.ctx && soundEngine.ctx.state === 'running') {
    removeAudioUnlockListeners();
  }
}

function removeAudioUnlockListeners() {
  ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((ev) => {
    window.removeEventListener(ev, tryAutoStartAudio);
  });
}

['pointerdown', 'keydown', 'touchstart', 'click'].forEach((ev) => {
  window.addEventListener(ev, tryAutoStartAudio, { passive: true });
});

// ==================== ĐỔI MÙA (ĐỒ HỌA + THỜI TIẾT + NHẠC NỀN) ====================
function applySeason(season) {
  lobbyState.season = season;
  document.documentElement.setAttribute('data-season', season);
  weatherFX.setSeason(season);
  soundEngine.setSeason(season);

  const info = SEASONS[season];
  const tag = $('#center-season-tag');
  if (tag) tag.textContent = `${info.icon} ${info.name.toUpperCase()}`;

  $$('#lobby-season-picker .season-btn').forEach((b) =>
    b.classList.toggle('active', b.dataset.season === season)
  );
  $$('#ingame-season-bar .qs-btn').forEach((b) =>
    b.classList.toggle('active', b.dataset.season === season)
  );
}

// ==================== LOBBY UI & MULTIPLAYER ROOM ====================
function syncLobbyToRoom() {
  if (roomClient.isHost) {
    roomClient.updateLobby(lobbyState);
  }
}

function renderMultiplayerBar() {
  const idleEl = $('#mp-idle');
  const activeEl = $('#mp-active');
  const startBtn = $('#btn-start-game');

  if (!roomClient.isActive) {
    idleEl?.classList.remove('hidden');
    activeEl?.classList.add('hidden');
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = '🚀 BẮT ĐẦU VÁN ĐẤU';
    }
    return;
  }

  idleEl?.classList.add('hidden');
  activeEl?.classList.remove('hidden');
  $('#mp-room-code').textContent = roomClient.code;
  $('#mp-role-tag').textContent = roomClient.isHost ? 'CHỦ PHÒNG' : `KHÁCH • Ô #${roomClient.slotIndex + 1}`;
  $('#btn-copy-invite').classList.toggle('hidden', !roomClient.isHost);
  if ($('#btn-leave-room')) {
    $('#btn-leave-room').textContent = roomClient.isHost ? '🚪 Đóng phòng' : '🚪 Rời phòng';
  }

  const inviteUrl = roomClient.getInviteUrl();
  const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (roomClient.isHost) {
    const openCount = lobbyState.players.slice(0, lobbyState.playerCount).filter((p) => p.mode === 'open' && !p.remoteClientId).length;
    const onlineCount = lobbyState.players.slice(0, lobbyState.playerCount).filter((p) => Boolean(p.remoteClientId)).length;
    const scopeHint = isLocalHost
      ? `<br/><span style="color:#d97706;font-weight:700;">⚠️ Đang chạy trên máy cục bộ (chỉ cùng Wi-Fi mới vào được). Để mời qua mạng Internet, cả hai hãy cùng mở link Render.com!</span>`
      : `<br/><span style="color:#059669;font-weight:700;">🌐 Phòng Internet — gửi link mời trên cho bạn bè bấm vào trực tiếp!</span>`;
    $('#mp-room-hint').innerHTML = `Link mời: <b>${inviteUrl}</b> • Đã vào: <b>${onlineCount}</b> • Chỗ trống: <b>${openCount}</b>${scopeHint}`;
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = '🚀 BẮT ĐẦU VÁN ĐẤU (MỌI NGƯỜI)';
    }
  } else {
    $('#mp-room-hint').innerHTML = `Đã kết nối phòng <b>${roomClient.code}</b> — đang chờ chủ phòng bấm Bắt đầu ván đấu...`;
    if (startBtn) {
      startBtn.disabled = true;
      startBtn.textContent = '⏳ ĐANG CHỜ CHỦ PHÒNG BẮT ĐẦU...';
    }
  }
}

function renderLobbyPlayers() {
  const list = $('#lobby-player-list');
  // Ghi nhớ ô input đang gõ (nếu có) để không bị mất focus khi có người khác vào phòng
  const activeEl = document.activeElement;
  const focusedIdx = activeEl && activeEl.classList?.contains('lp-name') ? Number(activeEl.dataset.idx) : -1;
  const cursorPos = focusedIdx >= 0 ? activeEl.selectionStart : null;

  list.innerHTML = '';
  $('#player-count-display').textContent = lobbyState.playerCount;
  const isGuest = roomClient.isGuest;
  const isOnlineRoom = roomClient.isActive;

  let joinedCount = 0;
  for (let i = 0; i < lobbyState.playerCount; i++) {
    const p = lobbyState.players[i];
    const isEmptyOpenSlot = isOnlineRoom && i > 0 && p.mode === 'open' && !p.remoteClientId;
    if (isEmptyOpenSlot) continue; // Khi tạo phòng Online, chỉ hiển thị những người thật đã vào phòng

    joinedCount++;
    const isMe = isGuest && i === roomClient.slotIndex;
    const canEditName = isGuest ? isMe : !p.remoteClientId;

    let badgeText = '👤 Tại máy';
    let badgeClass = '';
    if (i === 0 && isOnlineRoom) {
      badgeText = '👑 Chủ phòng';
      badgeClass = 'is-online';
    } else if (p.remoteClientId) {
      badgeText = isMe ? '🟢 Bạn (Online)' : '🟢 Online';
      badgeClass = 'is-online';
    } else if (p.mode === 'open') {
      badgeText = '🌐 Mở mời';
      badgeClass = 'is-open';
    }

    const showLobbyKick = roomClient.isHost && i > 0;
    const row = document.createElement('div');
    row.className = 'lobby-player-row';
    row.innerHTML = `
      <div class="lp-token ${canEditName ? 'editable' : ''}" data-token-idx="${i}" style="background:${p.color}" title="${canEditName ? 'Nhấn để đổi màu & biểu tượng quân cờ' : p.label}">${renderTokenInner(p.token)}</div>
      <input class="lp-name" type="text" maxlength="16" value="${p.name}" data-idx="${i}" aria-label="Tên người chơi ${i + 1}" ${canEditName ? '' : 'disabled'} />
      <button type="button" class="lp-bot-toggle ${badgeClass}" data-idx="${i}" ${isGuest || i === 0 ? 'disabled' : ''} title="${p.remoteClientId ? 'Người chơi Online' : 'Nhấn để chuyển: Tại máy / Mở mời Online'}">
        ${badgeText}
      </button>
      ${showLobbyKick ? `<button type="button" class="lp-kick-btn" data-kick-idx="${i}" title="Mời người chơi này ra khỏi phòng">🚫 Kick</button>` : ''}
    `;
    list.appendChild(row);
  }

  // Khi đang ở phòng Online và còn chỗ trống -> hiện dòng chờ gọn gàng thay vì hiện tên người giả
  if (isOnlineRoom && joinedCount < lobbyState.playerCount) {
    const waitingRow = document.createElement('div');
    waitingRow.className = 'lobby-player-row';
    waitingRow.style.justifyContent = 'space-between';
    waitingRow.style.opacity = '0.82';
    waitingRow.style.borderStyle = 'dashed';
    waitingRow.innerHTML = `
      <span style="font-size:12px;color:var(--text-muted);font-weight:700;">
        ⏳ Đang chờ người chơi khác tham gia... (${joinedCount}/${lobbyState.playerCount})
      </span>
      ${!isGuest ? `<button type="button" id="btn-add-local-in-room" class="lp-bot-toggle">+ Tại máy</button>` : ''}
    `;
    list.appendChild(waitingRow);

    $('#btn-add-local-in-room')?.addEventListener('click', () => {
      soundEngine.playClick();
      const emptyIdx = lobbyState.players.findIndex((pl, idx) => idx > 0 && idx < lobbyState.playerCount && pl.mode === 'open' && !pl.remoteClientId);
      if (emptyIdx >= 0) {
        lobbyState.players[emptyIdx].mode = 'human';
        lobbyState.players[emptyIdx].isBot = false;
        renderLobbyPlayers();
        syncLobbyToRoom();
      }
    });
  }

  // Cho phép nhấn vào biểu tượng quân cờ ở Sảnh để cá nhân hóa màu & hình
  list.querySelectorAll('.lp-token.editable').forEach((tokEl) => {
    tokEl.addEventListener('click', () => {
      soundEngine.playClick();
      const idx = Number(tokEl.dataset.tokenIdx);
      const slot = lobbyState.players[idx];
      if (!slot) return;
      openTokenCustomizer({
        name: slot.name,
        color: slot.color,
        token: slot.token,
        onSave: ({ color, token }) => {
          slot.color = color;
          slot.token = token;
          renderLobbyPlayers();
          savePersistedState();
          if (roomClient.isGuest) {
            roomClient.customizeToken({ color, token });
          } else if (roomClient.isHost) {
            syncLobbyToRoom();
          }
        },
      });
    });
  });

  let nameSyncTimer = null;
  list.querySelectorAll('.lp-name').forEach((inp) => {
    if (inp.disabled) return;
    inp.addEventListener('input', (e) => {
      const idx = Number(e.target.dataset.idx);
      const val = e.target.value;
      lobbyState.players[idx].name = val.trim() || PLAYER_PRESETS[idx].defaultName;
      clearTimeout(nameSyncTimer);
      nameSyncTimer = setTimeout(() => {
        if (roomClient.isGuest) {
          roomClient.renameSelf(lobbyState.players[idx].name);
        } else {
          syncLobbyToRoom();
        }
      }, 300);
    });
    inp.addEventListener('blur', (e) => {
      const idx = Number(e.target.dataset.idx);
      const clean = e.target.value.trim() || PLAYER_PRESETS[idx].defaultName;
      e.target.value = clean;
      lobbyState.players[idx].name = clean;
      if (roomClient.isGuest) {
        roomClient.renameSelf(clean);
      } else {
        syncLobbyToRoom();
      }
    });
  });

  if (focusedIdx >= 0) {
    const restored = list.querySelector(`.lp-name[data-idx="${focusedIdx}"]`);
    if (restored && !restored.disabled) {
      restored.focus();
      if (cursorPos !== null) {
        try { restored.setSelectionRange(cursorPos, cursorPos); } catch {}
      }
    }
  }

  if (!isGuest) {
    list.querySelectorAll('.lp-kick-btn').forEach((kbtn) => {
      kbtn.addEventListener('click', async () => {
        soundEngine.playClick();
        const idx = Number(kbtn.dataset.kickIdx);
        const slot = lobbyState.players[idx];
        if (!slot) return;
        const kickedName = slot.name;
        const targetCid = slot.remoteClientId;
        slot.remoteClientId = null;
        slot.mode = 'open';
        slot.isBot = false;
        slot.name = PLAYER_PRESETS[idx].defaultName;
        if (targetCid) {
          voiceChat.removePeer(targetCid);
          await roomClient.kickMember(targetCid);
        } else {
          syncLobbyToRoom();
        }
        renderLobbyPlayers();
        renderMultiplayerBar();
        showToast(`🚫 Đã kick ${kickedName} khỏi phòng.`, 'warn');
      });
    });

    list.querySelectorAll('.lp-bot-toggle').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        soundEngine.playClick();
        const idx = Number(e.target.dataset.idx);
        const slot = lobbyState.players[idx];

        // Nếu đang có người online chiếm chỗ -> nhấn để mời ra & mở lại slot
        if (slot.remoteClientId) {
          slot.remoteClientId = null;
          slot.mode = 'open';
          slot.isBot = false;
          slot.name = PLAYER_PRESETS[idx].defaultName;
          renderLobbyPlayers();
          renderMultiplayerBar();
          syncLobbyToRoom();
          return;
        }

        // Chuyển đổi 2 chế độ: Người tại máy <-> Mở mời Online (không dùng Bot AI)
        const nextMode = slot.mode === 'open' ? 'human' : 'open';
        slot.mode = nextMode;
        slot.isBot = false;

        // Nếu chuyển sang Mở mời mà chưa tạo phòng thì tự động mở tất cả slot khác & tạo phòng luôn!
        if (nextMode === 'open' && !roomClient.isActive) {
          for (let j = 1; j < lobbyState.players.length; j++) {
            lobbyState.players[j].mode = 'open';
            lobbyState.players[j].isBot = false;
            lobbyState.players[j].remoteClientId = null;
          }
          try {
            await roomClient.createRoom(lobbyState, lobbyState.players[0].name);
            showToast(`🌐 Đã tự động mở phòng ${roomClient.code} để người khác tham gia!`, 'special');
          } catch (err) {
            showToast(err.message, 'danger');
          }
        }

        renderLobbyPlayers();
        renderMultiplayerBar();
        syncLobbyToRoom();
      });
    });
  }

  renderMultiplayerBar();
}

function setupLobbyEvents() {
  $$('#lobby-season-picker .season-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (roomClient.isGuest) return;
      soundEngine.playClick();
      applySeason(btn.dataset.season);
      syncLobbyToRoom();
    });
  });

  $$('#ingame-season-bar .qs-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.playClick();
      applySeason(btn.dataset.season);
      if (roomClient.isHost) {
        roomClient.sendState('fx', { kind: 'season', season: btn.dataset.season });
      }
    });
  });

  $$('#dice-count-picker .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (roomClient.isGuest) return;
      soundEngine.playClick();
      lobbyState.diceCount = Number(btn.dataset.val);
      $$('#dice-count-picker .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      syncLobbyToRoom();
    });
  });

  $('#player-minus').addEventListener('click', () => {
    if (roomClient.isGuest) return;
    soundEngine.playClick();
    if (lobbyState.playerCount > 3) {
      lobbyState.playerCount--;
      renderLobbyPlayers();
      syncLobbyToRoom();
    }
  });

  $('#player-plus').addEventListener('click', () => {
    if (roomClient.isGuest) return;
    soundEngine.playClick();
    if (lobbyState.playerCount < 10) {
      const newIdx = lobbyState.playerCount;
      lobbyState.playerCount++;
      if (roomClient.isHost && !lobbyState.players[newIdx].remoteClientId) {
        lobbyState.players[newIdx].mode = 'open';
        lobbyState.players[newIdx].isBot = false;
      }
      renderLobbyPlayers();
      syncLobbyToRoom();
    }
  });

  $$('#afk-picker .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (roomClient.isGuest) return;
      soundEngine.playClick();
      lobbyState.afkSeconds = Number(btn.dataset.val);
      $$('#afk-picker .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      syncLobbyToRoom();
    });
  });

  $$('#endmode-picker .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (roomClient.isGuest) return;
      soundEngine.playClick();
      const v = btn.dataset.val;
      if (v === 'survival') {
        lobbyState.endMode = 'survival';
      } else {
        lobbyState.endMode = 'timed';
        lobbyState.timeLimitMinutes = Number(v);
      }
      $$('#endmode-picker .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      syncLobbyToRoom();
    });
  });

  // ===== SỰ KIỆN PHÒNG CHƠI ONLINE / LAN =====
  $('#btn-create-room')?.addEventListener('click', async () => {
    soundEngine.playClick();
    // Khi tạo phòng Online: chỉ giữ Chủ phòng ở vị trí 0, toàn bộ vị trí còn lại để trống chờ người khác tham gia
    for (let i = 1; i < lobbyState.players.length; i++) {
      lobbyState.players[i].mode = 'open';
      lobbyState.players[i].isBot = false;
      lobbyState.players[i].remoteClientId = null;
    }
    try {
      await roomClient.createRoom(lobbyState, lobbyState.players[0].name);
      showToast(`🌐 Đã tạo phòng ${roomClient.code}! Đang chờ người chơi khác tham gia.`, 'special');
      renderLobbyPlayers();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  const extractRoomCode = (raw) => {
    const text = String(raw || '').trim();
    if (!text) return '';
    // Nếu người dùng dán nguyên đường link có ?room=XXXXXX -> tự tách lấy mã phòng
    const urlMatch = text.match(/[?&]room=([A-Za-z0-9]{4,8})/i);
    if (urlMatch) return urlMatch[1].toUpperCase();
    // Lọc bỏ khoảng trắng & ký tự thừa
    return text.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8);
  };

  const triggerJoinRoom = async () => {
    soundEngine.playClick();
    const errBox = $('#mp-join-error');
    const showJoinErr = (msg) => {
      if (errBox) {
        errBox.textContent = msg;
        errBox.style.display = msg ? 'block' : 'none';
      }
      if (msg) showToast(msg, 'danger');
    };

    const rawCode = $('#join-code-input')?.value || '';
    const code = extractRoomCode(rawCode);
    if ($('#join-code-input') && code) $('#join-code-input').value = code;

    const name = $('#join-name-input')?.value.trim() || 'Người chơi';
    if (!code || code.length < 4) {
      showJoinErr('Vui lòng nhập Mã phòng hợp lệ (6 ký tự, ví dụ: ABC123)!');
      return;
    }
    showJoinErr('');
    try {
      const res = await roomClient.joinRoom(code, name);
      applyRemoteLobby(res.room.lobby);
      if (res.isHost && res.engineState) {
        restoreHostEngineState(res.engineState, res.snapshot?.season || lobbyState.season);
        showToast(`👑 Chủ phòng đã vào lại phòng ${roomClient.code} và tiếp tục ván đấu!`, 'special');
      } else if (res.reconnected && res.snapshot) {
        enterRemoteGameFromSnapshot(res.snapshot);
        showToast(`🟢 Đã kết nối lại phòng ${roomClient.code} và tiếp tục ván đấu!`, 'special');
      } else {
        showToast(`🟢 Đã tham gia phòng ${roomClient.code} (vị trí #${res.slotIndex + 1})!`, 'good');
        renderLobbyPlayers();
      }
    } catch (err) {
      showJoinErr(err.message || 'Không thể tham gia phòng.');
    }
  };

  $('#btn-join-room')?.addEventListener('click', triggerJoinRoom);
  $('#join-code-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') triggerJoinRoom();
  });
  $('#join-name-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') triggerJoinRoom();
  });

  $('#btn-copy-invite')?.addEventListener('click', async () => {
    soundEngine.playClick();
    const url = roomClient.getInviteUrl();
    try {
      await navigator.clipboard.writeText(url);
      showToast(`📋 Đã copy link mời: ${url}`, 'good');
    } catch {
      showToast(`Link mời: ${url}`, 'info');
    }
  });

  const closeRoomExplicitly = async () => {
    voiceChat.disconnectAllPeers();
    stopTimers();
    await roomClient.leaveRoom({ explicitClose: true });
    roomClient.clearSavedSession();
    engine = null;
    remoteSnapshot = null;
    persistedLogs = [];
    lobbyState.players.forEach((p) => {
      p.remoteClientId = null;
      p.mode = 'human';
      p.isBot = false;
    });
    $('#game-screen').classList.remove('active');
    $('#lobby-screen').classList.add('active');
    renderLobbyPlayers();
    savePersistedState(true);
    showToast('🚪 Đã đóng phòng thành công.', 'info');
  };

  $('#btn-leave-room')?.addEventListener('click', async () => {
    soundEngine.playClick();
    if (roomClient.isHost) {
      openModal(`
        <div class="modal-title">🚪 Đóng phòng ${roomClient.code}?</div>
        <div class="modal-sub">
          Phòng chỉ bị đóng khi bạn xác nhận. Toàn bộ thành viên trong phòng sẽ rời khỏi phòng này.
        </div>
        <div class="modal-actions">
          <button type="button" id="cr-cancel" class="btn btn-ghost">Hủy</button>
          <button type="button" id="cr-ok" class="btn btn-danger">🚪 Đóng phòng</button>
        </div>
      `);
      $('#cr-cancel').addEventListener('click', () => { soundEngine.playClick(); closeModal(); });
      $('#cr-ok').addEventListener('click', async () => {
        soundEngine.playClick();
        closeModal();
        await closeRoomExplicitly();
      });
      return;
    }
    voiceChat.disconnectAllPeers();
    await roomClient.leaveRoom({ explicitClose: false });
    roomClient.clearSavedSession();
    lobbyState.players.forEach((p) => {
      p.remoteClientId = null;
      p.mode = 'human';
      p.isBot = false;
    });
    renderLobbyPlayers();
    savePersistedState(true);
    showToast('Đã rời phòng Online.', 'info');
  });

  setupRoomRealtimeHandlers();

  // Danh sách phòng đang mở trên cùng server (tự làm mới mỗi 6 giây ở Lobby để 2 máy thấy nhau ngay)
  const refreshOpenRooms = async () => {
    const box = $('#mp-open-rooms');
    if (!box || roomClient.isActive || !$('#lobby-screen')?.classList.contains('active')) return;
    try {
      const res = await fetch('/api/rooms', { cache: 'no-store' });
      if (!res.ok) return;
      const { rooms } = await res.json();
      if (!Array.isArray(rooms) || rooms.length === 0) {
        box.innerHTML = '';
        return;
      }
      box.innerHTML = rooms
        .map(
          (r) => `
          <button type="button" class="lp-bot-toggle is-open quick-join-room" data-code="${r.code}" title="Bấm để vào phòng ${r.code}">
            🟢 Phòng <b>${r.code}</b> • ${r.hostName} (${r.joined}/${r.max})
          </button>
        `
        )
        .join('');
      box.querySelectorAll('.quick-join-room').forEach((b) => {
        b.addEventListener('click', () => {
          if ($('#join-code-input')) $('#join-code-input').value = b.dataset.code;
          triggerJoinRoom();
        });
      });
    } catch {
      // ignore network blips
    }
  };
  refreshOpenRooms();
  setInterval(refreshOpenRooms, 6000);

  // Heartbeat mỗi 25s cho Chủ phòng: nếu Render vừa restart thì tự khôi phục đúng mã phòng cũ
  setInterval(() => {
    if (roomClient.isHost && $('#lobby-screen')?.classList.contains('active')) {
      roomClient.updateLobby(lobbyState);
    }
  }, 25000);

  // Kênh đồng bộ dự phòng cho Khách (mỗi 1.8s + ngay khi quay lại tab / có mạng lại) -> CHỐNG ĐƠ 100%!
  const syncGuestNow = async () => {
    if (!roomClient.isGuest || !roomClient.isActive) return;
    const data = await roomClient.fetchSync(lastAppliedSeq, lastAppliedMatchId);
    if (!data) return;
    if (data.changed && data.snapshot) {
      enterRemoteGameFromSnapshot(data.snapshot);
    } else if (data.room && !data.started && $('#lobby-screen')?.classList.contains('active')) {
      applyRemoteLobby(data.room.lobby);
      renderLobbyPlayers();
    }
  };
  setInterval(syncGuestNow, 1800);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncGuestNow();
  });
  window.addEventListener('online', syncGuestNow);

  // Nếu mở từ link mời ?room=XXXXXX -> hiện ngay hộp thoại vào phòng 1 chạm giữa màn hình!
  const urlRoom = new URLSearchParams(window.location.search).get('room');
  if (urlRoom) {
    const cleanCode = extractRoomCode(urlRoom);
    const inp = $('#join-code-input');
    if (inp) inp.value = cleanCode;
    const saved = roomClient._getSavedSession(cleanCode);
    const defaultGuestName = saved?.name || '';
    if (defaultGuestName && $('#join-name-input')) {
      $('#join-name-input').value = defaultGuestName;
    }
    if (cleanCode.length >= 4) {
      openModal(`
        <div class="modal-title">🔑 Bạn được mời vào phòng ${cleanCode}</div>
        <div class="modal-sub">Nhập tên của bạn rồi bấm <b>Vào phòng ngay</b> để tham gia cùng mọi người!</div>
        <div style="margin:12px 0;">
          <input id="modal-invite-name" class="mp-input" style="width:100%;padding:11px 12px;font-size:14px;" type="text" maxlength="16" placeholder="Nhập tên của bạn..." value="${defaultGuestName}" />
        </div>
        <div class="modal-actions">
          <button type="button" id="mi-cancel" class="btn btn-ghost">Để sau</button>
          <button type="button" id="mi-join" class="btn btn-success">🚀 Vào phòng ngay</button>
        </div>
      `);
      const nameField = $('#modal-invite-name');
      setTimeout(() => nameField?.focus(), 80);
      const doJoinFromModal = () => {
        const nm = nameField?.value.trim() || 'Người chơi';
        if ($('#join-name-input')) $('#join-name-input').value = nm;
        if ($('#join-code-input')) $('#join-code-input').value = cleanCode;
        closeModal();
        triggerJoinRoom();
      };
      $('#mi-cancel')?.addEventListener('click', () => { soundEngine.playClick(); closeModal(); });
      $('#mi-join')?.addEventListener('click', doJoinFromModal);
      nameField?.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoinFromModal(); });
    }
  }

  const syncAudioButtons = () => {
    $('#lobby-bgm-toggle').classList.toggle('active', soundEngine.bgmEnabled);
    $('#lobby-bgm-toggle').textContent = `🎵 Nhạc nền: ${soundEngine.bgmEnabled ? 'Bật' : 'Tắt'}`;
    $('#lobby-sfx-toggle').classList.toggle('active', soundEngine.sfxEnabled);
    $('#lobby-sfx-toggle').textContent = `🔊 SFX: ${soundEngine.sfxEnabled ? 'Bật' : 'Tắt'}`;
    $('#btn-bgm-toggle').classList.toggle('active', soundEngine.bgmEnabled);
    $('#btn-sfx-toggle').classList.toggle('active', soundEngine.sfxEnabled);
  };

  $('#lobby-bgm-toggle').addEventListener('click', () => {
    soundEngine.setBGMEnabled(!soundEngine.bgmEnabled);
    soundEngine.playClick();
    syncAudioButtons();
  });
  $('#lobby-sfx-toggle').addEventListener('click', () => {
    soundEngine.setSFXEnabled(!soundEngine.sfxEnabled);
    soundEngine.playClick();
    syncAudioButtons();
  });
  $('#btn-bgm-toggle').addEventListener('click', () => {
    soundEngine.setBGMEnabled(!soundEngine.bgmEnabled);
    soundEngine.playClick();
    syncAudioButtons();
  });
  $('#btn-sfx-toggle').addEventListener('click', () => {
    soundEngine.setSFXEnabled(!soundEngine.sfxEnabled);
    soundEngine.playClick();
    syncAudioButtons();
  });

  const toggleFullscreen = async () => {
    soundEngine.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Trình duyệt không hỗ trợ hoặc đã chặn chế độ toàn màn hình.', 'warn');
    }
  };

  const syncFullscreenButtons = () => {
    const isFS = Boolean(document.fullscreenElement);
    const label = isFS ? '🗗 Thoát toàn màn hình' : '⛶ Toàn màn hình';
    const lobbyBtn = $('#lobby-fullscreen-btn');
    const gameBtn = $('#btn-fullscreen');
    if (lobbyBtn) {
      lobbyBtn.textContent = label;
      lobbyBtn.classList.toggle('active', isFS);
    }
    if (gameBtn) {
      gameBtn.textContent = isFS ? '🗗 Thoát' : '⛶ Toàn màn hình';
      gameBtn.classList.toggle('active', isFS);
    }
  };

  $('#lobby-fullscreen-btn')?.addEventListener('click', toggleFullscreen);
  $('#btn-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenButtons);

  // ===== PWA: ĐĂNG KÝ SERVICE WORKER & NÚT CÀI APP 1 CHẠM =====
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  let deferredInstallPrompt = null;
  const installBtn = $('#lobby-install-pwa');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn?.classList.remove('hidden');
  });
  installBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    soundEngine.playClick();
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
    if (outcome === 'accepted') {
      showToast('🎉 Đã cài đặt Cờ Tỷ Phú Việt Nam ra màn hình máy tính!', 'special');
    }
  });
  window.addEventListener('appinstalled', () => {
    installBtn?.classList.add('hidden');
  });

  let boardZoomLevel = 0; // 0: 100%, 1: 130%, 2: 160%
  const zoomScales = [1, 1.3, 1.6];
  const zoomLabels = ['🔍 100%', '🔍 130%', '🔍 160%'];
  $('#btn-zoom-board')?.addEventListener('click', () => {
    soundEngine.playClick();
    boardZoomLevel = (boardZoomLevel + 1) % zoomScales.length;
    const scale = zoomScales[boardZoomLevel];
    const stage = $('.board-stage');
    const wrap = $('#board-wrapper');
    if (wrap) {
      wrap.style.setProperty('--board-zoom', String(scale));
      wrap.classList.toggle('is-zoomed', scale > 1);
    }
    if (stage) {
      stage.classList.toggle('zoom-scroll', scale > 1);
    }
    const btn = $('#btn-zoom-board');
    if (btn) {
      btn.textContent = zoomLabels[boardZoomLevel];
      btn.classList.toggle('active', scale > 1);
    }
  });

  $('#btn-toggle-3d').addEventListener('click', () => {
    soundEngine.playClick();
    const wrap = $('#board-wrapper');
    wrap.classList.toggle('is-3d');
    $('#btn-toggle-3d').classList.toggle('active', wrap.classList.contains('is-3d'));
  });

  $('#btn-rules').addEventListener('click', () => {
    soundEngine.playClick();
    showRulesModal();
  });

  $('#btn-back-lobby').addEventListener('click', async () => {
    soundEngine.playClick();
    if (roomClient.isHost) {
      openModal(`
        <div class="modal-title">🚪 Đóng phòng ${roomClient.code}?</div>
        <div class="modal-sub">
          Bạn đang là <b>Chủ phòng</b>. Bạn muốn đóng hẳn phòng này cho tất cả mọi người không?<br/>
          <i>(Nếu chỉ muốn tải lại trang, hãy bấm F5 — phòng và ván đấu sẽ được giữ nguyên!)</i>
        </div>
        <div class="modal-actions">
          <button type="button" id="bl-cancel" class="btn btn-ghost">Tiếp tục chơi</button>
          <button type="button" id="bl-close" class="btn btn-danger">🚪 Đóng hẳn phòng</button>
        </div>
      `);
      $('#bl-cancel').addEventListener('click', () => { soundEngine.playClick(); closeModal(); });
      $('#bl-close').addEventListener('click', async () => {
        soundEngine.playClick();
        closeModal();
        await closeRoomExplicitly();
      });
      return;
    }
    stopTimers();
    voiceChat.disconnectAllPeers();
    if (roomClient.isActive) {
      await roomClient.leaveRoom({ explicitClose: false });
    }
    engine = null;
    remoteSnapshot = null;
    persistedLogs = [];
    $('#game-screen').classList.remove('active');
    $('#lobby-screen').classList.add('active');
    renderLobbyPlayers();
    savePersistedState(true);
  });

  $('#btn-start-game').addEventListener('click', () => {
    if (roomClient.isGuest) return;
    soundEngine.playClick();
    startNewMatch();
  });
}

// ==================== KHỞI TẠO BÀN CỜ 56 Ô ====================
function buildBoardDOM() {
  const board = $('#game-board');
  // Xóa các ô cũ nếu chơi lại, giữ nguyên .board-center
  board.querySelectorAll('.tile').forEach((el) => el.remove());

  BOARD_TILES.forEach((tile) => {
    const pos = getTileGridPos(tile.id);
    const el = document.createElement('div');
    el.className = `tile ${pos.side === 'corner' ? 'corner' : `side-${pos.side}`} type-${tile.type}`;
    el.dataset.tileId = tile.id;
    el.style.gridRow = pos.row;
    el.style.gridColumn = pos.col;

    const priceText = tile.price
      ? fmt(tile.price)
      : tile.amount
      ? `-${fmt(tile.amount)}`
      : tile.subtitle || '';

    const isHorizontalSide = pos.side === 'left' || pos.side === 'right';
    const isCorner = pos.side === 'corner';
    const groupColor = tile.group ? COLOR_GROUPS[tile.group].hex : null;

    if (isCorner) {
      el.innerHTML = `
        <div class="tile-icon">${tile.icon || ''}</div>
        <div class="tile-name">${tile.shortName}</div>
        ${priceText ? `<div class="tile-price">${priceText}</div>` : ''}
        <div class="tile-tokens" data-tokens="${tile.id}"></div>
      `;
    } else if (isHorizontalSide) {
      // Cạnh trái & phải: bố cục ngang tối ưu chiều cao để chữ & giá luôn hiện rõ 100%
      el.innerHTML = `
        <div class="tile-h-wrap">
          <div class="tile-h-top">
            <div class="tile-h-header ${groupColor ? 'has-group' : ''}" style="${groupColor ? `background:${groupColor}` : ''}">
              <span class="tile-buildings" data-buildings="${tile.id}"></span>
            </div>
          </div>
          <div class="tile-h-body">
            <span class="tile-icon">${tile.icon || ''}</span>
            <div class="tile-text-group">
              <div class="tile-name" title="${tile.name}">${tile.shortName}</div>
              ${priceText ? `<div class="tile-price">${priceText}</div>` : ''}
            </div>
          </div>
          <div class="tile-owner-bar" data-owner-bar="${tile.id}"></div>
        </div>
        <div class="tile-tokens" data-tokens="${tile.id}"></div>
      `;
    } else {
      // Cạnh trên & dưới: chuẩn mẫu ảnh 2 — Dải màu bộ màu & nhà ở trên -> Icon + Tên + Giá ở giữa -> Màu chủ sở hữu ở dưới
      el.innerHTML = `
        <div class="tile-v-wrap">
          <div class="tile-v-header ${groupColor ? 'has-group' : ''}" style="${groupColor ? `background:${groupColor}` : ''}">
            <span class="tile-buildings" data-buildings="${tile.id}"></span>
          </div>
          <div class="tile-v-body">
            <span class="tile-icon">${tile.icon || ''}</span>
            <div class="tile-name" title="${tile.name}">${tile.shortName}</div>
            ${priceText ? `<div class="tile-price">${priceText}</div>` : ''}
          </div>
          <div class="tile-owner-bar" data-owner-bar="${tile.id}"></div>
        </div>
        <div class="tile-tokens" data-tokens="${tile.id}"></div>
      `;
    }

    el.addEventListener('click', () => {
      soundEngine.playClick();
      selectTile(tile.id);
    });

    board.appendChild(el);
  });
}

function selectTile(tileId) {
  selectedTileId = tileId;
  $$('#game-board .tile').forEach((el) =>
    el.classList.toggle('selected', Number(el.dataset.tileId) === tileId)
  );
  renderInspector(tileId);
}

// ==================== ĐỒNG BỘ MULTIPLAYER (HOST <-> GUEST) ====================
function applyRemoteLobby(remoteLobby) {
  if (!remoteLobby) return;
  lobbyState.season = remoteLobby.season || lobbyState.season;
  lobbyState.diceCount = remoteLobby.diceCount || lobbyState.diceCount;
  lobbyState.playerCount = remoteLobby.playerCount || lobbyState.playerCount;
  lobbyState.afkSeconds = remoteLobby.afkSeconds ?? lobbyState.afkSeconds;
  lobbyState.endMode = remoteLobby.endMode || lobbyState.endMode;
  lobbyState.timeLimitMinutes = remoteLobby.timeLimitMinutes || lobbyState.timeLimitMinutes;
  if (Array.isArray(remoteLobby.players)) {
    lobbyState.players = remoteLobby.players.map((p, idx) => ({
      ...PLAYER_PRESETS[idx],
      ...p,
    }));
  }
  applySeason(lobbyState.season);
  $$('#dice-count-picker .seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.val) === lobbyState.diceCount));
  $$('#afk-picker .seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.val) === lobbyState.afkSeconds));
  $$('#endmode-picker .seg-btn').forEach((b) => {
    const val = b.dataset.val;
    const active = lobbyState.endMode === 'survival' ? val === 'survival' : Number(val) === lobbyState.timeLimitMinutes;
    b.classList.toggle('active', active);
  });
}

function buildSnapshotFromEngine() {
  if (!engine) return null;
  snapshotSeq += 1;
  return {
    seq: snapshotSeq,
    season: lobbyState.season,
    diceCount: engine.config.diceCount,
    turnNumber: engine.turnNumber,
    currentPlayerIndex: engine.currentPlayerIndex,
    phase: engine.phase,
    isBusy: engine.isBusy,
    gameOver: engine.gameOver,
    startTime: engine.startTime,
    lastDiceValues: [...engine.lastDiceValues],
    lastDiceSpecial: lastDiceWasSpecial,
    lastDiceRollId,
    tradeoffLocked: engine.tradeoffLocked,
    tradeoffProgress: engine.getTradeoffResetProgress(),
    khivanCount: engine.khivanDeck.length,
    cohoiCount: engine.cohoiDeck.length,
    logs: engine.logs.slice(0, 100),
    players: engine.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      token: p.token,
      isBot: p.isBot,
      remoteClientId: p.remoteClientId,
      money: p.money,
      pos: p.pos,
      laps: p.laps,
      inJail: p.inJail,
      jailTurns: p.jailTurns,
      jailFreeCardsCount: p.jailFreeCards.length,
      bankrupt: p.bankrupt,
    })),
    tileStates: engine.tileStates.map((st) => ({ ...st })),
  };
}

let serverSnapshotTimer = null;

function getExpectedRemotePeerCount() {
  if (!engine) return Math.max(0, lobbyState.players.filter((p) => p.remoteClientId).length);
  return engine.players.filter((p) => p.remoteClientId && !p.bankrupt).length;
}

// Gửi sự kiện từ Chủ phòng -> Khách: ƯU TIÊN P2P TRỰC TIẾP (15-30ms), chỉ dùng HTTP khi cần dự phòng
function sendHostEvent(event, payload, { targetClientId = null, forceHttp = false } = {}) {
  if (!roomClient.isHost) return;
  if (targetClientId) {
    const sent = voiceChat.sendP2PTo(targetClientId, { event, payload });
    if (!sent || forceHttp) {
      roomClient.sendState(event, payload);
    }
    return;
  }
  const sentCount = voiceChat.broadcastP2P({ event, payload });
  const needHttpFallback = forceHttp || sentCount < getExpectedRemotePeerCount();
  if (needHttpFallback) {
    roomClient.sendState(event, payload);
  }
}

// Gửi hành động từ Khách -> Chủ phòng: ƯU TIÊN P2P TRỰC TIẾP (15-30ms), tự fallback HTTP nếu P2P chưa mở
function sendClientActionFast(action, data = {}) {
  if (!roomClient.isActive) return;
  if (roomClient.hostClientId && voiceChat.sendP2PTo(roomClient.hostClientId, {
    event: 'client_action',
    payload: {
      clientId: roomClient.clientId,
      slotIndex: roomClient.slotIndex,
      action,
      data,
    },
  })) {
    return;
  }
  roomClient.sendAction(action, data);
}

function broadcastSnapshot(immediateHttp = false) {
  if (!roomClient.isHost || !engine) return;
  const snap = buildSnapshotFromEngine();
  // 1. Bắn ngay qua P2P DataChannel tới mọi máy (0 lag, siêu mượt từng bước nhảy!)
  const sentP2P = voiceChat.broadcastP2P({ event: 'snapshot', payload: snap });

  // 2. Lưu backup lên server Render (throttle 550ms để không nghẽn HTTP khi quân cờ đi 10 bước liên tiếp)
  const syncHttp = () => {
    if (roomClient.isHost && engine) {
      roomClient.sendState('snapshot', snap, engine.exportState());
    }
  };
  if (immediateHttp || sentP2P < getExpectedRemotePeerCount()) {
    clearTimeout(serverSnapshotTimer);
    syncHttp();
  } else {
    clearTimeout(serverSnapshotTimer);
    serverSnapshotTimer = setTimeout(syncHttp, 550);
  }
}

function restoreHostEngineState(engineState, seasonName) {
  if (!engineState) return;
  $('#lobby-screen').classList.remove('active');
  $('#game-screen').classList.add('active');
  applySeason(seasonName || lobbyState.season);
  buildBoardDOM();
  dice3D.setCount(engineState.config?.diceCount || lobbyState.diceCount);

  engine = new GameEngine(engineState.config, createEngineHooks());
  engine.importState(engineState);

  renderFullLogs(engine.logs);
  startMatchClock();
  selectTile(selectedTileId || 0);
  renderAll();
  broadcastSnapshot();
  if (!engine.gameOver) {
    handleTurnStart(engine.currentPlayer);
  }
  savePersistedState(true);
}

function enterRemoteGameFromSnapshot(snap) {
  if (!snap) return;
  // Nếu bắt đầu ván mới hoặc Chủ phòng vừa tạo lại phiên -> reset seq để không bao giờ bị chặn cập nhật!
  const snapMatchId = Number(snap.startTime || 0);
  if (snapMatchId && lastAppliedMatchId && snapMatchId !== lastAppliedMatchId) {
    lastAppliedSeq = 0;
    lastShownDiceRollId = 0;
    persistedLogs = [];
  }
  if (snapMatchId) lastAppliedMatchId = snapMatchId;

  // Chống gói cũ đến trễ ghi đè trạng thái mới trong cùng 1 ván
  if (snap.seq && snap.seq < lastAppliedSeq) return;
  if (snap.seq) lastAppliedSeq = snap.seq;

  remoteSnapshot = snap;
  const justEntered = !$('#game-screen').classList.contains('active');
  if (justEntered) {
    $('#lobby-screen').classList.remove('active');
    $('#game-screen').classList.add('active');
    applySeason(snap.season || lobbyState.season);
    buildBoardDOM();
    dice3D.setCount(snap.diceCount || 2);
    selectTile(selectedTileId || 0);
  } else if (snap.season && snap.season !== lobbyState.season) {
    applySeason(snap.season);
  }

  // Nếu SSE lỡ mất gói diceRoll -> đồng bộ lại kết quả xúc xắc 3D ngay từ snapshot
  if (snap.lastDiceRollId && snap.lastDiceRollId > lastShownDiceRollId && Array.isArray(snap.lastDiceValues)) {
    lastShownDiceRollId = snap.lastDiceRollId;
    const vals = snap.lastDiceValues;
    const sum = vals.reduce((a, b) => a + b, 0);
    dice3D.rollTo(vals, Boolean(snap.lastDiceSpecial));
    $('#dice-result-label').textContent = snap.lastDiceSpecial
      ? `⭐ ${vals.join(' + ')} = ${sum} (TỔ HỢP ĐẶC BIỆT!)`
      : `🎲 Tổng điểm: ${vals.join(' + ')} = ${sum}`;
  }

  // Đồng bộ đầy đủ nhật ký nếu có dòng mới chưa nhận qua SSE
  if (Array.isArray(snap.logs) && snap.logs.length > 0) {
    const newestRemoteId = snap.logs[0]?.id;
    const newestLocalId = persistedLogs[0]?.id;
    if (justEntered || newestRemoteId !== newestLocalId || persistedLogs.length < snap.logs.length) {
      renderFullLogs(snap.logs);
    }
  }

  renderAll();
  savePersistedState();
}

function askRemotePrompt(player, kind, payload, fallbackValue, timeoutMs = 0) {
  return new Promise((resolve) => {
    const promptId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let timer = null;
    const finish = (val) => {
      if (timer) clearTimeout(timer);
      if (!pendingPrompts.has(promptId)) return;
      pendingPrompts.delete(promptId);
      resolve(val);
    };

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        sendHostEvent('prompt_close', { promptId, targetClientId: player.remoteClientId }, { targetClientId: player.remoteClientId });
        finish(fallbackValue);
      }, timeoutMs);
    }

    pendingPrompts.set(promptId, { resolve: finish, targetClientId: player.remoteClientId, fallbackValue });
    showToast(`⏳ Đang chờ ${player.name} (Online) quyết định...`, 'info');
    sendHostEvent('prompt', {
      promptId,
      targetClientId: player.remoteClientId,
      kind,
      payload,
    }, { targetClientId: player.remoteClientId });
  });
}

function setupRoomRealtimeHandlers() {
  roomClient.on('connected', ({ room, snapshot }) => {
    if (room?.members) {
      voiceChat.syncPeers(room.members.map((m) => m.clientId));
    }
    if (roomClient.isGuest && snapshot) {
      enterRemoteGameFromSnapshot(snapshot);
    }
  });

  roomClient.on('room_update', ({ room }) => {
    if (!room) return;
    applyRemoteLobby(room.lobby);
    renderLobbyPlayers();
    if (room.members) {
      voiceChat.syncPeers(room.members.map((m) => m.clientId));
    }
  });

  roomClient.on('rtc_signal', ({ fromClientId, signal }) => {
    voiceChat.handleSignal(fromClientId, signal);
  });

  roomClient.on('room_closed', ({ reason }) => {
    showToast(reason || 'Phòng đã đóng.', 'warn');
    voiceChat.disconnectAllPeers();
    roomClient.disconnect();
    stopTimers();
    engine = null;
    remoteSnapshot = null;
    persistedLogs = [];
    $('#game-screen').classList.remove('active');
    $('#lobby-screen').classList.add('active');
    renderLobbyPlayers();
    savePersistedState(true);
  });

  roomClient.on('kicked', ({ reason }) => {
    showToast(`🚫 ${reason || 'Bạn đã bị Chủ phòng mời ra khỏi phòng.'}`, 'danger');
    voiceChat.disconnectAllPeers();
    roomClient.clearSavedSession();
    roomClient.disconnect();
    stopTimers();
    engine = null;
    remoteSnapshot = null;
    closeModal();
    $('#game-screen').classList.remove('active');
    $('#lobby-screen').classList.add('active');
    renderLobbyPlayers();
  });

  // Giữ khóa chặt người chơi trong phòng: không tự bật Bot cướp lượt hay đánh văng khi mạng chập chờn
  roomClient.on('member_disconnected', () => {});

  // Khi người chơi kết nối lại (ví dụ sau khi F5 hoặc mở lại link mời) -> phát lại snapshot mới nhất ngay
  roomClient.on('member_reconnected', ({ clientId, slotIndex, name }) => {
    showToast(`🟢 ${name || 'Người chơi'} đã đồng bộ lại ván đấu!`, 'good');
    if (roomClient.isHost && engine) {
      const p = engine.players.find((pl) => pl.remoteClientId === clientId) || engine.players[slotIndex];
      if (p) {
        p.isBot = false;
        p.remoteClientId = clientId;
      }
      broadcastSnapshot(true);
      renderAll();
    }
  });

  roomClient.on('host_disconnected', ({ name }) => {
    if (roomClient.isGuest) {
      showToast(`🟡 Chủ phòng ${name || ''} tạm mất kết nối — phòng vẫn giữ nguyên, chờ chủ phòng quay lại!`, 'warn');
    }
  });

  roomClient.on('host_reconnected', ({ name }) => {
    if (roomClient.isGuest) {
      showToast(`🟢 Chủ phòng ${name || ''} đã quay lại — tiếp tục ván đấu!`, 'good');
    }
  });

  roomClient.on('member_left', ({ clientId, name }) => {
    showToast(`⚠️ ${name || 'Người chơi'} đã rời phòng.`, 'warn');
    voiceChat.removePeer(clientId);
  });

  // Guest nhận snapshot bàn cờ từ Host
  roomClient.on('snapshot', (snap) => {
    if (!roomClient.isGuest || !snap) return;
    enterRemoteGameFromSnapshot(snap);
  });

  roomClient.on('prompt_close', ({ targetClientId }) => {
    if (roomClient.isGuest && targetClientId === roomClient.clientId) {
      closeModal();
    }
  });

// Xử lý gói tin đến trực tiếp qua P2P WebRTC DataChannel (dùng chung logic với SSE)
function handleIncomingP2PMessage(peerId, msg) {
  if (!msg || !msg.event) return;
  const { event, payload } = msg;
  if (event === 'snapshot' && roomClient.isGuest) {
    enterRemoteGameFromSnapshot(payload);
  } else if (event === 'fx' && roomClient.isGuest) {
    handleGuestFxEvent(payload);
  } else if (event === 'prompt' && roomClient.isGuest) {
    handleGuestPromptEvent(payload);
  } else if (event === 'prompt_close' && roomClient.isGuest) {
    if (payload?.targetClientId === roomClient.clientId) closeModal();
  } else if (event === 'game_over' && roomClient.isGuest) {
    showGameOverModal(payload.rankings, payload.mode);
  } else if (event === 'client_action' && roomClient.isHost) {
    handleHostClientAction(payload);
  }
}

async function handleGuestFxEvent(fx) {
  if (!roomClient.isGuest || !fx) return;
  if (fx.kind === 'season') applySeason(fx.season);
  if (fx.kind === 'sound') playSoundHook(fx.name, fx.arg);
  if (fx.kind === 'toast') showToast(fx.msg, fx.type);
  if (fx.kind === 'log') appendLog(fx.entry);
  if (fx.kind === 'money') spawnFloatingMoney(fx.delta);
  if (fx.kind === 'celebrate') weatherFX.spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.45, fx.type, 34);
  if (fx.kind === 'diceRoll') {
    if (fx.rollId && fx.rollId <= lastShownDiceRollId) return;
    if (fx.rollId) lastShownDiceRollId = fx.rollId;
    $('#dice-result-label').textContent = 'Đang tung xúc xắc...';
    await dice3D.rollTo(fx.values, fx.special);
    const sum = fx.values.reduce((a, b) => a + b, 0);
    $('#dice-result-label').textContent = fx.special
      ? `⭐ ${fx.values.join(' + ')} = ${sum} (TỔ HỢP ĐẶC BIỆT!)`
      : `🎲 Tổng điểm: ${fx.values.join(' + ')} = ${sum}`;
  }
  if (fx.kind === 'card') {
    showCardModal(fx.player, fx.card);
  }
}

async function handleGuestPromptEvent({ promptId, targetClientId, kind, payload }) {
  if (!roomClient.isGuest || targetClientId !== roomClient.clientId) return;
  let value = null;
  if (kind === 'buy') {
    value = await showBuyPropertyModal(payload.player, payload.tile);
  } else if (kind === 'build') {
    value = await showBuildModal(payload.player, payload.tile, payload.st, payload.maxCanBuild);
  } else if (kind === 'tradeoff') {
    value = await showTradeoffModal(payload.player, payload.maxSteps);
  } else if (kind === 'takeover') {
    value = await showTakeoverModal(payload.challenger, payload.owner, payload.tile, payload.info);
  } else if (kind === 'direct_sale') {
    value = await showOwnerDirectSaleModal(payload.owner, payload.challenger, payload.tile, payload.price);
  } else if (kind === 'liquidate') {
    await showRemoteAssetManagerModal(payload.playerId, { forced: true, reason: payload.reason });
    value = true;
  }
  sendClientActionFast('prompt_reply', { promptId, value });
}

function handleHostClientAction({ clientId, slotIndex, action, data }) {
  if (!roomClient.isHost || !engine) return;

  if (action === 'prompt_reply') {
    const pending = pendingPrompts.get(data.promptId);
    if (pending && pending.targetClientId === clientId) {
      pending.resolve(data.value);
    }
    return;
  }

  const actor = engine.players.find((pl) => pl.remoteClientId === clientId);
  const actorId = actor ? actor.id : slotIndex;
  // Nếu người chơi vừa gửi được thao tác trực tiếp -> đảm bảo tắt ngay trạng thái Bot tạm thay!
  if (actor && actor.isBot) {
    actor.isBot = false;
    broadcastSnapshot();
    renderAll();
  }

  if (action === 'customize_token') {
    if (actor) {
      if (typeof data.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(data.color)) {
        actor.color = data.color;
      }
      if (typeof data.token === 'string' && data.token.length > 0 && data.token.length <= 28000) {
        actor.token = data.token;
      }
      const sl = lobbyState.players.find((pl) => pl.remoteClientId === clientId);
      if (sl) {
        sl.color = actor.color;
        sl.token = actor.token;
      }
      renderAll();
      broadcastSnapshot(true);
      savePersistedState();
    }
    return;
  }

  if (action === 'sell_house') {
    if (engine.currentPlayer.id === actorId || (actor && actor.money < 0)) {
      engine.sellHouse(actorId, data.tileId);
    }
    return;
  }
  if (action === 'mortgage') {
    if (engine.currentPlayer.id === actorId || (actor && actor.money < 0)) {
      engine.mortgageProperty(actorId, data.tileId);
    }
    return;
  }
  if (action === 'redeem') {
    engine.redeemProperty(actorId, data.tileId);
    return;
  }

  if (engine.currentPlayer.id !== actorId) return;
  if (action === 'roll') engine.rollDice(false);
  if (action === 'jail_card') engine.useJailFreeCard(actorId);
  if (action === 'jail_bail') engine.payJailBail(actorId);
}

  // Guest nhận hiệu ứng SFX / Xúc xắc / Toast / Log / Thẻ bài / Đổi mùa
  roomClient.on('fx', (fx) => handleGuestFxEvent(fx));

  // Guest nhận yêu cầu Modal quyết định dành riêng cho mình
  roomClient.on('prompt', (data) => handleGuestPromptEvent(data));

  roomClient.on('game_over', ({ rankings, mode }) => {
    if (roomClient.isGuest) showGameOverModal(rankings, mode);
  });

  // Host nhận hành động từ Guest gửi lên
  roomClient.on('client_action', (data) => handleHostClientAction(data));
}

function createEngineHooks() {
  return {
    onStateChange: () => {
      renderAll();
      broadcastSnapshot();
      savePersistedState();
    },
    onLog: (entry) => {
      appendLog(entry);
      sendHostEvent('fx', { kind: 'log', entry });
    },
    onToast: (msg, type) => {
      showToast(msg, type);
      sendHostEvent('fx', { kind: 'toast', msg, type });
    },
    onSound: (name, arg) => {
      playSoundHook(name, arg);
      sendHostEvent('fx', { kind: 'sound', name, arg });
    },
    onCelebrate: (type) => {
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.45;
      weatherFX.spawnBurst(cx, cy, type, 34);
      sendHostEvent('fx', { kind: 'celebrate', type });
    },
    onMoneyEffect: (playerId, delta) => {
      spawnFloatingMoney(delta);
      sendHostEvent('fx', { kind: 'money', delta });
    },
    onTurnStart: (player) => handleTurnStart(player),
    onStopTimer: () => stopAfkTimer(),
    onDiceRoll: async (values, special) => {
      lastDiceRollId += 1;
      lastDiceWasSpecial = Boolean(special);
      sendHostEvent('fx', { kind: 'diceRoll', values, special, rollId: lastDiceRollId });
      $('#dice-result-label').textContent = 'Đang tung xúc xắc...';
      await dice3D.rollTo(values, special);
      const sum = values.reduce((a, b) => a + b, 0);
      $('#dice-result-label').textContent = special
        ? `⭐ ${values.join(' + ')} = ${sum} (TỔ HỢP ĐẶC BIỆT!)`
        : `🎲 Tổng điểm: ${values.join(' + ')} = ${sum}`;
    },
    onShowCard: (player, card) => {
      sendHostEvent('fx', { kind: 'card', player: { name: player.name, token: player.token }, card });
      return showCardModal(player, card);
    },
    onAskBuyProperty: (player, tile) =>
      player.remoteClientId
        ? askRemotePrompt(player, 'buy', { player: { name: player.name, money: player.money }, tile }, false)
        : showBuyPropertyModal(player, tile),
    onAskBuildHouses: (player, tile, st, maxCanBuild) =>
      player.remoteClientId
        ? askRemotePrompt(player, 'build', { player: { name: player.name, money: player.money }, tile, st: { ...st }, maxCanBuild }, 0)
        : showBuildModal(player, tile, st, maxCanBuild),
    onAskTradeoff: (player, maxSteps) =>
      player.remoteClientId
        ? askRemotePrompt(player, 'tradeoff', { player: { name: player.name, pos: player.pos }, maxSteps }, 0, 11500)
        : showTradeoffModal(player, maxSteps),
    onAskTakeover: (challenger, owner, tile, info) =>
      challenger.remoteClientId
        ? askRemotePrompt(challenger, 'takeover', { challenger: { name: challenger.name }, owner: { name: owner.name }, tile, info }, 'skip')
        : showTakeoverModal(challenger, owner, tile, info),
    onAskOwnerDirectSale: (owner, challenger, tile, price) =>
      owner.remoteClientId
        ? askRemotePrompt(owner, 'direct_sale', { owner: { name: owner.name }, challenger: { name: challenger.name }, tile, price }, false)
        : showOwnerDirectSaleModal(owner, challenger, tile, price),
    onRunAuctionModal: (owner, tile, startPrice, bidders, eng) => showAuctionModal(owner, tile, startPrice, bidders, eng),
    onRequireLiquidation: (player, reason, eng) =>
      player.remoteClientId
        ? askRemotePrompt(player, 'liquidate', { playerId: player.id, reason }, true)
        : showAssetManagerModal(player, { forced: true, reason, eng }),
    onGameOver: (rankings, mode) => {
      sendHostEvent('game_over', { rankings, mode }, { forceHttp: true });
      showGameOverModal(rankings, mode);
    },
  };
}

// ==================== BẮT ĐẦU TRẬN ĐẤU ====================
function startNewMatch() {
  // Chỉ lấy người chơi thật (Tại máy hoặc Online đã tham gia), bỏ qua các slot Mở mời còn trống
  const chosenPlayers = lobbyState.players
    .slice(0, lobbyState.playerCount)
    .filter((p) => !(p.mode === 'open' && !p.remoteClientId))
    .map((p) => ({
      name: p.name,
      color: p.color,
      token: p.token,
      isBot: false,
      remoteClientId: p.remoteClientId || null,
    }));

  if (chosenPlayers.length < 3) {
    showToast('⚠️ Cần ít nhất 3 người chơi (Tại máy hoặc Online đã vào phòng) để bắt đầu!', 'warn');
    return;
  }

  if (roomClient.isHost) {
    roomClient.updateLobby(lobbyState, true);
  }

  $('#lobby-screen').classList.remove('active');
  $('#game-screen').classList.add('active');
  $('#event-log').innerHTML = '';
  persistedLogs = [];

  applySeason(lobbyState.season);
  buildBoardDOM();
  dice3D.setCount(lobbyState.diceCount);

  engine = new GameEngine(
    {
      season: lobbyState.season,
      diceCount: lobbyState.diceCount,
      afkEnabled: lobbyState.afkSeconds > 0,
      afkSeconds: lobbyState.afkSeconds,
      endMode: lobbyState.endMode,
      timeLimitMinutes: lobbyState.timeLimitMinutes,
      players: chosenPlayers,
    },
    createEngineHooks()
  );

  startMatchClock();
  selectTile(0);
  engine.startGame();
  savePersistedState(true);
}

function playSoundHook(name, arg) {
  const map = {
    diceRoll: () => soundEngine.playDiceRoll(),
    specialRoll: () => soundEngine.playSpecialRoll(),
    step: () => soundEngine.playStep(arg || 0),
    passStart: () => soundEngine.playPassStart(),
    cashGain: () => soundEngine.playCashGain(),
    cashPay: () => soundEngine.playCashPay(),
    buyProperty: () => soundEngine.playBuyProperty(),
    buildHouse: () => soundEngine.playBuildHouse(),
    buildVilla: () => soundEngine.playBuildVilla(),
    cardFlip: () => soundEngine.playCardFlip(),
    jail: () => soundEngine.playJail(),
    jailFree: () => soundEngine.playJailFree(),
    tradeoff: () => soundEngine.playTradeoff(),
    auctionBid: () => soundEngine.playAuctionBid(),
    auctionWin: () => soundEngine.playAuctionWin(),
    bankrupt: () => soundEngine.playBankrupt(),
    victory: () => soundEngine.playVictory(),
  };
  map[name]?.();
}

function getViewState() {
  if (engine) {
    return {
      turnNumber: engine.turnNumber,
      khivanCount: engine.khivanDeck.length,
      cohoiCount: engine.cohoiDeck.length,
      tradeoffLocked: engine.tradeoffLocked,
      tradeoffProgress: engine.getTradeoffResetProgress(),
      tileStates: engine.tileStates,
      players: engine.players.map((p) => ({
        ...p,
        jailFreeCardsCount: p.jailFreeCards.length,
      })),
      currentPlayerIndex: engine.currentPlayerIndex,
      phase: engine.phase,
      isBusy: engine.isBusy,
      gameOver: engine.gameOver,
    };
  }
  return remoteSnapshot;
}

async function kickPlayerInGame(playerId) {
  if (!roomClient.isHost || !engine) return;
  const p = engine.players[playerId];
  if (!p || p.bankrupt || p.id === 0) return;

  const targetCid = p.remoteClientId;
  p.remoteClientId = null;
  p.isBot = false;

  // Giải phóng mọi modal đang chờ của người bị kick
  for (const [pid, item] of pendingPrompts.entries()) {
    if (targetCid && item.targetClientId === targetCid) {
      item.resolve(item.fallbackValue);
    }
  }

  if (targetCid) {
    voiceChat.removePeer(targetCid);
    await roomClient.kickMember(targetCid);
  }

  const wasCurrentTurn = engine.currentPlayer.id === p.id;
  engine.addLog(`🚫 Chủ phòng đã kick ${p.name} khỏi ván đấu! Toàn bộ tài sản trả về Ngân hàng.`, 'danger');
  showToast(`🚫 Đã kick ${p.name} khỏi ván đấu.`, 'warn');
  await engine.declareBankruptcy(p, null, 0);

  if (wasCurrentTurn && !engine.gameOver) {
    stopAfkTimer();
    engine.endTurn();
  }
  broadcastSnapshot();
  renderAll();
}

// ==================== RENDER TOÀN BỘ GIAO DIỆN ====================
function renderAll() {
  const view = getViewState();
  if (!view) return;
  $('#hud-turn-badge').textContent = `Lượt ${view.turnNumber}`;
  $('#kv-count').textContent = view.khivanCount;
  $('#ch-count').textContent = view.cohoiCount;

  // Trạng thái ô Đánh đổi
  const tr = view.tradeoffProgress;
  const trChip = $('#tradeoff-status-chip');
  trChip.innerHTML = tr.locked
    ? `🔒 Đánh đổi: <strong>Khóa (${tr.done}/${tr.total} qua XP)</strong>`
    : `⚡ Đánh đổi: <strong>Sẵn sàng ($3000)</strong>`;

  const cur = view.players[view.currentPlayerIndex];

  // Render từng ô bàn cờ (chủ sở hữu, nhà/biệt thự, cầm cố, chủ ở tù, quân cờ)
  BOARD_TILES.forEach((tile) => {
    const el = document.querySelector(`.tile[data-tile-id="${tile.id}"]`);
    if (!el) return;
    const st = view.tileStates[tile.id];

    el.classList.toggle('is-mortgaged', Boolean(st.mortgaged));
    el.classList.toggle('tradeoff-locked', tile.type === 'tradeoff' && view.tradeoffLocked);

    const ownerBar = el.querySelector(`[data-owner-bar="${tile.id}"]`);
    if (st.ownerId !== null) {
      const owner = view.players[st.ownerId];
      el.style.boxShadow = `inset 0 0 0 1.5px ${owner.color}`;
      el.classList.toggle('owner-jailed', Boolean(owner.inJail));
      if (ownerBar) {
        ownerBar.classList.add('owned');
        ownerBar.style.background = owner.color;
        ownerBar.title = `Chủ sở hữu: ${owner.name}`;
      }
    } else {
      el.style.boxShadow = '';
      el.classList.remove('owner-jailed');
      if (ownerBar) {
        ownerBar.classList.remove('owned');
        ownerBar.style.background = '';
        ownerBar.title = 'Đất vô chủ';
      }
    }

    // Công trình nhà / biệt thự (1 nhà = 1 biểu tượng 🏠, Biệt thự = 🏰)
    const bWrap = el.querySelector(`[data-buildings="${tile.id}"]`);
    if (bWrap) {
      if (st.houses === 5) {
        bWrap.innerHTML = `<span class="villa-pip" title="Biệt thự">🏰</span>`;
      } else if (st.houses > 0) {
        bWrap.innerHTML = Array(st.houses).fill(`<span class="house-icon" title="${st.houses} nhà">🏠</span>`).join('');
      } else {
        bWrap.innerHTML = '';
      }
    }

    // Quân cờ đứng tại ô
    const tWrap = el.querySelector(`[data-tokens="${tile.id}"]`);
    if (tWrap) {
      const here = view.players.filter((p) => !p.bankrupt && p.pos === tile.id);
      tWrap.innerHTML = here
        .map((p) => {
          const isCur = p.id === cur.id;
          return `<span class="board-token ${isCur ? 'is-current' : ''}" style="background:${p.color}" title="${p.name}">${renderTokenInner(p.token)}</span>`;
        })
        .join('');
    }
  });

  // Render sidebar người chơi
  const sb = $('#players-sidebar');
  const myGuestPlayerObj = roomClient.isGuest
    ? view.players.find((pl) => pl.remoteClientId === roomClient.clientId)
    : null;
  const myGuestPlayerId = myGuestPlayerObj ? myGuestPlayerObj.id : roomClient.slotIndex;

  sb.innerHTML = view.players
    .map((p) => {
      const isCur = p.id === cur.id && !view.gameOver;
      const ownedCount = view.tileStates.filter((s) => s.ownerId === p.id).length;
      const isMe = roomClient.isGuest && p.id === myGuestPlayerId;
      const canCustomizeThis = roomClient.isGuest ? isMe : !p.remoteClientId;
      return `
        <div class="player-card ${isCur ? 'active-turn' : ''} ${p.bankrupt ? 'bankrupt' : ''}">
          <div class="pc-avatar ${canCustomizeThis ? 'editable' : ''}" data-avatar-pid="${p.id}" style="background:${p.color}" title="${canCustomizeThis ? 'Nhấn để đổi màu & biểu tượng quân cờ' : p.name}">${renderTokenInner(p.token)}</div>
          <div class="pc-meta">
            <div class="pc-name-row">
              <span class="pc-name">${p.name}</span>
              ${p.isBot ? '<span class="mini-tag jail">🤖 Tạm thay</span>' : p.remoteClientId ? `<span class="mini-tag">${isMe ? 'Bạn' : 'Online'}</span>` : ''}
              ${roomClient.isHost && !view.gameOver && !p.bankrupt && p.id !== 0 ? `<button type="button" class="pc-kick-btn" data-ingame-kick="${p.id}" title="Kick ${p.name} khỏi ván đấu">🚫 Kick</button>` : ''}
            </div>
            <div class="pc-money ${p.money < 500 ? 'low' : ''}">${p.bankrupt ? 'PHÁ SẢN' : fmt(p.money)}</div>
            <div class="pc-tags">
              <span class="mini-tag">Vòng ${p.laps}</span>
              <span class="mini-tag">🏡 ${ownedCount}</span>
              ${p.inJail ? `<span class="mini-tag jail">⛓️ Tù (${p.jailTurns}/3)</span>` : ''}
              ${p.jailFreeCardsCount > 0 ? `<span class="mini-tag card">🎫 ×${p.jailFreeCardsCount}</span>` : ''}
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  // Gắn sự kiện nhấn vào biểu tượng quân cờ ngay trong ván đấu để cá nhân hóa
  sb.querySelectorAll('.pc-avatar.editable').forEach((av) => {
    av.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.playClick();
      const pid = Number(av.dataset.avatarPid);
      const target = view.players[pid];
      if (!target) return;
      openTokenCustomizer({
        name: target.name,
        color: target.color,
        token: target.token,
        onSave: ({ color, token }) => {
          if (roomClient.isGuest) {
            if (remoteSnapshot?.players?.[pid]) {
              remoteSnapshot.players[pid].color = color;
              remoteSnapshot.players[pid].token = token;
            }
            sendClientActionFast('customize_token', { color, token });
            renderAll();
          } else if (engine && engine.players[pid]) {
            engine.players[pid].color = color;
            engine.players[pid].token = token;
            if (lobbyState.players[pid]) {
              lobbyState.players[pid].color = color;
              lobbyState.players[pid].token = token;
            }
            renderAll();
            broadcastSnapshot(true);
            savePersistedState();
          }
        },
      });
    });
  });

  // Gắn sự kiện Kick người chơi trong trận cho Chủ phòng
  if (roomClient.isHost && engine) {
    sb.querySelectorAll('.pc-kick-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        soundEngine.playClick();
        const pid = Number(btn.dataset.ingameKick);
        const target = engine.players[pid];
        if (!target || target.bankrupt) return;
        openModal(`
          <div class="modal-title">🚫 Kick người chơi: ${target.name}</div>
          <div class="modal-sub">
            Bạn có chắc muốn mời <b>${target.name}</b> ra khỏi ván đấu không?<br/>
            Người này sẽ bị ngắt kết nối ngay lập tức và toàn bộ tài sản sẽ trả về Ngân hàng.
          </div>
          <div class="modal-actions">
            <button type="button" id="k-cancel" class="btn btn-ghost">Hủy</button>
            <button type="button" id="k-confirm" class="btn btn-danger">🚫 Xác nhận Kick</button>
          </div>
        `);
        $('#k-cancel').addEventListener('click', () => { soundEngine.playClick(); closeModal(); });
        $('#k-confirm').addEventListener('click', async () => {
          soundEngine.playClick();
          closeModal();
          await kickPlayerInGame(pid);
        });
      });
    });
  }

  // Render banner lượt giữa bàn cờ
  $('#tb-token').innerHTML = renderTokenInner(cur.token);
  $('#tb-token').style.background = cur.color;
  $('#tb-name').textContent = `Lượt của ${cur.name}${cur.isBot ? ' (🤖 Bot tạm thay)' : cur.remoteClientId ? ' (Online)' : ''}`;
  $('#tb-sub').textContent = `Vòng ${cur.laps} • ${fmt(cur.money)} • ${BOARD_TILES[cur.pos].name}`;

  // Phân quyền điều khiển nút theo vai trò (Local / Host / Guest)
  const myGuestPlayer = roomClient.isGuest
    ? view.players.find((pl) => pl.remoteClientId === roomClient.clientId)
    : null;
  const myGuestId = myGuestPlayer ? myGuestPlayer.id : roomClient.slotIndex;

  let canControlNow = false;
  if (!view.gameOver && !cur.isBot && view.phase === 'WAITING_ROLL' && !view.isBusy) {
    if (roomClient.isGuest) {
      canControlNow = cur.id === myGuestId;
    } else {
      // Host/Local điều khiển mọi người chơi tại máy (không phải remoteClientId)
      canControlNow = !cur.remoteClientId;
    }
  }

  $('#btn-roll').disabled = !canControlNow;
  if (!canControlNow && !view.gameOver && cur.remoteClientId && !roomClient.isGuest) {
    $('#btn-roll').textContent = `⏳ Đang chờ ${cur.name} đổ...`;
  } else if (!canControlNow && roomClient.isGuest && cur.id !== myGuestId) {
    $('#btn-roll').textContent = `⏳ Lượt của ${cur.name}...`;
  } else {
    $('#btn-roll').textContent = cur.inJail ? '🎲 ĐỔ XÚC XẮC THỬ RA TÙ' : '🎲 ĐỔ XÚC XẮC';
  }

  const jailBox = $('#jail-actions');
  if (canControlNow && cur.inJail) {
    jailBox.classList.remove('hidden');
    $('#btn-jail-card').classList.toggle('hidden', cur.jailFreeCardsCount === 0);
    $('#btn-jail-bail').disabled = cur.money < 1000;
  } else {
    jailBox.classList.add('hidden');
  }

  renderInspector(selectedTileId);
}

function renderInspector(tileId) {
  const box = $('#tile-inspector');
  const tile = BOARD_TILES[tileId];
  if (!tile) return;

  const view = getViewState();
  const st = view ? view.tileStates[tileId] : { ownerId: null, houses: 0, mortgaged: false };
  const owner = st.ownerId !== null && view ? view.players[st.ownerId] : null;
  const groupInfo = tile.group ? COLOR_GROUPS[tile.group] : null;

  let bodyHTML = '';
  if (tile.type === 'property') {
    const groupIds = BOARD_TILES.filter((t) => t.group === tile.group).map((t) => t.id);
    const fullSet = owner && view ? groupIds.every((id) => view.tileStates[id].ownerId === owner.id) : false;
    bodyHTML = `
      <div class="ins-grid">
        <div class="ins-row"><span>Giá đất</span><span>${fmt(tile.price)}</span></div>
        <div class="ins-row"><span>Giá cầm (50%)</span><span>${fmt(tile.mortgage)}</span></div>
        <div class="ins-row"><span>Giá xây</span><span>${fmt(tile.buildCost)}</span></div>
        <div class="ins-row"><span>Trống / Đủ bộ</span><span>${fmt(tile.rents[0])} / ${fmt(tile.rents[1])}</span></div>
        <div class="ins-row"><span>1N / 2N</span><span>${fmt(tile.rents[2])} / ${fmt(tile.rents[3])}</span></div>
        <div class="ins-row"><span>3N / 4N</span><span>${fmt(tile.rents[4])} / ${fmt(tile.rents[5])}</span></div>
        <div class="ins-row"><span>Biệt thự</span><span>${fmt(tile.rents[6])}</span></div>
        <div class="ins-row"><span>Đủ bộ (nhà)</span><span>×1,5 thuê</span></div>
      </div>
      <div style="margin-top:6px;font-size:11px;color:var(--text-muted)">
        Chủ: <strong style="color:${owner ? owner.color : 'inherit'}">${owner ? owner.name : 'Vô chủ'}</strong>
        ${st.mortgaged ? ' • <b>Đang cầm cố</b>' : ''}
        ${owner && owner.inJail ? ' • <b style="color:#ef4444">Vô hiệu hóa (Ở tù)</b>' : ''}
        ${fullSet ? ' • <b style="color:#f59e0b">👑 Đủ bộ màu</b>' : ''}
      </div>
    `;
  } else if (tile.type === 'transport') {
    bodyHTML = `
      <div class="ins-grid">
        <div class="ins-row"><span>Giá mua</span><span>${fmt(tile.price)}</span></div>
        <div class="ins-row"><span>Giá cầm</span><span>${fmt(tile.mortgage)}</span></div>
        <div class="ins-row"><span>1 / 2 ô</span><span>$500 / $1000</span></div>
        <div class="ins-row"><span>3 / 4 ô</span><span>$2000 / $4000</span></div>
      </div>
      <div style="margin-top:6px;font-size:11px;color:var(--text-muted)">
        Chủ: <strong style="color:${owner ? owner.color : 'inherit'}">${owner ? owner.name : 'Vô chủ'}</strong>
      </div>
    `;
  } else if (tile.type === 'company') {
    bodyHTML = `
      <div class="ins-grid">
        <div class="ins-row"><span>Giá mua</span><span>${fmt(tile.price)}</span></div>
        <div class="ins-row"><span>Giá cầm</span><span>${fmt(tile.mortgage)}</span></div>
        <div class="ins-row"><span>1 Công ty</span><span>100 × XX</span></div>
        <div class="ins-row"><span>2 Công ty</span><span>200 × XX</span></div>
      </div>
      <div style="margin-top:6px;font-size:11px;color:var(--text-muted)">
        Chủ: <strong style="color:${owner ? owner.color : 'inherit'}">${owner ? owner.name : 'Vô chủ'}</strong>
      </div>
    `;
  } else if (tile.type === 'tradeoff') {
    bodyHTML = `<div style="font-size:12px;color:var(--text-muted);line-height:1.5">Trả <b>$3000</b> để tự chọn đi tiếp 1–12 bước (2 XX) hoặc 1–18 bước (3 XX). Qua Trạm XP không nhận $3000. Kích hoạt sẽ khóa cả 2 ô tới khi mọi người sống qua XP.</div>`;
  } else if (tile.type === 'tax') {
    bodyHTML = `<div style="font-size:12px;color:var(--text-muted)">Nộp cố định <b>${fmt(tile.amount)}</b> cho Ngân hàng khi đáp vào ô này.</div>`;
  } else {
    bodyHTML = `<div style="font-size:12px;color:var(--text-muted)">Ô chức năng #${String(tile.id).padStart(2, '0')} trên bàn cờ 56 ô.</div>`;
  }

  box.innerHTML = `
    <div class="ins-header">
      <div class="ins-swatch" style="background:${groupInfo ? groupInfo.hex : 'var(--accent)'}"></div>
      <div>
        <div class="ins-title">${tile.icon || ''} #${String(tile.id).padStart(2, '0')} ${tile.name}</div>
        <div class="ins-sub">${groupInfo ? `Bộ màu ${groupInfo.name} (${groupInfo.size} ô)` : tile.type.toUpperCase()}</div>
      </div>
    </div>
    ${bodyHTML}
  `;
}

// ==================== ĐỒNG HỒ AFK & ĐỒNG HỒ TRẬN ĐẤU ====================
function handleTurnStart(player) {
  stopAfkTimer();
  const ring = $('#afk-ring');
  if (!engine || !engine.config.afkEnabled || player.isBot) {
    ring.classList.add('hidden');
    return;
  }
  ring.classList.remove('hidden', 'urgent');
  afkRemaining = engine.config.afkSeconds;
  $('#afk-seconds').textContent = afkRemaining;

  afkInterval = setInterval(() => {
    afkRemaining--;
    $('#afk-seconds').textContent = Math.max(0, afkRemaining);
    if (afkRemaining <= 5 && afkRemaining > 0) {
      ring.classList.add('urgent');
      soundEngine.playTick();
    }
    if (afkRemaining <= 0) {
      stopAfkTimer();
      if (engine && engine.phase === 'WAITING_ROLL' && !engine.isBusy) {
        engine.rollDice(true);
      }
    }
  }, 1000);
}

function stopAfkTimer() {
  if (afkInterval) {
    clearInterval(afkInterval);
    afkInterval = null;
  }
}

function startMatchClock() {
  if (clockInterval) clearInterval(clockInterval);
  clockInterval = setInterval(() => {
    if (!engine || engine.gameOver) return;
    const elapsedSec = Math.floor((Date.now() - engine.startTime) / 1000);
    if (engine.config.endMode === 'timed') {
      const rem = Math.max(0, engine.config.timeLimitMinutes * 60 - elapsedSec);
      const m = String(Math.floor(rem / 60)).padStart(2, '0');
      const s = String(rem % 60).padStart(2, '0');
      $('#hud-clock-badge').textContent = `⏱️ Còn ${m}:${s}`;
    } else {
      const m = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
      const s = String(elapsedSec % 60).padStart(2, '0');
      $('#hud-clock-badge').textContent = `⏱️ ${m}:${s}`;
    }
  }, 1000);
}

function stopTimers() {
  stopAfkTimer();
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

// ==================== NÚT HÀNH ĐỘNG CHÍNH ====================
$('#btn-roll').addEventListener('click', () => {
  soundEngine.playClick();
  if (roomClient.isGuest) {
    sendClientActionFast('roll');
    return;
  }
  if (!engine) return;
  engine.rollDice(false);
});

$('#btn-jail-card').addEventListener('click', () => {
  if (roomClient.isGuest) {
    sendClientActionFast('jail_card');
    return;
  }
  if (!engine) return;
  engine.useJailFreeCard(engine.currentPlayer.id);
});

$('#btn-jail-bail').addEventListener('click', () => {
  if (roomClient.isGuest) {
    sendClientActionFast('jail_bail');
    return;
  }
  if (!engine) return;
  engine.payJailBail(engine.currentPlayer.id);
});

$('#btn-manage-assets').addEventListener('click', () => {
  soundEngine.playClick();
  if (roomClient.isGuest) {
    if (!remoteSnapshot) return;
    const me = remoteSnapshot.players.find((pl) => pl.remoteClientId === roomClient.clientId);
    const myId = me ? me.id : roomClient.slotIndex;
    showRemoteAssetManagerModal(myId, { forced: false });
    return;
  }
  if (!engine) return;
  // Trong phòng Online: Chủ phòng LUÔN chỉ xem tài sản của chính mình (players[0]) dù không phải lượt của mình
  const selfPlayer = roomClient.isHost ? engine.players[0] : engine.currentPlayer;
  if (!selfPlayer) return;
  showAssetManagerModal(selfPlayer, { forced: false, eng: engine });
});

function showRemoteAssetManagerModal(playerId, { forced = false, reason = '' }) {
  return new Promise((resolve) => {
    const renderRemoteAssets = () => {
      const view = getViewState();
      if (!view) return;
      const player = view.players[playerId];
      if (!player) return;
      const isMyTurn = view.currentPlayerIndex === playerId && !view.gameOver;
      const canModify = forced || isMyTurn;
      const owned = BOARD_TILES.filter((t) => view.tileStates[t.id].ownerId === playerId);
      const rows = owned.length
        ? owned
            .map((t) => {
              const st = view.tileStates[t.id];
              const buildText = st.houses === 5 ? '🏰 Biệt thự' : st.houses > 0 ? `🏠 ×${st.houses}` : 'Đất trống';
              return `
                <div class="asset-row">
                  <div class="asset-row-left">
                    <span class="ins-swatch" style="height:26px;background:${t.group ? COLOR_GROUPS[t.group].hex : 'var(--accent)'}"></span>
                    <div>
                      <div style="font-weight:800;font-size:13px">${t.name}</div>
                      <div style="font-size:11px;color:var(--text-muted)">
                        ${buildText} • Giá đất: ${fmt(t.price)} • Cầm: ${fmt(t.mortgage)}
                      </div>
                    </div>
                  </div>
                  <div class="asset-btns">
                    ${canModify && st.houses > 0 ? `<button type="button" class="btn btn-warning ram-sell" data-tid="${t.id}">Bán nhà (+${fmt(t.buildCost)})</button>` : ''}
                    ${canModify && st.houses === 0 ? `<button type="button" class="btn btn-danger ram-mort" data-tid="${t.id}">Cầm (+${fmt(t.mortgage)})</button>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')
        : `<div class="inspector-empty">Bạn chưa sở hữu ô tài sản nào.</div>`;

      openModal(
        `
        <div class="modal-title">${forced ? '⚠️ Thanh lý tài sản để trả nợ' : `💼 Tài sản của bạn — ${player.name}`}</div>
        <div class="modal-sub">
          ${forced ? `Lý do: <b>${reason}</b>. Bán nhà hoặc cầm đất (trở về vô chủ) tới khi số dư ≥ $0.<br/>` : canModify ? 'Bán nhà hoàn 100% • Cầm đất nhận 50% giá đất và đất trở về vô chủ để người khác có thể mua.<br/>' : '<i>Chế độ chỉ xem (ngoài lượt) — bạn chỉ có thể bán nhà / cầm đất trong lượt của mình.</i><br/>'}
          Số dư: <strong style="color:${player.money < 0 ? '#ef4444' : '#10b981'};font-size:15px">${fmt(player.money)}</strong>
          ${player.jailFreeCardsCount > 0 ? ` • 🎫 Thẻ ra tù: <b>×${player.jailFreeCardsCount}</b>` : ''}
        </div>
        <div class="asset-list">${rows}</div>
        <div class="modal-actions">
          <button type="button" id="ram-close" class="btn btn-primary" ${forced && player.money < 0 ? 'disabled' : ''}>
            ${forced ? 'Hoàn tất thanh toán' : 'Đóng'}
          </button>
        </div>
      `,
        { wide: true }
      );

      $$('.ram-sell').forEach((b) => b.addEventListener('click', () => {
        sendClientActionFast('sell_house', { tileId: Number(b.dataset.tid) });
        setTimeout(renderRemoteAssets, 160);
      }));
      $$('.ram-mort').forEach((b) => b.addEventListener('click', () => {
        sendClientActionFast('mortgage', { tileId: Number(b.dataset.tid) });
        setTimeout(renderRemoteAssets, 160);
      }));
      $$('.ram-redeem').forEach((b) => b.addEventListener('click', () => {
        sendClientActionFast('redeem', { tileId: Number(b.dataset.tid) });
        setTimeout(renderRemoteAssets, 160);
      }));
      $('#ram-close').addEventListener('click', () => {
        soundEngine.playClick();
        closeModal();
        resolve();
      });
    };

    renderRemoteAssets();
  });
}

// ==================== MODALS TƯƠNG TÁC ====================
function openModal(html, { wide = false } = {}) {
  const card = $('#modal-card');
  card.className = `modal-card ${wide ? 'wide' : ''}`;
  card.innerHTML = html;
  $('#modal-overlay').classList.remove('hidden');
}

function closeModal() {
  $('#modal-overlay').classList.add('hidden');
}

function showCardModal(player, card) {
  return new Promise((resolve) => {
    const isKV = card.deck === 'khivan';
    let remaining = 5;
    let done = false;

    openModal(`
      <div class="drawn-card-box">
        <div class="dc-badge">${isKV ? '🎴 KHÍ VẬN' : '✨ CƠ HỘI'} • ${card.id}</div>
        <div class="dc-title">${card.title}</div>
        <div class="dc-text">${card.text}</div>
      </div>
      <div style="text-align:center;font-size:12px;color:var(--text-muted);display:flex;align-items:center;justify-content:center;gap:6px;">
        <span>Người bốc:</span>
        <span class="lp-token" style="width:22px;height:22px;font-size:12px;display:inline-grid;">${renderTokenInner(player.token)}</span>
        <strong>${player.name}</strong>
      </div>
      <div class="modal-actions">
        <button type="button" id="m-ok" class="btn btn-primary">Đóng (5s)</button>
      </div>
    `);

    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(timer);
      closeModal();
      resolve();
    };

    const timer = setInterval(() => {
      remaining--;
      const btn = $('#m-ok');
      if (btn) btn.textContent = `Đóng (${Math.max(0, remaining)}s)`;
      if (remaining <= 0) {
        finish();
      }
    }, 1000);

    $('#m-ok')?.addEventListener('click', () => {
      soundEngine.playClick();
      finish();
    });
  });
}

function showBuyPropertyModal(player, tile) {
  return new Promise((resolve) => {
    const group = tile.group ? COLOR_GROUPS[tile.group] : null;
    openModal(`
      <div class="modal-title">${tile.icon || '🏡'} Mua tài sản: ${tile.name}</div>
      <div class="modal-sub">
        ${group ? `Bộ màu <b style="color:${group.hex}">${group.name}</b> • ` : ''}
        Tiền mặt hiện có: <b>${fmt(player.money)}</b>
      </div>
      <div class="ins-grid" style="background:rgba(128,128,128,0.1);padding:12px;border-radius:12px;">
        <div class="ins-row"><span>Giá mua</span><span>${fmt(tile.price)}</span></div>
        <div class="ins-row"><span>Giá cầm (50%)</span><span>${fmt(tile.mortgage)}</span></div>
        ${tile.type === 'property' ? `
          <div class="ins-row"><span>Thuê trống</span><span>${fmt(tile.rents[0])}</span></div>
          <div class="ins-row"><span>Thuê đủ bộ</span><span>${fmt(tile.rents[1])}</span></div>
          <div class="ins-row"><span>Giá xây 1 nhà</span><span>${fmt(tile.buildCost)}</span></div>
          <div class="ins-row"><span>Thuê Biệt thự</span><span>${fmt(tile.rents[6])}</span></div>
        ` : ''}
      </div>
      <div class="modal-actions">
        <button type="button" id="m-skip" class="btn btn-ghost">Bỏ qua</button>
        <button type="button" id="m-buy" class="btn btn-success">Mua ngay (${fmt(tile.price)})</button>
      </div>
    `);
    $('#m-skip').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(false); });
    $('#m-buy').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(true); });
  });
}

function showBuildModal(player, tile, st, maxCanBuild) {
  return new Promise((resolve) => {
    const isVillaUpgrade = st.houses === 4;
    const label = isVillaUpgrade ? 'Nâng cấp BIỆT THỰ 🏰' : `Xây nhà (hiện có ${st.houses}/4 nhà)`;
    openModal(`
      <div class="modal-title">🏗️ ${tile.name} — ${label}</div>
      <div class="modal-sub">
        Chi phí mỗi cấp: <b>${fmt(tile.buildCost)}</b> • Tiền mặt: <b>${fmt(player.money)}</b><br/>
        ${st.houses === 0 ? 'Lần xây đầu tiên trên ô này được phép xây tối đa 2 căn.' : 'Mỗi vòng đáp lại được xây thêm 1 cấp.'}
      </div>
      <div class="modal-actions">
        <button type="button" id="m-b0" class="btn btn-ghost">Không xây</button>
        <button type="button" id="m-b1" class="btn btn-success">
          ${isVillaUpgrade ? `Lên Biệt thự (${fmt(tile.buildCost)})` : `Xây 1 nhà (${fmt(tile.buildCost)})`}
        </button>
        ${maxCanBuild >= 2 ? `<button type="button" id="m-b2" class="btn btn-primary">Xây 2 nhà (${fmt(tile.buildCost * 2)})</button>` : ''}
      </div>
    `);
    $('#m-b0').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(0); });
    $('#m-b1').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(1); });
    $('#m-b2')?.addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(2); });
  });
}

function showTradeoffModal(player, maxSteps) {
  return new Promise((resolve) => {
    let chosen = 1;
    let remaining = 10;
    let resolved = false;

    const finish = (val) => {
      if (resolved) return;
      resolved = true;
      clearInterval(timer);
      closeModal();
      resolve(val);
    };

    const renderPreview = () => {
      const targetId = (player.pos + chosen) % 56;
      const t = BOARD_TILES[targetId];
      const view = getViewState();
      const st = view?.tileStates[targetId];
      const owner = st && st.ownerId !== null ? view.players[st.ownerId].name : 'Vô chủ';
      $('#tr-preview').innerHTML = `
        Đi <b>${chosen} bước</b> → Ô <b>#${String(targetId).padStart(2, '0')} ${t.name}</b>
        ${t.price ? `(${fmt(t.price)} • ${owner})` : ''}
      `;
    };

    openModal(`
      <div class="modal-title">⚡ Ô Đánh đổi — Kiểm soát vị trí đáp đất</div>
      <div class="modal-sub">
        Trả <b>$3,000</b> để chọn chính xác số bước tiến (1 – ${maxSteps}).<br/>
        <i>Tự động bỏ qua sau <strong id="tr-countdown" style="color:var(--accent)">10s</strong> nếu không chọn. Không nhận $3,000 nếu qua Trạm XP; khóa chung cả 2 ô sau khi dùng.</i>
      </div>
      <div style="margin:14px 0;">
        <input id="tr-slider" type="range" min="1" max="${maxSteps}" value="1" style="width:100%;accent-color:var(--accent);" />
        <div id="tr-preview" style="margin-top:8px;padding:10px;border-radius:10px;background:rgba(128,128,128,0.12);font-size:13px;text-align:center;"></div>
      </div>
      <div class="modal-actions">
        <button type="button" id="m-cancel" class="btn btn-ghost">Từ chối (10s)</button>
        <button type="button" id="m-go" class="btn btn-primary">Trả $3,000 & Di chuyển</button>
      </div>
    `);
    renderPreview();
    $('#tr-slider').addEventListener('input', (e) => {
      chosen = Number(e.target.value);
      renderPreview();
    });
    $('#m-cancel').addEventListener('click', () => { soundEngine.playClick(); finish(0); });
    $('#m-go').addEventListener('click', () => { soundEngine.playClick(); finish(chosen); });

    const timer = setInterval(() => {
      remaining--;
      const cdEl = $('#tr-countdown');
      const cancelBtn = $('#m-cancel');
      if (cdEl) cdEl.textContent = `${Math.max(0, remaining)}s`;
      if (cancelBtn) cancelBtn.textContent = `Từ chối (${Math.max(0, remaining)}s)`;
      if (remaining <= 3 && remaining > 0) soundEngine.playTick();
      if (remaining <= 0) {
        showToast('⏱️ Hết 10s — tự động bỏ qua ô Đánh đổi.', 'info');
        finish(0);
      }
    }, 1000);
  });
}

function showTakeoverModal(challenger, owner, tile, info) {
  return new Promise((resolve) => {
    openModal(`
      <div class="modal-title">🤝 Đề nghị mua lại: ${tile.name}</div>
      <div class="modal-sub">
        Ô đất trống của <b>${owner.name}</b> chưa xây nhà! Bạn có thể đề nghị mua lại trực tiếp để gom bộ màu:<br/>
        • <b>Mua lại trực tiếp (2×)</b>: ${fmt(info.directPrice)} (giao dịch thành công nếu chủ đất đồng ý)
      </div>
      <div class="modal-actions">
        <button type="button" id="m-skip" class="btn btn-ghost">Bỏ qua</button>
        <button type="button" id="m-direct" class="btn btn-primary" ${info.canDirect ? '' : 'disabled'}>Mua lại (${fmt(info.directPrice)})</button>
      </div>
    `);
    $('#m-skip').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve('skip'); });
    $('#m-direct').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve('direct'); });
  });
}

function showOwnerDirectSaleModal(owner, challenger, tile, price) {
  return new Promise((resolve) => {
    openModal(`
      <div class="modal-title">💼 Đề nghị mua lại dành cho ${owner.name}</div>
      <div class="modal-sub">
        <b>${challenger.name}</b> muốn mua lại trực tiếp <b>${tile.name}</b> của bạn với giá gấp đôi: <b>${fmt(price)}</b>!
      </div>
      <div class="modal-actions">
        <button type="button" id="m-no" class="btn btn-danger">Từ chối</button>
        <button type="button" id="m-yes" class="btn btn-success">Đồng ý bán (+${fmt(price)})</button>
      </div>
    `);
    $('#m-no').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(false); });
    $('#m-yes').addEventListener('click', () => { soundEngine.playClick(); closeModal(); resolve(true); });
  });
}

function showAuctionModal(owner, tile, startPrice, bidders, eng) {
  return new Promise((resolve) => {
    let highestBid = 0;
    let highestBidder = null;
    const passed = new Set();

    const renderAuction = () => {
      const minNext = highestBid === 0 ? startPrice : highestBid + 50;
      const rows = bidders
        .map((b) => {
          const isPass = passed.has(b.id);
          const isLead = highestBidder && highestBidder.id === b.id;
          const canBid = !isPass && !isLead && b.money >= minNext;
          return `
            <div class="asset-row">
              <div class="asset-row-left">
                <span class="lp-token" style="width:28px;height:28px;font-size:14px;background:${b.color}">${b.token}</span>
                <div>
                  <div style="font-weight:800;font-size:13px">${b.name} ${isLead ? '👑' : ''}</div>
                  <div style="font-size:11px;color:var(--text-muted)">Tiền mặt: ${fmt(b.money)}</div>
                </div>
              </div>
              <div class="asset-btns">
                ${
                  isPass
                    ? '<span class="mini-tag">Đã bỏ</span>'
                    : isLead
                    ? '<span class="mini-tag card">Đang dẫn đầu</span>'
                    : `
                      <button type="button" class="btn btn-success auc-bid" data-pid="${b.id}" data-amt="${minNext}" ${canBid ? '' : 'disabled'}>+${fmt(minNext)}</button>
                      <button type="button" class="btn btn-primary auc-bid" data-pid="${b.id}" data-amt="${minNext + 150}" ${b.money >= minNext + 150 ? '' : 'disabled'}>${fmt(minNext + 150)}</button>
                      <button type="button" class="btn btn-ghost auc-pass" data-pid="${b.id}">Bỏ</button>
                    `
                }
              </div>
            </div>
          `;
        })
        .join('');

      openModal(
        `
        <div class="modal-title">🔨 Đấu giá công khai: ${tile.name}</div>
        <div class="modal-sub">
          Chủ hiện tại: <b>${owner.name}</b> • Khởi điểm: <b>${fmt(startPrice)}</b><br/>
          Giá cao nhất hiện tại: <strong style="font-size:16px;color:var(--accent)">${highestBid > 0 ? `${fmt(highestBid)} (${highestBidder.name})` : 'Chưa có ai trả giá'}</strong>
        </div>
        <div class="asset-list">${rows}</div>
        <div class="modal-actions">
          <button type="button" id="auc-finish" class="btn btn-warning">🔨 Chốt phiên đấu giá</button>
        </div>
      `,
        { wide: true }
      );

      $$('.auc-bid').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = Number(btn.dataset.pid);
          const amt = Number(btn.dataset.amt);
          highestBid = amt;
          highestBidder = eng.players[pid];
          soundEngine.playAuctionBid();
          // Bot phản ứng tự động nếu muốn cạnh tranh
          bidders.forEach((bot) => {
            if (!bot.isBot || passed.has(bot.id) || bot.id === pid) return;
            const cap = Math.min(bot.money - 500, Math.round(tile.price * 1.9));
            if (cap >= highestBid + 100 && Math.random() < 0.55) {
              highestBid += 100;
              highestBidder = bot;
            } else if (cap < highestBid + 50) {
              passed.add(bot.id);
            }
          });
          renderAuction();
        });
      });

      $$('.auc-pass').forEach((btn) => {
        btn.addEventListener('click', () => {
          soundEngine.playClick();
          passed.add(Number(btn.dataset.pid));
          renderAuction();
        });
      });

      $('#auc-finish').addEventListener('click', () => {
        closeModal();
        resolve(highestBidder ? { winnerId: highestBidder.id, bid: highestBid } : null);
      });
    };

    renderAuction();
  });
}

function showAssetManagerModal(player, { forced = false, reason = '', eng }) {
  return new Promise((resolve) => {
    const renderAssets = () => {
      const isMyTurn = eng.currentPlayer.id === player.id && !eng.gameOver;
      const canModify = forced || isMyTurn;
      const owned = BOARD_TILES.filter((t) => eng.tileStates[t.id].ownerId === player.id);
      const rows = owned.length
        ? owned
            .map((t) => {
              const st = eng.tileStates[t.id];
              const buildText = st.houses === 5 ? '🏰 Biệt thự' : st.houses > 0 ? `🏠 ×${st.houses}` : 'Đất trống';
              return `
                <div class="asset-row">
                  <div class="asset-row-left">
                    <span class="ins-swatch" style="height:26px;background:${t.group ? COLOR_GROUPS[t.group].hex : 'var(--accent)'}"></span>
                    <div>
                      <div style="font-weight:800;font-size:13px">${t.name}</div>
                      <div style="font-size:11px;color:var(--text-muted)">
                        ${buildText} • Giá đất: ${fmt(t.price)} • Cầm: ${fmt(t.mortgage)}
                      </div>
                    </div>
                  </div>
                  <div class="asset-btns">
                    ${canModify && st.houses > 0 ? `<button type="button" class="btn btn-warning am-sell" data-tid="${t.id}">Bán nhà (+${fmt(t.buildCost)})</button>` : ''}
                    ${canModify && st.houses === 0 ? `<button type="button" class="btn btn-danger am-mort" data-tid="${t.id}">Cầm (+${fmt(t.mortgage)})</button>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')
        : `<div class="inspector-empty">Bạn chưa sở hữu ô tài sản nào.</div>`;

      openModal(
        `
        <div class="modal-title">${forced ? '⚠️ Thanh lý tài sản để trả nợ' : `💼 Tài sản của bạn — ${player.name}`}</div>
        <div class="modal-sub">
          ${forced ? `Lý do: <b>${reason}</b>. Bạn cần bán nhà (hoàn 100%) hoặc cầm đất trống (trở về vô chủ) cho tới khi số dư ≥ $0.<br/>` : canModify ? 'Bán nhà hoàn 100% giá xây • Cầm đất nhận 50% giá đất và ô đất trở về trạng thái vô chủ để người khác có thể mua.<br/>' : '<i>Chế độ chỉ xem (ngoài lượt) — bạn chỉ có thể bán nhà / cầm đất trong lượt của mình.</i><br/>'}
          Số dư: <strong style="color:${player.money < 0 ? '#ef4444' : '#10b981'};font-size:15px">${fmt(player.money)}</strong>
          ${player.jailFreeCards.length > 0 ? ` • 🎫 Thẻ ra tù: <b>×${player.jailFreeCards.length}</b>` : ''}
        </div>
        <div class="asset-list">${rows}</div>
        <div class="modal-actions">
          <button type="button" id="am-close" class="btn btn-primary" ${forced && player.money < 0 ? 'disabled' : ''}>
            ${forced ? 'Hoàn tất thanh toán' : 'Đóng'}
          </button>
        </div>
      `,
        { wide: true }
      );

      $$('.am-sell').forEach((b) => b.addEventListener('click', () => {
        eng.sellHouse(player.id, Number(b.dataset.tid));
        renderAssets();
      }));
      $$('.am-mort').forEach((b) => b.addEventListener('click', () => {
        eng.mortgageProperty(player.id, Number(b.dataset.tid));
        renderAssets();
      }));
      $$('.am-redeem').forEach((b) => b.addEventListener('click', () => {
        eng.redeemProperty(player.id, Number(b.dataset.tid));
        renderAssets();
      }));
      $('#am-close').addEventListener('click', () => {
        soundEngine.playClick();
        closeModal();
        resolve();
      });
    };

    renderAssets();
  });
}

function showRulesModal() {
  openModal(
    `
    <div class="modal-title">📖 Luật chơi nhanh — GDD v1.2</div>
    <div style="font-size:12.5px;line-height:1.6;color:var(--text-muted);display:flex;flex-direction:column;gap:8px;">
      <div>• <b>Bàn cờ 56 ô</b> (34 tỉnh/thành phố sau sáp nhập, 12 bộ màu, 4 Vận tải, 2 Công ty, 2 Đánh đổi, 4 Khí vận, 4 Cơ hội, 2 Thuế). Khởi đầu <b>$5,000</b>, qua Trạm XP nhận <b>+$3,000</b>.</div>
      <div>• <b>Tổ hợp đặc biệt</b>: 2 XX (Đôi hoặc cặp 1-6) | 3 XX (Bộ ba hoặc có cả mặt 1 và 6) → thưởng đổ thêm lượt & thoát tù miễn phí. <b>3 lần liên tiếp → vào tù ngay!</b></div>
      <div>• <b>Lộ trình Mua & Xây</b>: Vòng 1 chưa được mua đất. Qua XP lần 1 mở khóa mua đất. Qua XP lần 2 mở khóa xây nhà (lần đầu xây tối đa 2 căn; các lần sau mỗi vòng đáp lại xây thêm 1 căn, tối đa 4 nhà → 1 Biệt thự). Đủ bộ màu: đất trống ×2, có nhà/BT ×1,5.</div>
      <div>• <b>Vô hiệu hóa tài sản khi ở tù</b>: Người đang ở tù không được thu bất kỳ tiền thuê nào.</div>
      <div>• <b>Ô Đánh đổi ($3,000)</b>: Tự chọn tiến 1–12 bước (2 XX) / 1–18 bước (3 XX), không nhận $3,000 qua XP; khóa chung cả 2 ô tới khi mọi người sống qua XP.</div>
      <div>• <b>Mua lại trực tiếp (2×)</b>: Khi đáp ô đất trống (0 nhà) của đối thủ, có thể đề nghị mua lại trực tiếp với giá 2× giá đất gốc (cần chủ đất đồng ý).</div>
      <div>• <b>Cầm cố đất</b>: Bán nhà hoàn 100% giá xây; cầm cố đất trống nhận 50% giá đất và ô đất lập tức trở về trạng thái <b>vô chủ</b> để người chơi khác bước vào có thể mua.</div>
    </div>
    <div class="modal-actions">
      <button type="button" id="r-ok" class="btn btn-primary">Đã hiểu!</button>
    </div>
  `,
    { wide: true }
  );
  $('#r-ok').addEventListener('click', () => { soundEngine.playClick(); closeModal(); });
}

function showGameOverModal(rankings, mode) {
  const top = rankings[0];
  const rows = rankings
    .map(
      (r, idx) => `
      <div class="asset-row">
        <div class="asset-row-left">
          <strong style="width:22px">#${idx + 1}</strong>
          <span class="lp-token" style="width:28px;height:28px;font-size:14px;background:${r.player.color}">${renderTokenInner(r.player.token)}</span>
          <div>
            <div style="font-weight:800;font-size:13px">${r.player.name} ${r.player.bankrupt ? '(Phá sản)' : ''}</div>
            <div style="font-size:11px;color:var(--text-muted)">🏡 ${r.properties} tài sản</div>
          </div>
        </div>
        <strong style="color:#10b981">${fmt(r.netWorth)}</strong>
      </div>
    `
    )
    .join('');

  openModal(
    `
    <div style="text-align:center;font-size:44px;margin-bottom:4px;">🏆</div>
    <div class="modal-title" style="text-align:center;">${top.player.name} Chiến Thắng!</div>
    <div class="modal-sub" style="text-align:center;">
      ${mode === 'timed' ? 'Hết thời gian thi đấu — Xếp hạng theo tổng tài sản ròng.' : 'Người chơi cuối cùng trụ vững trên thương trường Việt Nam!'}
    </div>
    <div class="asset-list">${rows}</div>
    <div class="modal-actions">
      <button type="button" id="go-lobby" class="btn btn-ghost">Về sảnh</button>
      <button type="button" id="go-replay" class="btn btn-primary">Chơi lại ngay</button>
    </div>
  `,
    { wide: true }
  );
  $('#go-lobby').addEventListener('click', () => {
    soundEngine.playClick();
    closeModal();
    stopTimers();
    $('#game-screen').classList.remove('active');
    $('#lobby-screen').classList.add('active');
  });
  $('#go-replay').addEventListener('click', () => {
    soundEngine.playClick();
    closeModal();
    startNewMatch();
  });
}

// ==================== LOG, TOAST & HIỆU ỨNG TIỀN BAY ====================
function renderFullLogs(logs) {
  const box = $('#event-log');
  if (!box) return;
  box.innerHTML = '';
  const list = Array.isArray(logs) ? logs.slice(0, 100) : [];
  persistedLogs = [...list];
  list.forEach((entry) => {
    const div = document.createElement('div');
    div.className = `log-item ${entry.type || 'info'}`;
    div.textContent = `[L${entry.turn}] ${entry.message}`;
    box.appendChild(div);
  });
}

function appendLog(entry) {
  if (!entry || persistedLogs.some((l) => l.id === entry.id)) return;
  persistedLogs.unshift(entry);
  if (persistedLogs.length > 120) persistedLogs.pop();
  const box = $('#event-log');
  const div = document.createElement('div');
  div.className = `log-item ${entry.type || 'info'}`;
  div.textContent = `[L${entry.turn}] ${entry.message}`;
  box.prepend(div);
  while (box.children.length > 100) box.lastChild.remove();
  savePersistedState();
}

function showToast(msg, type = 'info') {
  const wrap = $('#toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function spawnFloatingMoney(delta) {
  const layer = $('#floating-fx-layer');
  const el = document.createElement('div');
  el.className = `float-money ${delta >= 0 ? 'pos' : 'neg'}`;
  el.textContent = `${delta >= 0 ? '+' : '-'}${fmt(Math.abs(delta))}`;
  el.style.left = `${46 + Math.random() * 10}%`;
  el.style.top = `${42 + Math.random() * 10}%`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

// ==================== KHÔI PHỤC TRẠNG THÁI SAU KHI REFRESH (F5) ====================
async function restorePersistedState() {
  let saved = null;
  try {
    const raw = localStorage.getItem(PERSIST_KEY);
    if (!raw) return;
    saved = JSON.parse(raw);
  } catch {
    return;
  }
  if (!saved || Date.now() - (saved.savedAt || 0) > 12 * 60 * 60 * 1000) return;

  // Nếu mở từ link mời phòng khác -> không ghi đè link mời mới
  const urlRoom = new URLSearchParams(window.location.search).get('room');
  if (urlRoom && saved.roomMeta?.code && urlRoom.toUpperCase() !== saved.roomMeta.code) {
    return;
  }

  if (saved.lobbyState) {
    applyRemoteLobby(saved.lobbyState);
  }
  if (saved.season) {
    applySeason(saved.season);
  }
  selectedTileId = Number(saved.selectedTileId || 0);

  // 1. Khôi phục vai trò Khách (Guest)
  if (saved.roomMeta?.role === 'guest' && saved.roomMeta.code) {
    const myName = saved.lobbyState?.players?.[saved.roomMeta.slotIndex]?.name || 'Người chơi';
    try {
      const res = await roomClient.joinRoom(saved.roomMeta.code, myName);
      applyRemoteLobby(res.room.lobby);
      if (saved.screen === 'game' || res.snapshot) {
        const snap = res.snapshot || saved.remoteSnapshot;
        if (snap) {
          enterRemoteGameFromSnapshot(snap);
          renderFullLogs(snap.logs?.length ? snap.logs : saved.logs);
          showToast(`🔄 Đã khôi phục ván đấu & nhật ký phòng ${roomClient.code}!`, 'special');
        }
      } else {
        renderLobbyPlayers();
      }
      return;
    } catch {
      // Nếu phòng đã đóng trên server -> hiển thị lại Lobby gọn gàng
      renderLobbyPlayers();
      return;
    }
  }

  // 2. Khôi phục vai trò Chủ phòng (Host)
  if (saved.roomMeta?.role === 'host' && saved.roomMeta.code) {
    roomClient.attachExistingHost(saved.roomMeta);
    await roomClient.updateLobby(lobbyState, saved.screen === 'game');
  }

  // 3. Khôi phục bàn cờ & nhật ký (cho cả Local và Host)
  if (saved.screen === 'game' && saved.engineState) {
    if (saved.snapshotSeq) snapshotSeq = Math.max(snapshotSeq, Number(saved.snapshotSeq));
    $('#lobby-screen').classList.remove('active');
    $('#game-screen').classList.add('active');
    applySeason(saved.season || lobbyState.season);
    buildBoardDOM();
    dice3D.setCount(saved.engineState.config?.diceCount || lobbyState.diceCount);

    engine = new GameEngine(saved.engineState.config, createEngineHooks());
    engine.importState(saved.engineState);

    renderFullLogs(engine.logs.length ? engine.logs : saved.logs);
    startMatchClock();
    selectTile(selectedTileId);
    renderAll();
    broadcastSnapshot();
    if (!engine.gameOver) {
      handleTurnStart(engine.currentPlayer);
    }
    showToast('🔄 Đã khôi phục nguyên vẹn ván đấu & nhật ký!', 'special');
  } else {
    renderLobbyPlayers();
  }
}

// ==================== KHỞI CHẠY ====================
renderLobbyPlayers();
setupLobbyEvents();
applySeason('spring');
tryAutoStartAudio();
restorePersistedState();
