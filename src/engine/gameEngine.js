// Game Engine — Cờ Tỷ Phú Việt Nam: Phiên bản Bốn Mùa (GDD v1.2)
import { BOARD_TILES, COLOR_GROUPS } from '../data/boardData.js';
import { KHIVAN_CARDS, COHOI_CARDS } from '../data/cardsData.js';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isSpecialRoll(values, diceCount) {
  if (diceCount === 2) {
    const [a, b] = values;
    return a === b || (a === 1 && b === 6) || (a === 6 && b === 1);
  }
  // 3 xúc xắc: bộ ba (1,1,1)..(6,6,6) HOẶC có đồng thời ít nhất một mặt 1 và một mặt 6
  const [a, b, c] = values;
  const allSame = a === b && b === c;
  const has1And6 = values.includes(1) && values.includes(6);
  return allSame || has1And6;
}

export class GameEngine {
  constructor(config, hooks) {
    this.config = {
      season: config.season || 'spring',
      diceCount: config.diceCount || 2,
      afkEnabled: config.afkEnabled !== false,
      afkSeconds: config.afkSeconds || 25,
      endMode: config.endMode || 'survival', // 'survival' | 'timed'
      timeLimitMinutes: config.timeLimitMinutes || 60,
    };
    this.hooks = hooks; // callbacks để UI render, chạy animation, âm thanh, hiện modal

    this.players = (config.players || []).map((p, idx) => ({
      id: idx,
      name: p.name,
      color: p.color,
      token: p.token,
      isBot: Boolean(p.isBot),
      remoteClientId: p.remoteClientId || null,
      money: 5000,
      pos: 0,
      laps: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: [], // chứa object lá bài để trả đúng bộ khi dùng
      bankrupt: false,
      passedStartSinceLock: false,
      hadSpecialBeforeJail: false,
      luck: {
        rolls: 0,
        specialHits: 0,
        dryStreak: 0,
        totalDiceSum: 0,
        cardBalance: 0, // +1 khi bốc thẻ tốt, -1 khi bốc thẻ xấu
      },
    }));

    this.tileStates = BOARD_TILES.map((t) => ({
      id: t.id,
      ownerId: null,
      houses: 0, // 0..4 là nhà, 5 là Biệt thự
      mortgaged: false,
      lastBuiltLap: -1,
    }));

    this.khivanDeck = shuffle(KHIVAN_CARDS);
    this.khivanDiscard = [];
    this.cohoiDeck = shuffle(COHOI_CARDS);
    this.cohoiDiscard = [];

    this.tradeoffLocked = false;
    this.currentPlayerIndex = 0;
    this.turnNumber = 1;
    this.turnSpecialCount = 0;
    this.lastDiceValues = Array(this.config.diceCount).fill(1);
    this.lastDiceSum = this.config.diceCount;
    this.phase = 'IDLE'; // IDLE | WAITING_ROLL | ANIMATING | RESOLVING | GAME_OVER
    this.isBusy = false;
    this.gameOver = false;
    this.winner = null;
    this.startTime = Date.now();
    this.logs = [];
  }

  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  getAlivePlayers() {
    return this.players.filter((p) => !p.bankrupt);
  }

  addLog(message, type = 'info') {
    const entry = {
      id: Date.now() + Math.random(),
      turn: this.turnNumber,
      message,
      type,
    };
    this.logs.unshift(entry);
    if (this.logs.length > 120) this.logs.pop();
    this.hooks.onLog?.(entry);
  }

  emitState() {
    this.hooks.onStateChange?.(this);
  }

  // ==================== TRUY VẤN TÀI SẢN & TIỀN THUÊ ====================
  getGroupTileIds(group) {
    return BOARD_TILES.filter((t) => t.group === group).map((t) => t.id);
  }

  hasFullColorSet(ownerId, group) {
    if (ownerId === null || ownerId === undefined) return false;
    const ids = this.getGroupTileIds(group);
    return ids.every((id) => this.tileStates[id].ownerId === ownerId);
  }

  countOwnedByType(ownerId, type) {
    return BOARD_TILES.filter(
      (t) => t.type === type && this.tileStates[t.id].ownerId === ownerId && !this.tileStates[t.id].mortgaged
    ).length;
  }

  calculateRent(tileId, diceSum = this.lastDiceSum) {
    const tile = BOARD_TILES[tileId];
    const st = this.tileStates[tileId];
    if (st.ownerId === null || st.mortgaged) return { amount: 0, reason: st.mortgaged ? 'mortgaged' : 'unowned' };

    const owner = this.players[st.ownerId];
    if (owner.bankrupt) return { amount: 0, reason: 'bankrupt' };
    if (owner.inJail) return { amount: 0, reason: 'owner_in_jail' };

    if (tile.type === 'property') {
      const fullSet = this.hasFullColorSet(owner.id, tile.group);
      if (st.houses === 0) {
        return {
          amount: fullSet ? tile.rents[1] : tile.rents[0],
          reason: fullSet ? 'monopoly_empty' : 'empty',
          fullSet,
        };
      }
      // 1..4 nhà -> rents[2..5], Biệt thự (5) -> rents[6]
      const base = tile.rents[st.houses + 1];
      const finalAmount = fullSet ? Math.round(base * 1.5) : base;
      return {
        amount: finalAmount,
        reason: fullSet ? 'monopoly_built' : 'built',
        fullSet,
      };
    }

    if (tile.type === 'transport') {
      const count = Math.max(1, this.countOwnedByType(owner.id, 'transport'));
      return { amount: 500 * Math.pow(2, count - 1), reason: 'transport', count };
    }

    if (tile.type === 'company') {
      const count = Math.max(1, this.countOwnedByType(owner.id, 'company'));
      const mult = count >= 2 ? 200 : 100;
      return { amount: mult * diceSum, reason: 'company', count, mult };
    }

    return { amount: 0, reason: 'none' };
  }

  getPlayerNetWorth(player) {
    if (player.bankrupt) return 0;
    let total = player.money;
    this.tileStates.forEach((st, idx) => {
      if (st.ownerId === player.id) {
        const t = BOARD_TILES[idx];
        total += st.mortgaged ? t.mortgage : t.price;
        if (st.houses > 0 && t.buildCost) {
          total += st.houses * t.buildCost;
        }
      }
    });
    return total;
  }

  getMaxLiquidationValue(player) {
    let total = player.money;
    this.tileStates.forEach((st, idx) => {
      if (st.ownerId === player.id) {
        const t = BOARD_TILES[idx];
        if (st.houses > 0 && t.buildCost) {
          total += st.houses * t.buildCost;
        }
        if (!st.mortgaged && t.mortgage) {
          total += t.mortgage;
        }
      }
    });
    return total;
  }

