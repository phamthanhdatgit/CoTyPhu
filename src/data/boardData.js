// Dữ liệu 56 ô bàn cờ (00 -> 55), 12 bộ màu, 4 mùa và bộ quân cờ — GDD v1.2

export const COLOR_GROUPS = {
  brown:      { id: 'brown',      name: 'Nâu',          hex: '#8B5A2B', light: '#C89666', size: 2 },
  skyblue:    { id: 'skyblue',    name: 'Xanh trời',    hex: '#38BDF8', light: '#BAE6FD', size: 3 },
  pink:       { id: 'pink',       name: 'Hồng',         hex: '#EC4899', light: '#FBCFE8', size: 3 },
  orange:     { id: 'orange',     name: 'Cam',          hex: '#F97316', light: '#FED7AA', size: 3 },
  red:        { id: 'red',        name: 'Đỏ',           hex: '#EF4444', light: '#FECACA', size: 3 },
  yellow:     { id: 'yellow',     name: 'Vàng',         hex: '#EAB308', light: '#FEF08A', size: 3 },
  lightgreen: { id: 'lightgreen', name: 'Lục nhạt',     hex: '#84CC16', light: '#D9F99D', size: 3 },
  teal:       { id: 'teal',       name: 'Xanh ngọc',    hex: '#14B8A6', light: '#99F6E4', size: 3 },
  lavender:   { id: 'lavender',   name: 'Oải hương',    hex: '#A855F7', light: '#E9D5FF', size: 3 },
  darkgreen:  { id: 'darkgreen',  name: 'Lá đậm',       hex: '#15803D', light: '#BBF7D0', size: 3 },
  indigo:     { id: 'indigo',     name: 'Chàm',         hex: '#4F46E5', light: '#C7D2FE', size: 3 },
  darkblue:   { id: 'darkblue',   name: 'Dương đậm',    hex: '#1E3A8A', light: '#BFDBFE', size: 2 },
};

export const SEASONS = {
  spring: {
    id: 'spring',
    name: 'Mùa Xuân',
    subtitle: 'Hoa Đào & Mai Vàng',
    icon: '🌸',
    accent: '#F472B6',
    secondary: '#FACC15',
    bgDesc: 'Tông hồng đào – vàng mai – xanh non, cánh hoa rơi nhẹ và ánh nắng ban mai.',
  },
  summer: {
    id: 'summer',
    name: 'Mùa Hạ',
    subtitle: 'Biển Xanh & Nắng Vàng',
    icon: '☀️',
    accent: '#0EA5E9',
    secondary: '#F59E0B',
    bgDesc: 'Tông xanh biển – vàng nắng, tia nắng rực rỡ và lá cây đung đưa.',
  },
  autumn: {
    id: 'autumn',
    name: 'Mùa Thu',
    subtitle: 'Lá Vàng & Sương Chiều',
    icon: '🍁',
    accent: '#EA580C',
    secondary: '#D97706',
    bgDesc: 'Tông cam cháy – vàng lá – nâu ấm, lá vàng rơi và sương nhẹ.',
  },
  winter: {
    id: 'winter',
    name: 'Mùa Đông',
    subtitle: 'Tuyết Bạc & Ánh Đèn Ấm',
    icon: '❄️',
    accent: '#60A5FA',
    secondary: '#E2E8F0',
    bgDesc: 'Tông xanh lam – trắng bạc, tuyết rơi lung linh và ánh đèn ấm từ các công trình.',
  },
};

