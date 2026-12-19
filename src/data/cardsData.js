// Hệ thống 60 thẻ Khí vận (30 lá KV-01..KV-30) & Cơ hội (30 lá CH-01..CH-30) — Phụ lục B, GDD v1.2

export const KHIVAN_CARDS = [
  // Cộng tiền từ Ngân hàng (4 lá)
  { id: 'KV-01', deck: 'khivan', category: 'Cộng tiền', title: 'Thưởng sáng kiến nội bộ', text: 'Đề xuất tối ưu vận hành của bạn được khen thưởng.', effect: { type: 'bank_gain', amount: 500 } },
  { id: 'KV-02', deck: 'khivan', category: 'Cộng tiền', title: 'Hoàn thuế cuối năm', text: 'Hồ sơ quyết toán được duyệt, Ngân hàng hoàn tiền cho bạn.', effect: { type: 'bank_gain', amount: 1000 } },
  { id: 'KV-03', deck: 'khivan', category: 'Cộng tiền', title: 'Đáo hạn trái phiếu doanh nghiệp', text: 'Nhận trọn gốc và lãi đúng kỳ hạn.', effect: { type: 'bank_gain', amount: 1500 } },
  { id: 'KV-04', deck: 'khivan', category: 'Cộng tiền', title: 'Trúng thầu dự án hạ tầng', text: 'Doanh nghiệp của bạn nhận khoản thanh toán đợt 1.', effect: { type: 'bank_gain', amount: 2000 } },

  // Trừ tiền nộp Ngân hàng (4 lá)
  { id: 'KV-05', deck: 'khivan', category: 'Trừ tiền', title: 'Phí kiểm định an toàn', text: 'Thanh toán chi phí rà soát định kỳ cho các cơ sở.', effect: { type: 'bank_pay', amount: 500 } },
  { id: 'KV-06', deck: 'khivan', category: 'Trừ tiền', title: 'Bảo trì cơ sở vật chất', text: 'Chi phí tu sửa định kỳ đến hạn thanh toán.', effect: { type: 'bank_pay', amount: 1000 } },
  { id: 'KV-07', deck: 'khivan', category: 'Trừ tiền', title: 'Phạt chậm nộp hồ sơ', text: 'Bạn phải đóng khoản phí hành chính phát sinh.', effect: { type: 'bank_pay', amount: 1500 } },
  { id: 'KV-08', deck: 'khivan', category: 'Trừ tiền', title: 'Bồi thường bảo hiểm tài sản', text: 'Thanh toán khoản khấu trừ rủi ro ngoài dự kiến.', effect: { type: 'bank_pay', amount: 1500 } },

  // Trả tiền cho từng người chơi khác (3 lá)
  { id: 'KV-09', deck: 'khivan', category: 'Đưa tiền', title: 'Đóng góp quỹ cộng đồng', text: 'Bạn chia sẻ ngân sách tài trợ cùng các đối tác.', effect: { type: 'pay_each', amount: 100 } },
  { id: 'KV-10', deck: 'khivan', category: 'Đưa tiền', title: 'Tài trợ hội nghị kết nối', text: 'Bạn đứng ra chiêu đãi toàn bộ đối tác trên bàn cờ.', effect: { type: 'pay_each', amount: 200 } },
  { id: 'KV-11', deck: 'khivan', category: 'Đưa tiền', title: 'Chia lợi nhuận hợp tác', text: 'Bạn thanh toán cổ tức cho các nhà đầu tư khác.', effect: { type: 'pay_each', amount: 300 } },

  // Nhận tiền từ từng người chơi khác (3 lá)
  { id: 'KV-12', deck: 'khivan', category: 'Nhận tiền', title: 'Thu phí hội viên hiệp hội', text: 'Các thành viên đóng phí sinh hoạt định kỳ cho bạn.', effect: { type: 'gain_each', amount: 100 } },
  { id: 'KV-13', deck: 'khivan', category: 'Nhận tiền', title: 'Mừng khai trương chi nhánh', text: 'Mỗi người chơi gửi quà chúc mừng bạn.', effect: { type: 'gain_each', amount: 200 } },
  { id: 'KV-14', deck: 'khivan', category: 'Nhận tiền', title: 'Thu phí bản quyền thương hiệu', text: 'Các đối thủ phải trả phí sử dụng giải pháp của bạn.', effect: { type: 'gain_each', amount: 300 } },

  // Thẻ ra tù miễn phí (3 lá)
  { id: 'KV-15', deck: 'khivan', category: 'Thẻ ra tù', title: 'Thẻ Bảo lãnh danh dự', text: 'Giữ lại thẻ này để thoát tù miễn phí bất cứ lúc nào.', effect: { type: 'jail_free' } },
  { id: 'KV-16', deck: 'khivan', category: 'Thẻ ra tù', title: 'Thẻ Miễn truy cứu', text: 'Giữ lại thẻ này để thoát tù miễn phí bất cứ lúc nào.', effect: { type: 'jail_free' } },
  { id: 'KV-17', deck: 'khivan', category: 'Thẻ ra tù', title: 'Thẻ Khoan hồng đặc biệt', text: 'Giữ lại thẻ này để thoát tù miễn phí bất cứ lúc nào.', effect: { type: 'jail_free' } },

  // Vào tù thẳng (3 lá)
  { id: 'KV-18', deck: 'khivan', category: 'Vào tù thẳng', title: 'Thanh tra tài chính đột xuất', text: 'Tạm giam để xác minh nguồn vốn!', effect: { type: 'go_to_jail' } },
  { id: 'KV-19', deck: 'khivan', category: 'Vào tù thẳng', title: 'Vi phạm quy hoạch xây dựng', text: 'Chuyển thẳng vào tù chấp hành án!', effect: { type: 'go_to_jail' } },
  { id: 'KV-20', deck: 'khivan', category: 'Vào tù thẳng', title: 'Kê khai sai lệch sổ sách', text: 'Lập tức bị áp giải về trại giam!', effect: { type: 'go_to_jail' } },

  // Tiến x bước (3 lá)
  { id: 'KV-21', deck: 'khivan', category: 'Tiến bước', title: 'Làn đường ưu tiên', text: 'Di chuyển thuận lợi thêm một đoạn ngắn (+2 bước).', effect: { type: 'move_rel', steps: 2 } },
  { id: 'KV-22', deck: 'khivan', category: 'Tiến bước', title: 'Thuận buồm xuôi gió', text: 'Giao thông thông thoáng, tiến nhanh về phía trước (+3 bước).', effect: { type: 'move_rel', steps: 3 } },
  { id: 'KV-23', deck: 'khivan', category: 'Tiến bước', title: 'Đón sóng thị trường', text: 'Tận dụng đà tăng trưởng để bứt tốc (+5 bước).', effect: { type: 'move_rel', steps: 5 } },

  // Lùi x bước (3 lá)
  { id: 'KV-24', deck: 'khivan', category: 'Lùi bước', title: 'Kẹt xe giờ cao điểm', text: 'Bạn buộc phải quay đầu tìm lộ trình khác (-2 bước).', effect: { type: 'move_rel', steps: -2 } },
  { id: 'KV-25', deck: 'khivan', category: 'Lùi bước', title: 'Sửa chữa cầu đường', text: 'Đường phía trước tạm đóng, phải lùi lại điểm tránh (-3 bước).', effect: { type: 'move_rel', steps: -3 } },
  { id: 'KV-26', deck: 'khivan', category: 'Lùi bước', title: 'Thất lạc giấy tờ', text: 'Quay lại kiểm tra hồ sơ tại chặng trước (-4 bước).', effect: { type: 'move_rel', steps: -4 } },

  // Nhảy thẳng đến ô chỉ định (4 lá)
  { id: 'KV-27', deck: 'khivan', category: 'Nhảy đến ô', title: 'Lộ trình ưu tiên', text: 'Tiến thẳng về Trạm Xuất phát và nhận +$3000!', effect: { type: 'jump_to', target: 0 } },
  { id: 'KV-28', deck: 'khivan', category: 'Nhảy đến ô', title: 'Nghỉ dưỡng cuối tuần', text: 'Di chuyển thẳng tới Bãi giữ xe (qua XP nhận $3000).', effect: { type: 'jump_to', target: 28 } },
  { id: 'KV-29', deck: 'khivan', category: 'Nhảy đến ô', title: 'Khảo sát lưới điện quốc gia', text: 'Tiến tới ô Công ty gần nhất phía trước (qua XP nhận $3000).', effect: { type: 'jump_nearest', targets: [17, 45] } },
  { id: 'KV-30', deck: 'khivan', category: 'Nhảy đến ô', title: 'Công tác Thủ đô', text: 'Di chuyển thẳng tới TP. Hà Nội! (qua XP nhận $3000).', effect: { type: 'jump_to', target: 53 } },
];