  getTradeoffResetProgress() {
    const alive = this.getAlivePlayers();
    const done = alive.filter((p) => p.passedStartSinceLock).length;
    return { done, total: alive.length, locked: this.tradeoffLocked };
  }

  markPassedStartForTradeoff(player) {
    if (!this.tradeoffLocked) return;
    player.passedStartSinceLock = true;
    const alive = this.getAlivePlayers();
    if (alive.every((p) => p.passedStartSinceLock)) {
      this.tradeoffLocked = false;
      this.addLog('⚡ Toàn bộ người chơi đã qua Trạm XP — cả 2 ô Đánh đổi đã MỞ KHÓA trở lại!', 'special');
      this.hooks.onToast?.('⚡ Ô Đánh đổi đã mở khóa trở lại!', 'special');
    }
  }

  // ==================== BẮT ĐẦU & VÒNG LẶP LƯỢT ====================
  startGame() {
    this.startTime = Date.now();
    this.addLog(`🎉 Ván đấu bắt đầu! ${this.players.length} người chơi, chế độ ${this.config.diceCount} xúc xắc.`, 'special');
    this.beginTurn();
  }

  async beginTurn() {
    if (this.gameOver) return;
    if (this.checkTimeLimitEnded()) return;

    const p = this.currentPlayer;
    if (p.bankrupt) {
      this.advanceToNextPlayer();
      return;
    }

    this.turnSpecialCount = 0;
    this.phase = 'WAITING_ROLL';
    this.isBusy = false;
    this.emitState();
    this.hooks.onTurnStart?.(p);

    if (p.isBot) {
      await this.delay(750);
      await this.runBotTurnStart(p);
    }
  }

  async runBotTurnStart(bot) {
    if (this.gameOver || this.currentPlayer.id !== bot.id || this.phase !== 'WAITING_ROLL') return;

    // Bot chuộc đất nếu dư tiền nhiều
    this.tileStates.forEach((st, id) => {
      if (st.ownerId === bot.id && st.mortgaged) {
        const tile = BOARD_TILES[id];
        if (bot.money >= tile.mortgage + 1800) {
          this.redeemProperty(bot.id, id);
        }
      }
    });

    // Nếu đang ở tù
    if (bot.inJail) {
      if (bot.jailFreeCards.length > 0) {
        await this.useJailFreeCard(bot.id);
        await this.delay(500);
        await this.rollDice();
        return;
      }
      if (bot.money >= 2400 && bot.jailTurns === 0) {
        await this.payJailBail(bot.id);
        if (this.phase === 'WAITING_ROLL' && this.currentPlayer.id === bot.id) {
          await this.delay(500);
          await this.rollDice();
        }
        return;
      }
    }

    await this.rollDice();
  }

  // ==================== HÀNH ĐỘNG TRONG TÙ ====================
  async useJailFreeCard(playerId) {
    const p = this.players[playerId];
    if (!p || !p.inJail || p.jailFreeCards.length === 0) return false;
    const card = p.jailFreeCards.pop();
    if (card.deck === 'khivan') this.khivanDiscard.push(card);
    else this.cohoiDiscard.push(card);

    p.inJail = false;
    p.jailTurns = 0;
    p.hadSpecialBeforeJail = false;
    this.hooks.onSound?.('jailFree');
    this.addLog(`🔓 ${p.name} dùng "${card.title}" thoát tù miễn phí!`, 'good');
    this.hooks.onToast?.(`🔓 ${p.name} đã thoát tù miễn phí!`, 'good');
    this.emitState();
    return true;
  }

  async payJailBail(playerId) {
    const p = this.players[playerId];
    if (!p || !p.inJail || p.money < 1000) return false;

    p.money -= 1000;
    p.inJail = false;
    p.jailTurns = 0;
    const canRollImmediately = p.hadSpecialBeforeJail;
    p.hadSpecialBeforeJail = false;

    this.hooks.onSound?.('jailFree');
    this.hooks.onMoneyEffect?.(p.id, -1000);

    if (canRollImmediately) {
      this.addLog(`🔓 ${p.name} nộp bảo lãnh $1000 (có tổ hợp đặc biệt trước khi vào tù) — được đổ tiếp ngay!`, 'good');
      this.hooks.onToast?.(`${p.name} nộp $1000 thoát tù & đổ ngay!`, 'good');
      this.emitState();
      return true;
    }

    // Theo GDD 6.2: Trả $1000 để đi lại ở lượt tiếp theo
    this.addLog(`🔓 ${p.name} nộp bảo lãnh $1000, ra khỏi tù và sẽ đi lại từ lượt tiếp theo.`, 'info');
    this.hooks.onToast?.(`${p.name} đã nộp $1000 bảo lãnh!`, 'info');
    this.emitState();
    await this.delay(500);
    this.endTurn();
    return true;
  }

  // ==================== SINH XÚC XẮC CÂN BẰNG VẬN MAY (PRD) ====================
  _ensureLuck(player) {
    if (!player.luck) {
      player.luck = { rolls: 0, specialHits: 0, dryStreak: 0, totalDiceSum: 0, cardBalance: 0 };
    }
    return player.luck;
  }

  _rollRawDice() {
    return Array.from({ length: this.config.diceCount }, () => 1 + Math.floor(Math.random() * 6));
  }

