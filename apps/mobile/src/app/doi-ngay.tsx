import { DoiNgay } from '@/components/lich/DoiNgay';
import { TrangCon } from '@/components/lich/TrangCon';

/** Đổi ngày âm dương (ô Đổi ngày ở tab Lịch âm). Mở sẵn chiều Âm → Dương; dương sang âm thì chạm ngày trên lịch tháng cũng thấy. */
export default function ManDoiNgay() {
  return (
    <TrangCon title="Đổi ngày âm dương" sub="Gõ ngày, kết quả hiện ngay.">
      <DoiNgay chieuDau="am-duong" />
    </TrangCon>
  );
}