export const COHOI_CARDS = [
  // Cộng tiền từ Ngân hàng (4 lá)
  { id: 'CH-01', deck: 'cohoi', category: 'Cộng tiền', title: 'Thắng hợp đồng quảng cáo', text: 'Chiến dịch truyền thông mang lại khoản thưởng nóng.', effect: { type: 'bank_gain', amount: 1000 } },
  { id: 'CH-02', deck: 'cohoi', category: 'Cộng tiền', title: 'Cổ phiếu tăng trần', text: 'Danh mục đầu tư của bạn sinh lời vượt kỳ vọng.', effect: { type: 'bank_gain', amount: 1500 } },
  { id: 'CH-03', deck: 'cohoi', category: 'Cộng tiền', title: 'Bán quyền khai thác dịch vụ', text: 'Ngân hàng giải ngân khoản thanh toán chuyển nhượng.', effect: { type: 'bank_gain', amount: 2000 } },
  { id: 'CH-04', deck: 'cohoi', category: 'Cộng tiền', title: 'Giải thưởng Doanh nhân tiêu biểu', text: 'Ngân hàng trao thưởng quỹ khuyến khích.', effect: { type: 'bank_gain', amount: 2500 } },

  // Trừ tiền nộp Ngân hàng (4 lá)
  { id: 'CH-05', deck: 'cohoi', category: 'Trừ tiền', title: 'Chi phí vận chuyển khẩn cấp', text: 'Phụ phí giao nhận hỏa tốc tăng cao.', effect: { type: 'bank_pay', amount: 500 } },
  { id: 'CH-06', deck: 'cohoi', category: 'Trừ tiền', title: 'Chi phí tiếp thị đột xuất', text: 'Tăng ngân sách quảng bá thương hiệu.', effect: { type: 'bank_pay', amount: 1000 } },
  { id: 'CH-07', deck: 'cohoi', category: 'Trừ tiền', title: 'Đội vốn nguyên vật liệu', text: 'Giá đầu vào tăng buộc bạn phải bù chi phí.', effect: { type: 'bank_pay', amount: 1500 } },
  { id: 'CH-08', deck: 'cohoi', category: 'Trừ tiền', title: 'Biến động tỷ giá', text: 'Khoản nhập khẩu bị đội chi phí thanh toán.', effect: { type: 'bank_pay', amount: 2000 } },

  // Trả tiền cho từng người chơi khác (3 lá)
  { id: 'CH-09', deck: 'cohoi', category: 'Đưa tiền', title: 'Chiêu đãi tiệc giao lưu', text: 'Bạn mời trà bánh toàn bộ người chơi trên bàn cờ.', effect: { type: 'pay_each', amount: 150 } },
  { id: 'CH-10', deck: 'cohoi', category: 'Đưa tiền', title: 'Đền bù tiến độ', text: 'Bạn phải bồi thường trễ hẹn cho các đối tác.', effect: { type: 'pay_each', amount: 250 } },
  { id: 'CH-11', deck: 'cohoi', category: 'Đưa tiền', title: 'Bầu làm Chủ tịch hiệp hội', text: 'Khao tiệc toàn bộ thành viên tham dự.', effect: { type: 'pay_each', amount: 300 } },

  // Nhận tiền từ từng người chơi khác (3 lá)
  { id: 'CH-12', deck: 'cohoi', category: 'Nhận tiền', title: 'Chia sẻ dữ liệu thị trường', text: 'Các đối thủ trả phí mua báo cáo nghiên cứu của bạn.', effect: { type: 'gain_each', amount: 150 } },
  { id: 'CH-13', deck: 'cohoi', category: 'Nhận tiền', title: 'Phí tư vấn chiến lược', text: 'Mỗi người chơi trả công cho lời khuyên của bạn.', effect: { type: 'gain_each', amount: 250 } },
  { id: 'CH-14', deck: 'cohoi', category: 'Nhận tiền', title: 'Thu hồi công nợ đồng loạt', text: 'Các người chơi khác thanh toán khoản vay cũ cho bạn.', effect: { type: 'gain_each', amount: 300 } },

  // Thẻ ra tù miễn phí (3 lá)
  { id: 'CH-15', deck: 'cohoi', category: 'Thẻ ra tù', title: 'Thẻ Luật sư riêng', text: 'Giữ lại thẻ này để thoát tù miễn phí bất cứ lúc nào.', effect: { type: 'jail_free' } },
  { id: 'CH-16', deck: 'cohoi', category: 'Thẻ ra tù', title: 'Thẻ Ưu tiên ngoại giao', text: 'Giữ lại thẻ này để thoát tù miễn phí bất cứ lúc nào.', effect: { type: 'jail_free' } },
  { id: 'CH-17', deck: 'cohoi', category: 'Thẻ ra tù', title: 'Thẻ Kháng cáo thành công', text: 'Giữ lại thẻ này để thoát tù miễn phí bất cứ lúc nào.', effect: { type: 'jail_free' } },

  // Vào tù thẳng (3 lá)
  { id: 'CH-18', deck: 'cohoi', category: 'Vào tù thẳng', title: 'Rò rỉ thông tin mật', text: 'Bị triệu tập và tạm giam ngay lập tức!', effect: { type: 'go_to_jail' } },
  { id: 'CH-19', deck: 'cohoi', category: 'Vào tù thẳng', title: 'Cạnh tranh không lành mạnh', text: 'Vào thẳng nhà giam chờ xét xử!', effect: { type: 'go_to_jail' } },
  { id: 'CH-20', deck: 'cohoi', category: 'Vào tù thẳng', title: 'Giao dịch nội gián bị phát hiện', text: 'Chuyển thẳng vào tù ngay lập tức!', effect: { type: 'go_to_jail' } },

  // Tiến x bước (3 lá)
  { id: 'CH-21', deck: 'cohoi', category: 'Tiến bước', title: 'Bắt nhịp xu hướng', text: 'Rút ngắn thời gian di chuyển phía trước (+3 bước).', effect: { type: 'move_rel', steps: 3 } },
  { id: 'CH-22', deck: 'cohoi', category: 'Tiến bước', title: 'Mở tuyến cao tốc mới', text: 'Rút ngắn hành trình, tiến nhanh phía trước (+4 bước).', effect: { type: 'move_rel', steps: 4 } },
  { id: 'CH-23', deck: 'cohoi', category: 'Tiến bước', title: 'Đặt vé tàu tốc hành', text: 'Bứt phá vượt chặng dài trên bản đồ (+6 bước).', effect: { type: 'move_rel', steps: 6 } },

  // Lùi x bước (3 lá)
  { id: 'CH-24', deck: 'cohoi', category: 'Lùi bước', title: 'Trễ chuyến kết nối', text: 'Lùi lại điểm trung chuyển gần nhất (-2 bước).', effect: { type: 'move_rel', steps: -2 } },
  { id: 'CH-25', deck: 'cohoi', category: 'Lùi bước', title: 'Thời tiết chuyển xấu', text: 'Hoãn lịch trình và lùi về điểm an toàn (-4 bước).', effect: { type: 'move_rel', steps: -4 } },
  { id: 'CH-26', deck: 'cohoi', category: 'Lùi bước', title: 'Đổi hướng chuyến đi', text: 'Quay ngược lại vài chặng để đón đối tác (-5 bước).', effect: { type: 'move_rel', steps: -5 } },

  // Nhảy thẳng đến ô chỉ định (4 lá)
  { id: 'CH-27', deck: 'cohoi', category: 'Nhảy đến ô', title: 'Đón đầu chu kỳ mới', text: 'Tiến thẳng về Trạm Xuất phát và nhận +$3000!', effect: { type: 'jump_to', target: 0 } },
  { id: 'CH-28', deck: 'cohoi', category: 'Nhảy đến ô', title: 'Kết nối giao thông trọng điểm', text: 'Tiến thẳng đến ô Vận tải gần nhất phía trước (qua XP nhận $3000).', effect: { type: 'jump_nearest', targets: [7, 21, 35, 49] } },
  { id: 'CH-29', deck: 'cohoi', category: 'Nhảy đến ô', title: 'Hội nghị miền Trung', text: 'Bay thẳng tới TP. Đà Nẵng! (qua XP nhận $3000).', effect: { type: 'jump_to', target: 50 } },
  { id: 'CH-30', deck: 'cohoi', category: 'Nhảy đến ô', title: 'Khảo sát trung tâm kinh tế', text: 'Bay thẳng tới TP. Hồ Chí Minh! (qua XP nhận $3000).', effect: { type: 'jump_to', target: 55 } },
];