  _generateBalancedDice(player) {
    const dc = this.config.diceCount;
    const expectedRate = dc === 2 ? 8 / 36 : 36 / 216;
    const expectedMean = dc * 3.5;
    const luck = this._ensureLuck(player);

    // 1. Sinh 2 mẫu thô và ưu tiên mẫu giúp điểm trung bình của người chơi gần với mức chuẩn (giảm lệch quá cao/quá thấp)
    let values = this._rollRawDice();
    if (luck.rolls >= 3) {
      const avgSoFar = luck.totalDiceSum / luck.rolls;
      const diff = avgSoFar - expectedMean;
      if (Math.abs(diff) > 0.75) {
        const alt = this._rollRawDice();
        const s1 = values.reduce((a, b) => a + b, 0);
        const s2 = alt.reduce((a, b) => a + b, 0);
        // Nếu đang có trung bình thấp -> ưu tiên tổng cao hơn; nếu đang quá cao -> ưu tiên tổng thấp hơn
        if ((diff < 0 && s2 > s1) || (diff > 0 && s2 < s1)) {
          values = alt;
        }
      }
    }

    let special = isSpecialRoll(values, dc);
    const currentRate = luck.rolls >= 3 ? luck.specialHits / luck.rolls : expectedRate;

    // 2. Cân bằng tỷ lệ Tổ hợp đặc biệt giữa các người chơi
    if (special) {
      // Nếu người này đang đỏ vượt trội so với chuẩn (hoặc vừa có 1 chuỗi) -> giảm nhẹ xác suất đỏ liên tiếp
      if (luck.rolls >= 4 && currentRate > expectedRate + 0.08 && Math.random() < 0.45) {
        for (let tries = 0; tries < 8; tries++) {
          const cand = this._rollRawDice();
          if (!isSpecialRoll(cand, dc)) {
            values = cand;
            special = false;
            break;
          }
        }
      }
    } else if (this.turnSpecialCount < 2) {
      // Không bao giờ ép ra lần đặc biệt thứ 3 (tránh oan vào tù).
      // Nếu người này đang xui dài (nhiều lượt không ra đặc biệt) -> tăng dần xác suất bù công bằng
      const dryBoost = luck.dryStreak >= 5 ? Math.min(0.32, (luck.dryStreak - 4) * 0.06) : 0;
      const underAvgBoost = luck.rolls >= 5 && currentRate < expectedRate - 0.07 ? 0.10 : 0;
      if (Math.random() < dryBoost + underAvgBoost) {
        for (let tries = 0; tries < 24; tries++) {
          const cand = this._rollRawDice();
          if (isSpecialRoll(cand, dc)) {
            values = cand;
            special = true;
            break;
          }
        }
      }
    }

    // Cập nhật thống kê vận may của người chơi
    const sum = values.reduce((a, b) => a + b, 0);
    luck.rolls += 1;
    luck.totalDiceSum += sum;
    if (special) {
      luck.specialHits += 1;
      luck.dryStreak = 0;
    } else {
      luck.dryStreak += 1;
    }

    return { values, sum, special };
  }

  // ==================== ĐỔ XÚC XẮC & DI CHUYỂN ====================
  async rollDice(isAutoRoll = false) {
    if (this.gameOver || this.isBusy || this.phase !== 'WAITING_ROLL') return;
    this.isBusy = true;
    this.phase = 'ANIMATING';
    this.hooks.onStopTimer?.();

    const p = this.currentPlayer;
    const { values, sum, special } = this._generateBalancedDice(p);

    this.lastDiceValues = values;
    this.lastDiceSum = sum;

    this.hooks.onSound?.('diceRoll');
    await this.hooks.onDiceRoll?.(values, special);

    if (special) {
      this.hooks.onSound?.('specialRoll');
      this.hooks.onCelebrate?.('special');
    }

    const rollText = `${values.join(' + ')} = ${sum}`;
    if (isAutoRoll) {
      this.addLog(`⏰ Hết giờ! Hệ thống tự động đổ giúp ${p.name}: [${rollText}]${special ? ' ⭐ ĐẶC BIỆT!' : ''}`, 'warn');
    } else {
      this.addLog(`🎲 ${p.name} đổ được [${rollText}]${special ? ' ⭐ TỔ HỢP ĐẶC BIỆT!' : ''}`, special ? 'special' : 'info');
    }

    // Xử lý nếu đang ở tù
    if (p.inJail) {
      if (special) {
        p.inJail = false;
        p.jailTurns = 0;
        p.hadSpecialBeforeJail = false;
        this.hooks.onSound?.('jailFree');
        this.addLog(`🎉 ${p.name} đổ trúng tổ hợp đặc biệt trong tù — thoát tù miễn phí và tiến ${sum} bước!`, 'good');
        this.hooks.onToast?.(`🎉 ${p.name} thoát tù nhờ tổ hợp đặc biệt!`, 'good');
        this.emitState();
        await this.movePlayerSteps(p, sum, { allowStartBonus: true });
        await this.resolveCurrentTile(p, { earnedBonusRoll: false });
        return;
      }

      p.jailTurns += 1;
      if (p.jailTurns >= 3) {
        p.inJail = false;
        p.jailTurns = 0;
        p.hadSpecialBeforeJail = false;
        this.hooks.onSound?.('jailFree');
        this.addLog(`🔓 ${p.name} đã hết 3 lượt giam — tự do và đi ngay ${sum} bước!`, 'good');
        this.hooks.onToast?.(`🔓 ${p.name} mãn hạn tù, tiến ${sum} bước!`, 'good');
        this.emitState();
        await this.movePlayerSteps(p, sum, { allowStartBonus: true });
        await this.resolveCurrentTile(p, { earnedBonusRoll: false });
        return;
      }

      this.addLog(`⛓️ ${p.name} chưa ra tổ hợp đặc biệt (lượt tù ${p.jailTurns}/3).`, 'warn');
      this.emitState();
      await this.delay(700);
      this.endTurn();
      return;
    }

    // Di chuyển bình thường — kiểm tra chuỗi 3 lần đặc biệt liên tiếp
    if (special) {
      this.turnSpecialCount += 1;
      if (this.turnSpecialCount >= 3) {
        this.addLog(`🚨 ${p.name} đổ tổ hợp đặc biệt 3 LẦN LIÊN TIẾP! Hủy di chuyển và vào tù ngay!`, 'danger');
        this.hooks.onToast?.(`🚨 3 lần đặc biệt liên tiếp! ${p.name} vào tù!`, 'danger');
        await this.sendToJail(p, { fromTripleSpecial: true });
        this.endTurn();
        return;
      }
    }

    await this.movePlayerSteps(p, sum, { allowStartBonus: true });
    await this.resolveCurrentTile(p, { earnedBonusRoll: special });
  }

  async movePlayerSteps(player, steps, { allowStartBonus = true } = {}) {
    const direction = steps >= 0 ? 1 : -1;
    const count = Math.abs(steps);

    for (let i = 0; i < count; i++) {
      const nextPos = (player.pos + direction + 56) % 56;
      player.pos = nextPos;
      this.hooks.onSound?.('step', i);
      this.emitState();

      if (direction > 0 && nextPos === 0 && allowStartBonus) {
        player.laps += 1;
        player.money += 3000;
        this.hooks.onSound?.('passStart');
        this.hooks.onMoneyEffect?.(player.id, 3000);
        this.hooks.onCelebrate?.('gold');
        this.addLog(`🏁 ${player.name} qua Trạm Xuất phát (Vòng ${player.laps}) — nhận +$3000!`, 'good');
        if (player.laps === 1) {
          this.hooks.onToast?.(`🔓 ${player.name} đã mở khóa quyền MUA TÀI SẢN!`, 'special');
        } else if (player.laps === 2) {
          this.hooks.onToast?.(`🏗️ ${player.name} đã mở khóa quyền XÂY NHÀ!`, 'special');
        }
        this.markPassedStartForTradeoff(player);
        this.emitState();
      }
      await this.delay(145);
    }
  }

  async jumpPlayerTo(player, targetTileId, { allowStartBonus = true } = {}) {
    const steps = (targetTileId - player.pos + 56) % 56 || 56;
    await this.movePlayerSteps(player, steps, { allowStartBonus });
  }

