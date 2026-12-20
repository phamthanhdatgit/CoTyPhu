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

  // API: Tạo phòng mới
  if (req.method === 'POST' && pathname === '/api/rooms') {
    try {
      const body = await readBody(req);
      const code = generateRoomCode();
      const hostClientId = crypto.randomBytes(8).toString('hex');
      const room = {
        code,
        hostClientId,
        started: false,
        lobby: body.lobby || {},
        lastSnapshot: null,
        members: new Map(),
        clients: new Map(),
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

    // POST /api/rooms/:code/join -> người khác tham gia phòng
    if (req.method === 'POST' && sub === 'join') {
      try {
        const body = await readBody(req);
        if (room.started) {
          return sendJSON(res, 409, { error: 'Phòng này đã bắt đầu ván đấu.' });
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
            error: 'Phòng hiện không còn chỗ trống đang mở! Hãy nhờ chủ phòng mở thêm slot "Mở mời" hoặc tăng số người chơi.',
          });
        }

        const clientId = crypto.randomBytes(8).toString('hex');
        const guestName = String(body.name || '').trim().slice(0, 16) || slots[openIdx].name || `Khách ${openIdx + 1}`;
        slots[openIdx].remoteClientId = clientId;
        slots[openIdx].name = guestName;

        room.members.set(clientId, {
          clientId,
          name: guestName,
          isHost: false,
          slotIndex: openIdx,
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

    // POST /api/rooms/:code/state -> Chủ phòng phát snapshot trận đấu / sự kiện SFX / modal prompt
    if (req.method === 'POST' && sub === 'state') {
      try {
        const body = await readBody(req);
        if (body.clientId !== room.hostClientId) {
          return sendJSON(res, 403, { error: 'Chỉ chủ phòng mới được phát trạng thái.' });
        }
        if (body.event === 'snapshot') {
          room.lastSnapshot = body.payload;
          room.started = true;
        }
        broadcast(room, body.event || 'snapshot', body.payload, { excludeClientId: room.hostClientId });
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

    // POST /api/rooms/:code/leave -> Rời phòng
    if (req.method === 'POST' && sub === 'leave') {
      try {
        const body = await readBody(req);
        const cid = body.clientId;
        if (cid === room.hostClientId) {
          broadcast(room, 'room_closed', { reason: 'Chủ phòng đã đóng phòng.' }, { excludeClientId: cid });
          rooms.delete(code);
          return sendJSON(res, 200, { ok: true });
        }
        const member = room.members.get(cid);
        if (member) {
          room.members.delete(cid);
          const sl = room.lobby?.players?.[member.slotIndex];
          if (sl && sl.remoteClientId === cid) {
            sl.remoteClientId = null;
          }
          broadcast(room, 'member_left', { clientId: cid, slotIndex: member.slotIndex, name: member.name });
          broadcast(room, 'room_update', { room: publicRoomSummary(room) });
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
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ room: publicRoomSummary(room), snapshot: room.lastSnapshot })}\n\n`);
      room.clients.set(clientId, res);

      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
        }
      }, 20000);

      req.on('close', () => {
        clearInterval(keepAlive);
        room.clients.delete(clientId);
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
      'Cache-Control': 'no-cache',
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