export const PLAYER_PRESETS = [
  { id: 0, defaultName: 'An',     color: '#EF4444', token: '🐉', label: 'Rồng Vàng' },
  { id: 1, defaultName: 'Bình',   color: '#3B82F6', token: '⛵', label: 'Thuyền Buồm' },
  { id: 2, defaultName: 'Chi',    color: '#10B981', token: '🪷', label: 'Hoa Sen' },
  { id: 3, defaultName: 'Dũng',   color: '#F59E0B', token: '🦁', label: 'Kỳ Lân' },
  { id: 4, defaultName: 'Hà',     color: '#A855F7', token: '👑', label: 'Vương Miện' },
  { id: 5, defaultName: 'Khánh',  color: '#EC4899', token: '🏮', label: 'Đèn Lồng' },
  { id: 6, defaultName: 'Long',   color: '#06B6D4', token: '✈️', label: 'Máy Bay' },
  { id: 7, defaultName: 'Minh',   color: '#84CC16', token: '🏎️', label: 'Siêu Xe' },
  { id: 8, defaultName: 'Ngọc',   color: '#F97316', token: '💎', label: 'Kim Cương' },
  { id: 9, defaultName: 'Phúc',   color: '#6366F1', token: '🏯', label: 'Chùa Một Cột' },
];

export const BANK_DENOMINATIONS = [5000, 2000, 1000, 500, 200, 100, 50];

// Hàm tạo ô Tỉnh/Thành phố gọn gàng
// rents: [trống, đủ_bộ, 1N, 2N, 3N, 4N, BT]
function city(id, name, group, price, buildCost, rents, icon = '🏙️') {
  return {
    id,
    name,
    shortName: name.replace('TP. ', ''),
    type: 'property',
    group,
    price,
    mortgage: price / 2,
    buildCost,
    rents, // [0: empty, 1: monopolyEmpty, 2: 1H, 3: 2H, 4: 3H, 5: 4H, 6: Villa]
    icon,
  };
}