  async sendToJail(player, { fromTripleSpecial = false, hadSpecialBefore = false } = {}) {
    player.pos = 14;
    player.inJail = true;
    player.jailTurns = 0;
    player.hadSpecialBeforeJail = fromTripleSpecial ? false : hadSpecialBefore;
    this.hooks.onSound?.('jail');
    this.emitState();
    await this.delay(650);
  }

  // ==================== XỬ LÝ Ô ĐÍCH ====================
  async resolveCurrentTile(player, { earnedBonusRoll = false, fromTradeoff = false } = {}) {
    if (this.gameOver || player.bankrupt) {
      this.endTurn();
      return;
    }

    this.phase = 'RESOLVING';
    const tile = BOARD_TILES[player.pos];
    const st = this.tileStates[player.pos];

    switch (tile.type) {
      case 'start':
      case 'jail':
      case 'parking':
        // Đã xử lý thưởng Trạm XP khi đi qua/dừng ở movePlayerSteps
        break;

      case 'gotojail':
        this.addLog(`🚔 ${player.name} đáp ô Vào tù — chuyển thẳng sang ô 14 (tài sản bị vô hiệu hóa)!`, 'danger');
        this.hooks.onToast?.(`🚔 ${player.name} bị tống vào tù!`, 'danger');
        await this.sendToJail(player, { fromTripleSpecial: false, hadSpecialBefore: earnedBonusRoll });
        this.endTurn();
        return;

      case 'tax':
        this.addLog(`🧾 ${player.name} đáp ${tile.name} — nộp -$${tile.amount} cho Ngân hàng.`, 'warn');
        await this.chargePlayer(player, tile.amount, null, tile.name);
        break;

      case 'khivan':
      case 'cohoi': {
        const card = this.drawCard(tile.type, player);
        this.hooks.onSound?.('cardFlip');
        await this.hooks.onShowCard?.(player, card);
        const movedAgain = await this.applyCardEffect(player, card, earnedBonusRoll);
        if (movedAgain) return; // đã tự xử lý ô đích mới & kết thúc lượt
        break;
      }

      case 'tradeoff':
        if (this.tradeoffLocked) {
          this.addLog(`🔒 ${player.name} đáp ${tile.name} nhưng ô Đánh đổi đang KHÓA chung toàn bàn.`, 'info');
          this.hooks.onToast?.('🔒 Ô Đánh đổi đang tạm khóa!', 'info');
        } else if (player.money < 3000) {
          this.addLog(`⚡ ${player.name} đáp ${tile.name} nhưng không đủ $3000 để kích hoạt.`, 'info');
        } else {
          const stepsChosen = await this.askTradeoffChoice(player);
          if (stepsChosen && stepsChosen > 0) {
            player.money -= 3000;
            this.hooks.onSound?.('tradeoff');
            this.hooks.onMoneyEffect?.(player.id, -3000);
            this.tradeoffLocked = true;
            this.players.forEach((pl) => { pl.passedStartSinceLock = false; });
            this.addLog(`⚡ ${player.name} trả $3000 kích hoạt Đánh đổi — tiến ${stepsChosen} bước (khóa cả 2 ô Đánh đổi)!`, 'special');
            this.emitState();
            await this.movePlayerSteps(player, stepsChosen, { allowStartBonus: false });
            await this.resolveCurrentTile(player, { earnedBonusRoll, fromTradeoff: true });
            return;
          }
        }
        break;

      case 'property':
      case 'transport':
      case 'company':
        await this.resolveAssetTile(player, tile, st);
        break;
    }

    if (this.gameOver) return;
    if (this.checkVictoryCondition()) return;

    // Nếu còn sống và có thưởng đổ thêm lượt hợp lệ (và không bị vào tù)
    if (!player.bankrupt && !player.inJail && earnedBonusRoll) {
      this.addLog(`⭐ ${player.name} được thưởng thêm 1 lượt đổ xúc xắc!`, 'special');
      this.hooks.onToast?.(`⭐ ${player.name} được đổ thêm lượt!`, 'special');
      this.phase = 'WAITING_ROLL';
      this.isBusy = false;
      this.emitState();
      this.hooks.onTurnStart?.(player, { isBonusRoll: true });
      if (player.isBot) {
        await this.delay(850);
        await this.rollDice();
      }
      return;
    }

    await this.delay(450);
    this.endTurn();
  }

