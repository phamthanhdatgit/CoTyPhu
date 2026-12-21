const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// ==================== QUẢN LÝ PHÒNG MULTIPLAYER (IN-MEMORY + SSE) ====================
const rooms = new Map();

function getLanIPv4() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendJSON(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function broadcast(room, eventName, payload, { onlyClientId = null, excludeClientId = null } = {}) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [cid, clientRes] of room.clients.entries()) {
    if (onlyClientId && cid !== onlyClientId) continue;
    if (excludeClientId && cid === excludeClientId) continue;
    try {
      clientRes.write(data);
    } catch {
      room.clients.delete(cid);
    }
  }
}

function publicRoomSummary(room) {
  return {
    code: room.code,
    lanIp: getLanIPv4(),
    port: PORT,
    hostClientId: room.hostClientId,
    started: room.started,
    lobby: room.lobby,
    members: Array.from(room.members.values()),
  };
}

// Dọn phòng không hoạt động sau 3 giờ
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > 3 * 60 * 60 * 1000 && room.clients.size === 0) {
      rooms.delete(code);
    }
  }
}, 10 * 60 * 1000);

// ==================== HTTP SERVER ====================
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // API: Healthcheck cho Render / Railway
  if (req.method === 'GET' && pathname === '/healthz') {
    return sendJSON(res, 200, { ok: true, rooms: rooms.size });
  }

  // API: Thông tin mạng LAN
  if (req.method === 'GET' && pathname === '/api/info') {
    return sendJSON(res, 200, { lanIp: getLanIPv4(), port: PORT });
  }

  // API: Liệt kê các phòng đang mở chờ người chơi
  if (req.method === 'GET' && pathname === '/api/rooms') {
    const list = [];
    for (const r of rooms.values()) {
      if (!r.started) {
        const host = r.members.get(r.hostClientId);
        list.push({
          code: r.code,
          hostName: host?.name || 'Chủ phòng',
          joined: r.members.size,
          max: Number(r.lobby?.playerCount || 4),
        });
      }
    }
    return sendJSON(res, 200, { rooms: list });
  }

  // API: Tạo phòng mới (hỗ trợ preferredCode để tự khôi phục đúng mã phòng nếu server vừa restart)
  if (req.method === 'POST' && pathname === '/api/rooms') {
    try {
      const body = await readBody(req);
      const preferred = String(body.preferredCode || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const code = preferred.length >= 4 && preferred.length <= 8 && !rooms.has(preferred)
        ? preferred
        : generateRoomCode();
      const hostClientId = String(body.preferredClientId || '').trim() || crypto.randomBytes(8).toString('hex');
      const room = {
        code,
        hostClientId,
        started: false,
        lobby: body.lobby || {},
        lastSnapshot: null,
        lastEngineState: null,
        members: new Map(),
        clients: new Map(),
        disconnectTimers: new Map(),
        updatedAt: Date.now(),
      };
      room.members.set(hostClientId, {
        clientId: hostClientId,
        name: body.hostName || 'Chủ phòng',
        isHost: true,
        slotIndex: 0,
      });
      rooms.set(code, room);
      return sendJSON(res, 200, {
        clientId: hostClientId,
        room: publicRoomSummary(room),
      });
    } catch (err) {
      return sendJSON(res, 400, { error: err.message });
    }
  }

  // API: Các route /api/rooms/:code/...
  const roomMatch = pathname.match(/^\/api\/rooms\/([A-Z0-9]{4,8})(\/([a-z-]+))?$/i);
  if (roomMatch) {
    const code = roomMatch[1].toUpperCase();
    const sub = roomMatch[3] || '';
    const room = rooms.get(code);
    if (!room) {
      return sendJSON(res, 404, { error: 'Không tìm thấy phòng chơi với mã này.' });
    }
    room.updatedAt = Date.now();

    // GET /api/rooms/:code -> thông tin phòng
    if (req.method === 'GET' && !sub) {
      return sendJSON(res, 200, { room: publicRoomSummary(room) });
    }

    // Helper: Đánh dấu thành viên đang online (hủy timer văng giả 18s; nếu trước đó đã bị báo văng thì tự trả lại quyền!)
    const markMemberAlive = (cid) => {
      if (!cid) return;
      const oldTimer = room.disconnectTimers?.get(cid);
      if (oldTimer) {
        clearTimeout(oldTimer);
        room.disconnectTimers.delete(cid);
      }
      const m = room.members.get(cid);
      if (m && m.disconnected) {
        m.disconnected = false;
        broadcast(room, m.isHost ? 'host_reconnected' : 'member_reconnected', {
          clientId: m.clientId,
          slotIndex: m.slotIndex,
          name: m.name,
        });
        broadcast(room, 'room_update', { room: publicRoomSummary(room) });
      }
    };

    // GET /api/rooms/:code/sync?since=0&clientId=... -> Đồng bộ dự phòng chống đơ + heartbeat giữ online
    if (req.method === 'GET' && sub === 'sync') {
      const since = Number(parsedUrl.searchParams.get('since') || 0);
      const syncClientId = parsedUrl.searchParams.get('clientId') || '';
      const sinceMatchId = Number(parsedUrl.searchParams.get('matchId') || 0);
      markMemberAlive(syncClientId);

      const snap = room.lastSnapshot;
      const currentSeq = Number(snap?.seq || 0);
      const currentMatchId = Number(snap?.startTime || 0);
      const matchChanged = Boolean(snap && sinceMatchId && currentMatchId && currentMatchId !== sinceMatchId);

      if (snap && (currentSeq > since || matchChanged)) {
        return sendJSON(res, 200, {
          changed: true,
          seq: currentSeq,
          snapshot: snap,
          room: publicRoomSummary(room),
        });
      }
      return sendJSON(res, 200, {
        changed: false,
        seq: currentSeq,
        started: room.started,
        room: publicRoomSummary(room),
      });
    }

    // POST /api/rooms/:code/join -> người khác tham gia phòng (hoặc người bị văng vào lại ván đang chơi)
    if (req.method === 'POST' && sub === 'join') {
      try {
        const body = await readBody(req);
        const guestName = String(body.name || '').trim().slice(0, 16);
        const prevId = String(body.previousClientId || '').trim();

        // 1. Trường hợp phòng ĐÃ BẮT ĐẦU: cho phép cả Chủ phòng lẫn Khách bị văng vào lại đúng vị trí cũ
        if (room.started) {
          let matchedMember = null;

          // Khớp ưu tiên theo previousClientId đã lưu trên trình duyệt (kể cả Chủ phòng)
          if (prevId && room.members.has(prevId)) {
            matchedMember = room.members.get(prevId);
          }

          // Nếu đổi trình duyệt/tab mới: khớp theo tên thành viên đang bị rớt kết nối (kể cả Chủ phòng)
          if (!matchedMember && guestName) {
            const lower = guestName.toLowerCase();
            for (const m of room.members.values()) {
              if (m.name.toLowerCase() === lower && !room.clients.has(m.clientId)) {
                matchedMember = m;
                break;
              }
            }
          }

          if (!matchedMember) {
            return sendJSON(res, 409, {
              error: 'Phòng này đã bắt đầu! Nếu bạn bị văng, hãy nhập đúng tên cũ của bạn để vào lại ván đấu.',
            });
          }

          matchedMember.disconnected = false;
          broadcast(room, matchedMember.isHost ? 'host_reconnected' : 'member_reconnected', {
            clientId: matchedMember.clientId,
            slotIndex: matchedMember.slotIndex,
            name: matchedMember.name,
          });
          broadcast(room, 'room_update', { room: publicRoomSummary(room) });
          return sendJSON(res, 200, {
            clientId: matchedMember.clientId,
            slotIndex: matchedMember.slotIndex,
            isHost: Boolean(matchedMember.isHost),
            reconnected: true,
            room: publicRoomSummary(room),
            snapshot: room.lastSnapshot,
            engineState: matchedMember.isHost ? room.lastEngineState : null,
          });
        }

        // 2. Phòng chưa bắt đầu: nếu gửi previousClientId vẫn còn trong phòng -> giữ lại chỗ cũ (kể cả Chủ phòng)
        if (prevId && room.members.has(prevId)) {
          const existing = room.members.get(prevId);
          if (guestName && !existing.isHost) {
            existing.name = guestName;
            const sl = room.lobby?.players?.[existing.slotIndex];
            if (sl) sl.name = guestName;
          }
          existing.disconnected = false;
          broadcast(room, 'room_update', { room: publicRoomSummary(room) });
          return sendJSON(res, 200, {
            clientId: existing.clientId,
            slotIndex: existing.slotIndex,
            isHost: Boolean(existing.isHost),
            reconnected: true,
            room: publicRoomSummary(room),
          });
        }

        const slots = Array.isArray(room.lobby?.players) ? room.lobby.players : [];
        const playerCount = Number(room.lobby?.playerCount || slots.length || 4);

        // Tìm slot đang ở chế độ "open" (mở cho người khác) và chưa có ai chiếm
        let openIdx = -1;
        for (let i = 0; i < playerCount; i++) {
          const sl = slots[i];
          if (sl && sl.mode === 'open' && !sl.remoteClientId) {
            openIdx = i;
            break;
          }
        }
        if (openIdx === -1) {
          return sendJSON(res, 409, {
            error: 'Phòng hiện không còn chỗ trống đang mở! Hãy nhờ chủ phòng tăng số người chơi.',
          });
        }

        const clientId = crypto.randomBytes(8).toString('hex');
        const finalName = guestName || slots[openIdx].name || `Khách ${openIdx + 1}`;
        slots[openIdx].remoteClientId = clientId;
        slots[openIdx].name = finalName;

        room.members.set(clientId, {
          clientId,
          name: finalName,
          isHost: false,
          slotIndex: openIdx,
          disconnected: false,
        });

        broadcast(room, 'room_update', { room: publicRoomSummary(room) });
        return sendJSON(res, 200, {
          clientId,
          slotIndex: openIdx,
          room: publicRoomSummary(room),
        });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/lobby -> Chủ phòng cập nhật cấu hình lobby / khóa-mở slot
    if (req.method === 'POST' && sub === 'lobby') {
      try {
        const body = await readBody(req);
        if (body.clientId !== room.hostClientId) {
          return sendJSON(res, 403, { error: 'Chỉ chủ phòng mới có quyền thay đổi cấu hình.' });
        }
        room.lobby = body.lobby;
        if (typeof body.started === 'boolean') room.started = body.started;

        // Đồng bộ lại danh sách members nếu chủ phòng đá khách hoặc thu nhỏ số lượng người chơi
        const playerCount = Number(room.lobby?.playerCount || 4);
        const activeRemoteIds = new Set();
        for (let i = 0; i < playerCount; i++) {
          const sl = room.lobby.players?.[i];
          if (sl?.remoteClientId) activeRemoteIds.add(sl.remoteClientId);
        }
        for (const [mid, m] of room.members.entries()) {
          if (!m.isHost && !activeRemoteIds.has(mid)) {
            room.members.delete(mid);
            broadcast(room, 'kicked', { reason: 'Chủ phòng đã đóng vị trí của bạn.' }, { onlyClientId: mid });
          }
        }

        broadcast(room, 'room_update', { room: publicRoomSummary(room) }, { excludeClientId: room.hostClientId });
        return sendJSON(res, 200, { ok: true, room: publicRoomSummary(room) });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/rename -> Khách (hoặc Chủ phòng) tự đổi tên của chính mình trong phòng
    if (req.method === 'POST' && sub === 'rename') {
      try {
        const body = await readBody(req);
        const member = room.members.get(body.clientId);
        if (!member) {
          return sendJSON(res, 403, { error: 'Bạn không thuộc phòng này.' });
        }
        const newName = String(body.name || '').trim().slice(0, 16);
        if (!newName) {
          return sendJSON(res, 400, { error: 'Tên không được để trống.' });
        }
        member.name = newName;
        const sl = room.lobby?.players?.[member.slotIndex];
        if (sl) sl.name = newName;
        broadcast(room, 'room_update', { room: publicRoomSummary(room) }, { excludeClientId: body.clientId });
        return sendJSON(res, 200, { ok: true, room: publicRoomSummary(room) });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/customize -> Thành viên tự đổi màu nền & biểu tượng quân cờ
    if (req.method === 'POST' && sub === 'customize') {
      try {
        const body = await readBody(req);
        const member = room.members.get(body.clientId);
        if (!member) {
          return sendJSON(res, 403, { error: 'Bạn không thuộc phòng này.' });
        }
        const targetIdx = member.isHost && typeof body.slotIndex === 'number'
          ? body.slotIndex
          : member.slotIndex;
        const sl = room.lobby?.players?.[targetIdx];
        if (sl) {
          if (typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)) {
            sl.color = body.color;
          }
          if (typeof body.token === 'string' && body.token.length > 0 && body.token.length <= 28000) {
            sl.token = body.token;
          }
        }
        broadcast(room, 'room_update', { room: publicRoomSummary(room) }, { excludeClientId: body.clientId });
        return sendJSON(res, 200, { ok: true, room: publicRoomSummary(room) });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/state -> Chủ phòng phát snapshot trận đấu / sự kiện SFX / modal prompt
    if (req.method === 'POST' && sub === 'state') {
      try {
        const body = await readBody(req);
        if (body.clientId !== room.hostClientId) {
          return sendJSON(res, 403, { error: 'Chỉ chủ phòng mới được phát trạng thái.' });
        }
        if (body.event === 'snapshot') {
          const prevSeq = Number(room.lastSnapshot?.seq || 0);
          const prevMatchId = Number(room.lastSnapshot?.startTime || 0);
          const nextSeq = Number(body.payload?.seq || prevSeq + 1);
          const nextMatchId = Number(body.payload?.startTime || 0);
          const isNewMatch = Boolean(nextMatchId && prevMatchId && nextMatchId !== prevMatchId);
          if (isNewMatch || nextSeq >= prevSeq) {
            room.lastSnapshot = { ...body.payload, seq: nextSeq };
          }
          if (body.engineState) {
            room.lastEngineState = body.engineState;
          }
          room.started = true;
        }
        broadcast(room, body.event || 'snapshot', body.event === 'snapshot' ? room.lastSnapshot : body.payload, { excludeClientId: room.hostClientId });
        return sendJSON(res, 200, { ok: true });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/action -> Người chơi tham gia gửi hành động (đổ xúc xắc, mua đất, xây nhà, trả lời modal...) về Chủ phòng
    if (req.method === 'POST' && sub === 'action') {
      try {
        const body = await readBody(req);
        if (!room.members.has(body.clientId)) {
          return sendJSON(res, 403, { error: 'Bạn không thuộc phòng này.' });
        }
        const member = room.members.get(body.clientId);
        markMemberAlive(body.clientId);
        broadcast(
          room,
          'client_action',
          {
            clientId: body.clientId,
            slotIndex: member.slotIndex,
            action: body.action,
            data: body.data,
          },
          { onlyClientId: room.hostClientId }
        );
        return sendJSON(res, 200, { ok: true });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/rtc -> Chuyển tiếp tín hiệu WebRTC Voice Chat (offer / answer / ice) giữa mọi thành viên
    if (req.method === 'POST' && sub === 'rtc') {
      try {
        const body = await readBody(req);
        if (!room.members.has(body.clientId)) {
          return sendJSON(res, 403, { error: 'Bạn không thuộc phòng này.' });
        }
        const payload = {
          fromClientId: body.clientId,
          signal: body.signal,
        };
        if (body.toClientId) {
          broadcast(room, 'rtc_signal', payload, { onlyClientId: body.toClientId });
        } else {
          broadcast(room, 'rtc_signal', payload, { excludeClientId: body.clientId });
        }
        return sendJSON(res, 200, { ok: true });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/kick -> Chủ phòng kick một thành viên ra khỏi phòng (cả ở Lobby lẫn trong ván đấu)
    if (req.method === 'POST' && sub === 'kick') {
      try {
        const body = await readBody(req);
        if (body.clientId !== room.hostClientId) {
          return sendJSON(res, 403, { error: 'Chỉ chủ phòng mới có quyền kick người chơi.' });
        }
        const targetId = String(body.targetClientId || '');
        if (!targetId || targetId === room.hostClientId) {
          return sendJSON(res, 400, { error: 'Không thể kick chủ phòng.' });
        }
        const targetMember = room.members.get(targetId);
        if (targetMember) {
          room.members.delete(targetId);
          const sl = room.lobby?.players?.[targetMember.slotIndex];
          if (sl && sl.remoteClientId === targetId) {
            sl.remoteClientId = null;
            if (!room.started) sl.mode = 'open';
          }
          broadcast(room, 'kicked', { reason: 'Bạn đã bị Chủ phòng mời ra khỏi phòng.' }, { onlyClientId: targetId });
          const targetRes = room.clients.get(targetId);
          if (targetRes) {
            try { targetRes.end(); } catch {}
            room.clients.delete(targetId);
          }
          broadcast(room, 'room_update', { room: publicRoomSummary(room) });
        }
        return sendJSON(res, 200, { ok: true, room: publicRoomSummary(room) });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // POST /api/rooms/:code/leave -> Rời phòng (CHỈ đóng phòng khi Chủ phòng bấm đóng phòng với explicitClose: true)
    if (req.method === 'POST' && sub === 'leave') {
      try {
        const body = await readBody(req);
        const cid = body.clientId;
        if (cid === room.hostClientId) {
          if (body.explicitClose === true) {
            broadcast(room, 'room_closed', { reason: 'Chủ phòng đã đóng phòng.' }, { excludeClientId: cid });
            rooms.delete(code);
          } else {
            // Chủ phòng chỉ tạm thoát/văng -> giữ nguyên phòng để quay lại!
            const hm = room.members.get(cid);
            if (hm) hm.disconnected = true;
            room.clients.delete(cid);
            broadcast(room, 'host_disconnected', { name: hm?.name || 'Chủ phòng' }, { excludeClientId: cid });
          }
          return sendJSON(res, 200, { ok: true });
        }
        const member = room.members.get(cid);
        if (member) {
          if (room.started) {
            // Nếu ván đấu đang chạy: đánh dấu mất kết nối & giữ chỗ để người chơi có thể vào lại tiếp tục
            member.disconnected = true;
            room.clients.delete(cid);
            broadcast(room, 'member_disconnected', { clientId: cid, slotIndex: member.slotIndex, name: member.name });
            broadcast(room, 'room_update', { room: publicRoomSummary(room) });
          } else {
            room.members.delete(cid);
            const sl = room.lobby?.players?.[member.slotIndex];
            if (sl && sl.remoteClientId === cid) {
              sl.remoteClientId = null;
            }
            broadcast(room, 'member_left', { clientId: cid, slotIndex: member.slotIndex, name: member.name });
            broadcast(room, 'room_update', { room: publicRoomSummary(room) });
          }
        }
        return sendJSON(res, 200, { ok: true });
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    // GET /api/rooms/:code/events?clientId=... -> Kênh SSE thời gian thực
    if (req.method === 'GET' && sub === 'events') {
      const clientId = parsedUrl.searchParams.get('clientId') || '';
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      room.clients.set(clientId, res);
      markMemberAlive(clientId);
      res.write(`event: connected\ndata: ${JSON.stringify({ room: publicRoomSummary(room), snapshot: room.lastSnapshot })}\n\n`);

      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
        }
      }, 12000);

      req.on('close', () => {
        clearInterval(keepAlive);
        if (room.clients.get(clientId) === res) {
          room.clients.delete(clientId);
          // KHÓA CỨNG thành viên trong phòng: KHÔNG bao giờ tự báo văng hay đẩy khỏi phòng khi SSE rớt tạm thời.
          // Trình duyệt sẽ âm thầm nối lại SSE / đồng bộ qua /sync và P2P DataChannel mà không gián đoạn ván đấu.
        }
      });
      return;
    }
  }

  // ==================== PHỤC VỤ FILE TĨNH ====================
  let filePath = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': pathname === '/sw.js' ? 'no-store' : 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLanIPv4();
  console.log(`Co Ty Phu Viet Nam - Bon Mua dang chay tai:`);
  console.log(`  - Local: http://localhost:${PORT}`);
  console.log(`  - Mang LAN (gui cho ban be cung Wi-Fi): http://${ip}:${PORT}`);
});