export const BOARD_TILES = [
  // Cạnh 1: Dưới (Phải -> Trái): 00 -> 13
  { id: 0,  name: 'Trạm Xuất phát', shortName: 'XUẤT PHÁT', type: 'start', icon: '🏁', subtitle: '+$3000' },
  city(1,  'Lai Châu',     'brown',      600,  500, [100, 200, 300, 700, 1200, 1800, 2600], '⛰️'),
  { id: 2,  name: 'Khí vận 1', shortName: 'Khí vận', type: 'khivan', icon: '🎴' },
  city(3,  'Điện Biên',    'brown',      700,  500, [100, 200, 300, 800, 1400, 2000, 2800], '🏔️'),
  { id: 4,  name: 'Thuế lợi tức', shortName: 'Thuế lợi tức', type: 'tax', amount: 1500, icon: '💰' },
  city(5,  'Cao Bằng',     'skyblue',    900,  600, [150, 300, 400, 900, 1600, 2300, 3200], '🌊'),
  city(6,  'Sơn La',       'skyblue',    900,  600, [150, 300, 400, 900, 1600, 2300, 3200], '🌿'),
  { id: 7,  name: 'Bến xe Miền Đông', shortName: 'BX Miền Đông', type: 'transport', price: 2000, mortgage: 1000, icon: '🚌' },
  city(8,  'Lạng Sơn',     'skyblue',   1000,  600, [150, 300, 400, 1000, 1800, 2500, 3500], '🏯'),
  { id: 9,  name: 'Cơ hội 1', shortName: 'Cơ hội', type: 'cohoi', icon: '✨' },
  city(10, 'Tuyên Quang',  'pink',      1200,  800, [150, 300, 500, 1200, 2000, 2900, 4000], '🌳'),
  { id: 11, name: 'Đánh đổi 1', shortName: 'Đánh đổi', type: 'tradeoff', icon: '⚡' },
  city(12, 'Lào Cai',      'pink',      1200,  800, [150, 300, 500, 1200, 2000, 2900, 4000], '🗻'),
  city(13, 'Thái Nguyên',  'pink',      1300,  800, [200, 400, 600, 1300, 2200, 3200, 4400], '🍵'),

  // Cạnh 2: Trái (Dưới -> Trên): 14 -> 27
  { id: 14, name: 'Thăm tù', shortName: 'THĂM TÙ', type: 'jail', icon: '⛓️', subtitle: 'Giam giữ' },
  city(15, 'Hà Tĩnh',      'orange',    1500, 1000, [200, 400, 600, 1500, 2500, 3600, 4900], '🌾'),
  city(16, 'Quảng Trị',    'orange',    1500, 1000, [200, 400, 600, 1500, 2500, 3600, 4900], '🏛️'),
  { id: 17, name: 'Thủy điện Hòa Bình', shortName: 'TĐ Hòa Bình', type: 'company', price: 1800, mortgage: 900, icon: '💧' },
  city(18, 'Quảng Ngãi',   'orange',    1600, 1000, [200, 400, 700, 1600, 2700, 3900, 5300], '🏝️'),
  { id: 19, name: 'Khí vận 2', shortName: 'Khí vận', type: 'khivan', icon: '🎴' },
  city(20, 'Gia Lai',      'red',       1800, 1200, [250, 500, 800, 1800, 3000, 4300, 5800], '🌋'),
  { id: 21, name: 'Cảng Cam Ranh', shortName: 'Cảng Cam Ranh', type: 'transport', price: 2000, mortgage: 1000, icon: '🚢' },
  city(22, 'Đắk Lắk',      'red',       1800, 1200, [250, 500, 800, 1800, 3000, 4300, 5800], '☕'),
  city(23, 'Lâm Đồng',     'red',       1900, 1200, [250, 500, 800, 1900, 3200, 4600, 6200], '🌲'),
  { id: 24, name: 'Cơ hội 2', shortName: 'Cơ hội', type: 'cohoi', icon: '✨' },
  city(25, 'Cà Mau',       'yellow',    2100, 1400, [250, 500, 900, 2000, 3400, 4900, 6600], '🦀'),
  city(26, 'An Giang',     'yellow',    2100, 1400, [250, 500, 900, 2000, 3400, 4900, 6600], '🛶'),
  city(27, 'Vĩnh Long',    'yellow',    2200, 1400, [300, 600, 1000, 2200, 3700, 5200, 7000], '🍊'),

  // Cạnh 3: Trên (Trái -> Phải): 28 -> 41
  { id: 28, name: 'Bãi giữ xe', shortName: 'BÃI GIỮ XE', type: 'parking', icon: '🅿️', subtitle: 'Nghỉ ngơi' },
  city(29, 'Đồng Tháp',    'lightgreen',2400, 1600, [300, 600, 1100, 2400, 4000, 5700, 7600], '🪷'),
  { id: 30, name: 'Cơ hội 3', shortName: 'Cơ hội', type: 'cohoi', icon: '✨' },
  city(31, 'Tây Ninh',     'lightgreen',2400, 1600, [300, 600, 1100, 2400, 4000, 5700, 7600], '⛰️'),
  city(32, 'Nghệ An',      'lightgreen',2500, 1600, [300, 600, 1100, 2500, 4200, 6000, 8000], '🌅'),
  city(33, 'Thanh Hóa',    'teal',      2700, 1800, [350, 700, 1200, 2700, 4600, 6500, 8700], '🏖️'),
  city(34, 'Ninh Bình',    'teal',      2700, 1800, [350, 700, 1200, 2700, 4600, 6500, 8700], '🏞️'),
  { id: 35, name: 'Sân bay Nội Bài', shortName: 'SB Nội Bài', type: 'transport', price: 2000, mortgage: 1000, icon: '✈️' },
  city(36, 'Phú Thọ',      'teal',      2800, 1800, [350, 700, 1300, 2900, 4800, 6800, 9200], '⛩️'),
  { id: 37, name: 'Khí vận 3', shortName: 'Khí vận', type: 'khivan', icon: '🎴' },
  city(38, 'Hưng Yên',     'lavender',  3000, 2000, [350, 700, 1400, 3100, 5200, 7400, 10000], '🏮'),
  { id: 39, name: 'Đánh đổi 2', shortName: 'Đánh đổi', type: 'tradeoff', icon: '⚡' },
  city(40, 'Khánh Hòa',    'lavender',  3000, 2000, [350, 700, 1400, 3100, 5200, 7400, 10000], '🐚'),
  city(41, 'Bắc Ninh',     'lavender',  3100, 2000, [400, 800, 1400, 3200, 5500, 7800, 10500], '🎶'),

  // Cạnh 4: Phải (Trên -> Dưới): 42 -> 55
  { id: 42, name: 'Vào tù', shortName: 'VÀO TÙ', type: 'gotojail', icon: '🚔', subtitle: 'Về ô 14' },
  city(43, 'Quảng Ninh',   'darkgreen', 3300, 2200, [400, 800, 1500, 3400, 5800, 8300, 11200], '⛵'),
  city(44, 'Đồng Nai',     'darkgreen', 3300, 2200, [400, 800, 1500, 3400, 5800, 8300, 11200], '🏭'),
  { id: 45, name: 'Tập đoàn Điện lực VN', shortName: 'EVN Điện lực', type: 'company', price: 1800, mortgage: 900, icon: '⚡' },
  city(46, 'TP. Cần Thơ',  'darkgreen', 3400, 2200, [400, 800, 1600, 3600, 6100, 8700, 11700], '🌉'),
  { id: 47, name: 'Khí vận 4', shortName: 'Khí vận', type: 'khivan', icon: '🎴' },
  city(48, 'TP. Huế',      'indigo',    3600, 2500, [450, 900, 1700, 3800, 6400, 9100, 12300], '🏯'),
  { id: 49, name: 'Sân bay Tân Sơn Nhất', shortName: 'SB Tân Sơn Nhất', type: 'transport', price: 2000, mortgage: 1000, icon: '🛫' },
  city(50, 'TP. Đà Nẵng',  'indigo',    3700, 2500, [450, 900, 1700, 3900, 6600, 9400, 12700], '🐉'),
  city(51, 'TP. Hải Phòng','indigo',    3800, 2500, [450, 900, 1800, 4000, 6800, 9700, 13200], '⚓'),
  { id: 52, name: 'Cơ hội 4', shortName: 'Cơ hội', type: 'cohoi', icon: '✨' },
  city(53, 'TP. Hà Nội',   'darkblue',  4000, 3000, [450, 900, 1900, 4200, 7200, 10200, 13800], '🏛️'),
  { id: 54, name: 'Thuế TNCN', shortName: 'Thuế TNCN', type: 'tax', amount: 1000, icon: '🧾' },
  city(55, 'TP. Hồ Chí Minh','darkblue',4400, 3000, [500, 1000, 2100, 4600, 7800, 11200, 15000], '🏙️'),
];

// Tính tọa độ lưới (row, col) trong grid 15x15 (1-indexed cho CSS Grid)
// Cạnh 1 (00..13): row = 15, col = 15 -> 2
// Cạnh 2 (14..27): col = 1,  row = 15 -> 2
// Cạnh 3 (28..41): row = 1,  col = 1 -> 14
// Cạnh 4 (42..55): col = 15, row = 1 -> 14
export function getTileGridPos(id) {
  if (id === 0)  return { row: 15, col: 15, side: 'corner' };
  if (id < 14)   return { row: 15, col: 15 - id, side: 'bottom' };
  if (id === 14) return { row: 15, col: 1, side: 'corner' };
  if (id < 28)   return { row: 15 - (id - 14), col: 1, side: 'left' };
  if (id === 28) return { row: 1, col: 1, side: 'corner' };
  if (id < 42)   return { row: 1, col: 1 + (id - 28), side: 'top' };
  if (id === 42) return { row: 1, col: 15, side: 'corner' };
  return { row: 1 + (id - 42), col: 15, side: 'right' };
}