  async resolveAssetTile(player, tile, st) {
    // 1. Ô vô chủ
    if (st.ownerId === null) {
      if (player.laps < 1) {
        this.addLog(`🚫 Vòng 1 chưa qua Trạm XP — ${player.name} chưa được mua ${tile.name}.`, 'info');
        return;
      }
      if (player.money < tile.price) {
        this.addLog(`💸 ${player.name} không đủ $${tile.price} để mua ${tile.name}.`, 'info');
        return;
      }
      const wantBuy = await this.askBuyProperty(player, tile);
      if (wantBuy) {
        player.money -= tile.price;
        st.ownerId = player.id;
        st.houses = 0;
        st.mortgaged = false;
        st.lastBuiltLap = -1;
        this.hooks.onSound?.('buyProperty');
        this.hooks.onMoneyEffect?.(player.id, -tile.price);
        this.addLog(`🏡 ${player.name} đã mua ${tile.name} với giá $${tile.price}!`, 'good');
        if (tile.type === 'property' && this.hasFullColorSet(player.id, tile.group)) {
          this.hooks.onCelebrate?.('celebrate');
          this.addLog(`👑 ${player.name} đã gom ĐỦ BỘ MÀU ${COLOR_GROUPS[tile.group].name}!`, 'special');
          this.hooks.onToast?.(`👑 ${player.name} đủ bộ màu ${COLOR_GROUPS[tile.group].name}!`, 'special');
        }
        this.emitState();
      }
      return;
    }

    // 2. Ô của chính mình -> Xây nhà (chỉ áp dụng cho ô Tỉnh/TP, chưa cầm cố, từ vòng 2 trở đi)
    if (st.ownerId === player.id) {
      if (tile.type !== 'property' || st.mortgaged || st.houses >= 5) return;
      if (player.laps < 2) {
        this.addLog(`🏗️ ${player.name} về lại ${tile.name} (cần qua Trạm XP lần 2 để mở khóa xây nhà).`, 'info');
        return;
      }
      const isFirstBuild = st.houses === 0;
      if (!isFirstBuild && player.laps <= st.lastBuiltLap) {
        this.addLog(`🏗️ ${tile.name} đã xây trong vòng này — cần qua Trạm XP vòng mới để xây tiếp.`, 'info');
        return;
      }
      if (player.money < tile.buildCost) return;

      const maxCanBuild = isFirstBuild
        ? Math.min(2, Math.floor(player.money / tile.buildCost))
        : 1;
      if (maxCanBuild <= 0) return;

      const buildCount = await this.askBuildHouses(player, tile, st, maxCanBuild);
      if (buildCount > 0) {
        const totalCost = buildCount * tile.buildCost;
        player.money -= totalCost;
        st.houses += buildCount;
        st.lastBuiltLap = player.laps;
        this.hooks.onMoneyEffect?.(player.id, -totalCost);

        if (st.houses === 5) {
          this.hooks.onSound?.('buildVilla');
          this.hooks.onCelebrate?.('gold');
          this.addLog(`🏰 ${player.name} nâng cấp ${tile.name} lên BIỆT THỰ (-$${totalCost})!`, 'special');
          this.hooks.onToast?.(`🏰 ${player.name} xây Biệt thự tại ${tile.name}!`, 'special');
        } else {
          this.hooks.onSound?.('buildHouse');
          this.addLog(`🏠 ${player.name} xây thêm ${buildCount} nhà tại ${tile.name} (tổng ${st.houses} nhà, -$${totalCost}).`, 'good');
        }
        this.emitState();
      }
      return;
    }

    // 3. Ô của người chơi khác -> Trả tiền thuê + Cơ chế Mua lại (2x) / Đấu giá (1.5x)
    const owner = this.players[st.ownerId];
    const rentInfo = this.calculateRent(tile.id, this.lastDiceSum);

    if (rentInfo.reason === 'owner_in_jail') {
      this.addLog(`⛓️ Chủ đất ${owner.name} đang ở tù — tài sản ${tile.name} bị vô hiệu hóa, ${player.name} được miễn tiền thuê!`, 'good');
      this.hooks.onToast?.(`Chủ đất đang ở tù — miễn tiền thuê!`, 'good');
    } else if (rentInfo.reason === 'mortgaged') {
      this.addLog(`📜 ${tile.name} đang cầm cố — ${player.name} không phải trả tiền thuê.`, 'info');
    } else if (rentInfo.amount > 0) {
      this.addLog(`💵 ${player.name} trả tiền thuê $${rentInfo.amount} tại ${tile.name} cho ${owner.name}.`, 'warn');
      await this.chargePlayer(player, rentInfo.amount, owner.id, `Tiền thuê ${tile.name}`);
    }

    // Nếu người chơi vẫn còn sống & là ô Tỉnh/TP đất trống chưa cầm cố & người đáp đã qua vòng 1
    if (!player.bankrupt && tile.type === 'property' && st.houses === 0 && !st.mortgaged && player.laps >= 1 && st.ownerId === owner.id) {
      await this.handleTakeoverOrAuction(player, owner, tile, st);
    }
  }

  // ==================== MUA LẠI TRỰC TIẾP (2×) ====================
  async handleTakeoverOrAuction(challenger, owner, tile, st) {
    const directPrice = tile.price * 2;
    const canDirect = challenger.money >= directPrice;
    if (!canDirect) return;

    const action = await this.askTakeoverChoice(challenger, owner, tile, { directPrice, canDirect });

    if (action === 'direct' && challenger.money >= directPrice) {
      const accepted = await this.askOwnerDirectSale(owner, challenger, tile, directPrice);
      if (accepted) {
        challenger.money -= directPrice;
        owner.money += directPrice;
        st.ownerId = challenger.id;
        st.lastBuiltLap = -1;
        this.hooks.onSound?.('buyProperty');
        this.hooks.onMoneyEffect?.(challenger.id, -directPrice);
        this.hooks.onMoneyEffect?.(owner.id, directPrice);
        this.addLog(`🤝 ${challenger.name} mua lại trực tiếp ${tile.name} từ ${owner.name} với giá $${directPrice}!`, 'special');
        this.hooks.onToast?.(`🤝 ${challenger.name} mua lại ${tile.name}!`, 'special');
        this.emitState();
      } else {
        this.addLog(`❌ ${owner.name} từ chối bán trực tiếp ${tile.name}.`, 'info');
      }
    }
  }

  async runAuction(owner, tile, startPrice) {
    const bidders = this.getAlivePlayers().filter((p) => p.id !== owner.id && p.money >= startPrice);
    if (bidders.length === 0) return null;

    // Nếu có ít nhất 1 người thật trong danh sách đấu giá -> mở UI modal đấu giá tương tác
    if (bidders.some((b) => !b.isBot)) {
      return await this.hooks.onRunAuctionModal?.(owner, tile, startPrice, bidders, this);
    }

    // Nếu toàn Bot -> chạy đấu giá tự động nhanh
    let highestBid = 0;
    let highestBidder = null;
    const maxWilling = new Map();
    bidders.forEach((bot) => {
      const sameGroupOwned = this.getGroupTileIds(tile.group).filter((id) => this.tileStates[id].ownerId === bot.id).length;
      const mult = sameGroupOwned > 0 ? 2.1 : 1.7;
      const cap = Math.min(bot.money - 400, Math.floor((tile.price * mult) / 50) * 50);
      maxWilling.set(bot.id, cap);
    });

    let active = [...bidders];
    let currentMin = startPrice;
    while (active.length > 0) {
      let anyBidThisRound = false;
      for (const bot of [...active]) {
        if (highestBidder && highestBidder.id === bot.id) continue;
        const cap = maxWilling.get(bot.id) || 0;
        if (cap >= currentMin) {
          highestBid = currentMin;
          highestBidder = bot;
          currentMin = highestBid + 100;
          anyBidThisRound = true;
        } else {
          active = active.filter((b) => b.id !== bot.id);
        }
      }
      if (!anyBidThisRound || active.length <= 1) break;
    }

    return highestBidder ? { winnerId: highestBidder.id, bid: highestBid } : null;
  }

  // ==================== BỘ BÀI 60 LÁ KHÍ VẬN & CƠ HỘI (CÂN BẰNG VẬN MAY) ====================
  _classifyCardLuck(card) {
    const t = card?.effect?.type;
    if (t === 'bank_gain' || t === 'gain_each' || t === 'jail_free') return 1;
    if (t === 'jump_to' && card.effect.target === 0) return 1;
    if (t === 'bank_pay' || t === 'pay_each' || t === 'go_to_jail') return -1;
    return 0;
  }

  drawCard(deckType, player = null) {
    let deck = deckType === 'khivan' ? this.khivanDeck : this.cohoiDeck;
    let discard = deckType === 'khivan' ? this.khivanDiscard : this.cohoiDiscard;
    if (deck.length === 0) {
      const reshuffled = shuffle(discard);
      if (deckType === 'khivan') {
        this.khivanDeck = reshuffled;
        this.khivanDiscard = [];
        deck = this.khivanDeck;
        discard = this.khivanDiscard;
      } else {
        this.cohoiDeck = reshuffled;
        this.cohoiDiscard = [];
        deck = this.cohoiDeck;
        discard = this.cohoiDiscard;
      }
    }

    let pickIndex = deck.length - 1;
    if (player && deck.length > 1) {
      const luck = this._ensureLuck(player);
      const topSentiment = this._classifyCardLuck(deck[pickIndex]);
      // Nếu người chơi đang bốc xui liên tiếp mà lá trên cùng lại là thẻ xấu -> đổi sang lá tốt/trung tính trong chồng bài
      if (luck.cardBalance <= -2 && topSentiment < 0) {
        const betterIdx = deck.findIndex((c) => this._classifyCardLuck(c) >= 0);
        if (betterIdx >= 0) pickIndex = betterIdx;
      }
      // Nếu người chơi đang quá đỏ liên tiếp mà lá trên cùng lại là thẻ thưởng -> đổi sang lá trung tính/xấu
      else if (luck.cardBalance >= 2 && topSentiment > 0) {
        const balIdx = deck.findIndex((c) => this._classifyCardLuck(c) <= 0);
        if (balIdx >= 0) pickIndex = balIdx;
      }
    }

    const [card] = deck.splice(pickIndex, 1);
    if (player) {
      const luck = this._ensureLuck(player);
      luck.cardBalance += this._classifyCardLuck(card);
    }
    if (card.effect.type !== 'jail_free') {
      discard.push(card);
    }
    return card;
  }

  async applyCardEffect(player, card, earnedBonusRoll) {
    const ef = card.effect;
    const deckLabel = card.deck === 'khivan' ? 'Khí vận' : 'Cơ hội';
    this.addLog(`🎴 ${player.name} bốc ${deckLabel} [${card.id}]: ${card.title}`, 'info');

    switch (ef.type) {
      case 'bank_gain':
        player.money += ef.amount;
        this.hooks.onSound?.('cashGain');
        this.hooks.onMoneyEffect?.(player.id, ef.amount);
        this.emitState();
        return false;

      case 'bank_pay':
        await this.chargePlayer(player, ef.amount, null, card.title);
        return false;

      case 'pay_each': {
        const others = this.getAlivePlayers().filter((p) => p.id !== player.id);
        const total = ef.amount * others.length;
        await this.chargePlayer(player, total, null, card.title, { distributeTo: others, perPlayer: ef.amount });
        return false;
      }

      case 'gain_each': {
        const others = this.getAlivePlayers().filter((p) => p.id !== player.id);
        for (const other of others) {
          if (other.bankrupt) continue;
          await this.chargePlayer(other, ef.amount, player.id, card.title);
        }
        return false;
      }

      case 'jail_free':
        player.jailFreeCards.push(card);
        this.hooks.onSound?.('cashGain');
        this.emitState();
        return false;

      case 'go_to_jail':
        await this.sendToJail(player, { fromTripleSpecial: false, hadSpecialBefore: earnedBonusRoll });
        this.endTurn();
        return true;

      case 'move_rel': {
        const isForward = ef.steps > 0;
        await this.movePlayerSteps(player, ef.steps, { allowStartBonus: isForward });
        await this.resolveCurrentTile(player, { earnedBonusRoll });
        return true;
      }

      case 'jump_to':
        await this.jumpPlayerTo(player, ef.target, { allowStartBonus: true });
        await this.resolveCurrentTile(player, { earnedBonusRoll });
        return true;

      case 'jump_nearest': {
        let bestTarget = ef.targets[0];
        let minDist = 999;
        for (const t of ef.targets) {
          const d = (t - player.pos + 56) % 56 || 56;
          if (d < minDist) {
            minDist = d;
            bestTarget = t;
          }
        }
        await this.jumpPlayerTo(player, bestTarget, { allowStartBonus: true });
        await this.resolveCurrentTile(player, { earnedBonusRoll });
        return true;
      }
    }
    return false;
  }

  // ==================== THANH TOÁN, THANH LÝ & PHÁ SẢN ====================
  async chargePlayer(player, amount, creditorId, reason, extra = null) {
    if (player.bankrupt || amount <= 0) return;

    player.money -= amount;
    this.hooks.onSound?.('cashPay');
    this.hooks.onMoneyEffect?.(player.id, -amount);

    if (creditorId !== null && creditorId !== undefined) {
      const creditor = this.players[creditorId];
      if (creditor && !creditor.bankrupt) {
        // Nếu người trả đủ tiền hoặc có thể thanh lý đủ -> cộng đủ cho chủ nợ sau khi kiểm tra phá sản
      }
    }
    this.emitState();

    // Kiểm tra số dư âm
    if (player.money < 0) {
      const maxLiquid = this.getMaxLiquidationValue(player);
      if (maxLiquid < 0) {
        // Không thể thanh lý đủ -> PHÁ SẢN
        const availableCash = Math.max(0, player.money + amount);
        await this.declareBankruptcy(player, creditorId, availableCash, extra);
        return;
      }

      // Có thể thanh lý để trả nợ
      if (player.isBot) {
        this.botLiquidateToZero(player);
      } else {
        await this.hooks.onRequireLiquidation?.(player, reason, this);
      }
    }

    // Khi đã thanh toán đủ: chuyển tiền cho chủ nợ / các người chơi khác
    if (!player.bankrupt) {
      if (creditorId !== null && creditorId !== undefined) {
        const creditor = this.players[creditorId];
        if (creditor && !creditor.bankrupt) {
          creditor.money += amount;
          this.hooks.onSound?.('cashGain');
          this.hooks.onMoneyEffect?.(creditor.id, amount);
        }
      } else if (extra && extra.distributeTo) {
        extra.distributeTo.forEach((other) => {
          if (!other.bankrupt) {
            other.money += extra.perPlayer;
            this.hooks.onMoneyEffect?.(other.id, extra.perPlayer);
          }
        });
      }
    }
    this.emitState();
  }

  botLiquidateToZero(bot) {
    // 1. Bán nhà trước
    while (bot.money < 0) {
      const builtTile = this.tileStates.find((st) => st.ownerId === bot.id && st.houses > 0);
      if (!builtTile) break;
      this.sellHouse(bot.id, builtTile.id);
    }
    // 2. Cầm đất trống
    while (bot.money < 0) {
      const unmortgaged = this.tileStates.find((st) => st.ownerId === bot.id && !st.mortgaged && st.houses === 0);
      if (!unmortgaged) break;
      this.mortgageProperty(bot.id, unmortgaged.id);
    }
  }

  async declareBankruptcy(player, creditorId, cashBeforeDebt, extra = null) {
    player.bankrupt = true;
    player.inJail = false;
    this.hooks.onSound?.('bankrupt');

    // Trả thẻ ra tù về chồng bỏ
    while (player.jailFreeCards.length > 0) {
      const c = player.jailFreeCards.pop();
      if (c.deck === 'khivan') this.khivanDiscard.push(c);
      else this.cohoiDiscard.push(c);
    }

    if (creditorId !== null && creditorId !== undefined) {
      const creditor = this.players[creditorId];
      // Theo GDD 7: Toàn bộ số tiền mặt còn lại và giấy tờ đất/nhà được quy đổi theo giá cầm và chuyển giao trực tiếp cho chủ nợ
      let houseProceeds = 0;
      this.tileStates.forEach((st, idx) => {
        if (st.ownerId === player.id) {
          const t = BOARD_TILES[idx];
          if (st.houses > 0 && t.buildCost) {
            houseProceeds += st.houses * t.buildCost;
            st.houses = 0;
          }
          st.ownerId = creditor.id;
          st.lastBuiltLap = -1;
        }
      });
      const transferCash = Math.max(0, cashBeforeDebt) + houseProceeds;
      creditor.money += transferCash;
      player.money = 0;
      this.hooks.onMoneyEffect?.(creditor.id, transferCash);
      this.addLog(`💀 ${player.name} PHÁ SẢN do nợ ${creditor.name}! Toàn bộ tài sản & $${transferCash} chuyển giao cho ${creditor.name}.`, 'danger');
      this.hooks.onToast?.(`💀 ${player.name} đã phá sản!`, 'danger');
    } else {
      // Phá sản do nợ Ngân hàng (hoặc chia đều)
      if (extra && extra.distributeTo && extra.distributeTo.length > 0 && cashBeforeDebt > 0) {
        const share = Math.floor(cashBeforeDebt / extra.distributeTo.length);
        extra.distributeTo.forEach((o) => { if (!o.bankrupt) o.money += share; });
      }
      this.tileStates.forEach((st) => {
        if (st.ownerId === player.id) {
          st.ownerId = null;
          st.houses = 0;
          st.mortgaged = false;
          st.lastBuiltLap = -1;
        }
      });
      player.money = 0;
      this.addLog(`💀 ${player.name} PHÁ SẢN do nợ Ngân hàng! Toàn bộ đất trở về vô chủ.`, 'danger');
      this.hooks.onToast?.(`💀 ${player.name} phá sản — đất trả về Ngân hàng!`, 'danger');
    }

    // Kiểm tra lại tiến độ mở khóa ô Đánh đổi khi có người phá sản
    if (this.tradeoffLocked) {
      const alive = this.getAlivePlayers();
      if (alive.length > 0 && alive.every((p) => p.passedStartSinceLock)) {
        this.tradeoffLocked = false;
        this.addLog('⚡ Cả 2 ô Đánh đổi đã mở khóa trở lại!', 'special');
      }
    }

    this.emitState();
    this.checkVictoryCondition();
  }

  // ==================== QUẢN LÝ TÀI SẢN (BÁN NHÀ, CẦM ĐẤT, CHUỘC ĐẤT) ====================
  sellHouse(playerId, tileId) {
    const p = this.players[playerId];
    const st = this.tileStates[tileId];
    const tile = BOARD_TILES[tileId];
    if (!p || st.ownerId !== playerId || st.houses <= 0) return false;
    st.houses -= 1;
    p.money += tile.buildCost; // Hoàn 100% giá xây gốc
    this.hooks.onSound?.('cashGain');
    this.hooks.onMoneyEffect?.(playerId, tile.buildCost);
    this.addLog(`🏚️ ${p.name} bán 1 nhà tại ${tile.name} (+$${tile.buildCost}).`, 'info');
    this.emitState();
    return true;
  }

  mortgageProperty(playerId, tileId) {
    const p = this.players[playerId];
    const st = this.tileStates[tileId];
    const tile = BOARD_TILES[tileId];
    if (!p || st.ownerId !== playerId || st.houses > 0) return false;
    // Đất đã cầm cố trở thành đất vô chủ để người chơi khác bước vào có thể mua
    st.ownerId = null;
    st.mortgaged = false;
    st.houses = 0;
    st.lastBuiltLap = -1;
    p.money += tile.mortgage; // Nhận 100% giá cầm (50% giá đất)
    this.hooks.onSound?.('cashGain');
    this.hooks.onMoneyEffect?.(playerId, tile.mortgage);
    this.addLog(`📜 ${p.name} cầm cố ${tile.name} (+$${tile.mortgage}) — ô đất trở về VÔ CHỦ!`, 'warn');
    this.emitState();
    return true;
  }

  redeemProperty(playerId, tileId) {
    const p = this.players[playerId];
    const st = this.tileStates[tileId];
    const tile = BOARD_TILES[tileId];
    if (!p || st.ownerId !== playerId || !st.mortgaged || p.money < tile.mortgage) return false;
    st.mortgaged = false;
    p.money -= tile.mortgage; // Chuộc 100% giá cầm (lãi 0%)
    this.hooks.onSound?.('buyProperty');
    this.hooks.onMoneyEffect?.(playerId, -tile.mortgage);
    this.addLog(`✨ ${p.name} chuộc lại ${tile.name} (-$${tile.mortgage}, lãi 0%).`, 'good');
    this.emitState();
    return true;
  }

  // ==================== HỎI NGƯỜI CHƠI / BOT AI ====================
  async askBuyProperty(player, tile) {
    if (player.isBot) {
      await this.delay(450);
      // Bot ưu tiên mua nếu còn lại ít nhất $400 (hoặc hoàn thành bộ màu thì mua luôn)
      const sameGroup = tile.group
        ? this.getGroupTileIds(tile.group).filter((id) => this.tileStates[id].ownerId === player.id).length
        : 0;
      if (sameGroup > 0 && player.money >= tile.price) return true;
      return player.money - tile.price >= 350;
    }
    return await this.hooks.onAskBuyProperty?.(player, tile);
  }

  async askBuildHouses(player, tile, st, maxCanBuild) {
    if (player.isBot) {
      await this.delay(450);
      if (player.money - tile.buildCost * maxCanBuild >= 1200) return maxCanBuild;
      if (player.money - tile.buildCost >= 900) return 1;
      return 0;
    }
    return await this.hooks.onAskBuildHouses?.(player, tile, st, maxCanBuild);
  }

  async askTradeoffChoice(player) {
    const maxSteps = this.config.diceCount === 2 ? 12 : 18;
    if (player.isBot) {
      await this.delay(500);
      if (player.money < 6500) return 0;
      // Tìm ô đẹp phía trước (đất vô chủ đắt tiền hoặc đất mình có thể xây)
      for (let s = 1; s <= maxSteps; s++) {
        const tid = (player.pos + s) % 56;
        const t = BOARD_TILES[tid];
        const st = this.tileStates[tid];
        if (t.type === 'property' && st.ownerId === null && player.laps >= 1 && t.price >= 2400 && player.money - 3000 >= t.price) {
          return s;
        }
      }
      return 0;
    }
    return await this.hooks.onAskTradeoff?.(player, maxSteps);
  }

  async askTakeoverChoice(challenger, owner, tile, info) {
    if (challenger.isBot) {
      await this.delay(450);
      const ownedInGroup = this.getGroupTileIds(tile.group).filter((id) => this.tileStates[id].ownerId === challenger.id).length;
      if (ownedInGroup > 0 && info.canDirect && challenger.money >= info.directPrice + 1000) return 'direct';
      return 'skip';
    }
    return await this.hooks.onAskTakeover?.(challenger, owner, tile, info);
  }

  async askOwnerDirectSale(owner, challenger, tile, price) {
    if (owner.isBot) {
      await this.delay(450);
      // Bot từ chối nếu đang đủ bộ màu, chấp nhận nếu đang thiếu tiền hoặc lời gấp đôi
      if (this.hasFullColorSet(owner.id, tile.group)) return false;
      return owner.money < 2200 || Math.random() < 0.45;
    }
    return await this.hooks.onAskOwnerDirectSale?.(owner, challenger, tile, price);
  }

  // ==================== KẾT THÚC LƯỢT & CHIẾN THẮNG ====================
  endTurn() {
    if (this.gameOver) return;
    if (this.checkVictoryCondition()) return;
    if (this.checkTimeLimitEnded()) return;
    this.advanceToNextPlayer();
  }

  advanceToNextPlayer() {
    const total = this.players.length;
    for (let i = 1; i <= total; i++) {
      const nextIdx = (this.currentPlayerIndex + i) % total;
      if (!this.players[nextIdx].bankrupt) {
        if (nextIdx <= this.currentPlayerIndex) {
          this.turnNumber += 1;
        }
        this.currentPlayerIndex = nextIdx;
        this.beginTurn();
        return;
      }
    }
  }

  checkVictoryCondition() {
    const alive = this.getAlivePlayers();
    if (alive.length <= 1) {
      this.gameOver = true;
      this.phase = 'GAME_OVER';
      this.winner = alive[0] || this.players[0];
      this.hooks.onStopTimer?.();
      this.hooks.onSound?.('victory');
      this.hooks.onCelebrate?.('celebrate');
      this.addLog(`🏆 ${this.winner.name} LÀ TỶ PHÚ CHIẾN THẮNG CUỐI CÙNG!`, 'special');
      this.emitState();
      this.hooks.onGameOver?.(this.getRankings(), 'survival');
      return true;
    }
    return false;
  }

  checkTimeLimitEnded() {
    if (this.config.endMode !== 'timed') return false;
    const elapsedMs = Date.now() - this.startTime;
    if (elapsedMs >= this.config.timeLimitMinutes * 60 * 1000) {
      this.gameOver = true;
      this.phase = 'GAME_OVER';
      const rankings = this.getRankings();
      this.winner = rankings[0].player;
      this.hooks.onStopTimer?.();
      this.hooks.onSound?.('victory');
      this.hooks.onCelebrate?.('celebrate');
      this.addLog(`⏱️ Hết giờ thi đấu! ${this.winner.name} chiến thắng với tổng tài sản $${rankings[0].netWorth}!`, 'special');
      this.emitState();
      this.hooks.onGameOver?.(rankings, 'timed');
      return true;
    }
    return false;
  }

  getRankings() {
    return this.players
      .map((p) => ({
        player: p,
        netWorth: this.getPlayerNetWorth(p),
        properties: this.tileStates.filter((s) => s.ownerId === p.id).length,
      }))
      .sort((a, b) => {
        if (a.player.bankrupt !== b.player.bankrupt) return a.player.bankrupt ? 1 : -1;
        return b.netWorth - a.netWorth;
      });
  }

  exportState() {
    return {
      config: { ...this.config },
      players: this.players.map((p) => ({
        ...p,
        jailFreeCards: [...p.jailFreeCards],
      })),
      tileStates: this.tileStates.map((st) => ({ ...st })),
      khivanDeck: [...this.khivanDeck],
      khivanDiscard: [...this.khivanDiscard],
      cohoiDeck: [...this.cohoiDeck],
      cohoiDiscard: [...this.cohoiDiscard],
      tradeoffLocked: this.tradeoffLocked,
      currentPlayerIndex: this.currentPlayerIndex,
      turnNumber: this.turnNumber,
      turnSpecialCount: this.turnSpecialCount,
      lastDiceValues: [...this.lastDiceValues],
      lastDiceSum: this.lastDiceSum,
      phase: this.gameOver ? 'GAME_OVER' : 'WAITING_ROLL',
      gameOver: this.gameOver,
      winnerId: this.winner ? this.winner.id : null,
      startTime: this.startTime,
      logs: this.logs.slice(0, 120),
    };
  }

  importState(saved) {
    if (!saved) return;
    this.config = { ...this.config, ...saved.config };
    this.players = saved.players.map((p) => ({
      ...p,
      jailFreeCards: Array.isArray(p.jailFreeCards) ? [...p.jailFreeCards] : [],
    }));
    this.tileStates = saved.tileStates.map((st) => ({ ...st }));
    this.khivanDeck = [...(saved.khivanDeck || [])];
    this.khivanDiscard = [...(saved.khivanDiscard || [])];
    this.cohoiDeck = [...(saved.cohoiDeck || [])];
    this.cohoiDiscard = [...(saved.cohoiDiscard || [])];
    this.tradeoffLocked = Boolean(saved.tradeoffLocked);
    this.currentPlayerIndex = Number(saved.currentPlayerIndex || 0);
    this.turnNumber = Number(saved.turnNumber || 1);
    this.turnSpecialCount = Number(saved.turnSpecialCount || 0);
    this.lastDiceValues = Array.isArray(saved.lastDiceValues) ? [...saved.lastDiceValues] : Array(this.config.diceCount).fill(1);
    this.lastDiceSum = Number(saved.lastDiceSum || this.config.diceCount);
    this.gameOver = Boolean(saved.gameOver);
    this.phase = this.gameOver ? 'GAME_OVER' : 'WAITING_ROLL';
    this.isBusy = false;
    this.winner = saved.winnerId !== null && saved.winnerId !== undefined ? this.players[saved.winnerId] : null;
    this.startTime = Number(saved.startTime || Date.now());
    this.logs = Array.isArray(saved.logs) ? [...saved.logs] : [];
  }

  delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
