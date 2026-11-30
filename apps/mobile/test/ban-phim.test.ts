import { describe, expect, it } from 'vitest';
import { LE_O_GO, canCuonThem, laOGo, phanBiChe } from '../src/lib/banPhim';

describe('né bàn phím ảo', () => {
  it('phần bị che: đáy khung trừ mép trên bàn phím, không âm, không có bàn phím thì 0', () => {
    // iPhone 15 (cao 852): bàn phím số chiếm 291 điểm dưới cùng
    expect(phanBiChe(852, 852 - 291)).toBe(291);
    // màn trong tab: đáy khung đã ở trên thanh tab (83), bàn phím che phần còn lại
    expect(phanBiChe(852 - 83, 852 - 291)).toBe(208);
    // Safari đã tự đẩy trang lên 120: vùng thấy dịch xuống, phần còn bị che ít đi
    expect(phanBiChe(852, 120 + (852 - 291))).toBe(171);
    expect(phanBiChe(500, 700)).toBe(0);
    expect(phanBiChe(852, Infinity)).toBe(0);
    expect(phanBiChe(852, Number.NaN)).toBe(0);
    expect(phanBiChe(852.6, 561.2)).toBe(291);
  });
  it('ô đang gõ: bị che thì cuộn lên vừa đủ chừa lề, khuất trên thì cuộn xuống, thấy rõ rồi thì thôi', () => {
    const vung = [0, 561] as const;
    expect(canCuonThem(600, 652, ...vung)).toBe(652 + LE_O_GO - 561);
    expect(canCuonThem(200, 252, ...vung)).toBe(0);
    expect(canCuonThem(530, 550, ...vung)).toBe(550 + LE_O_GO - 561);
    expect(canCuonThem(-40, 12, 0, 561)).toBe(-40 - LE_O_GO);
    expect(canCuonThem(130, 182, 120, 681)).toBe(130 - LE_O_GO - 120);
  });
  it('ô soạn cao hơn cả vùng thấy: đưa mép trên ô lên đầu vùng', () => {
    expect(canCuonThem(300, 1000, 0, 561)).toBe(300 - LE_O_GO);
  });
  it('chỉ ô nhập chữ, số, vùng soạn mới mở bàn phím', () => {
    expect(laOGo('INPUT', null)).toBe(true);
    expect(laOGo('input', 'text')).toBe(true);
    expect(laOGo('INPUT', 'tel')).toBe(true);
    expect(laOGo('INPUT', 'checkbox')).toBe(false);
    expect(laOGo('INPUT', 'button')).toBe(false);
    expect(laOGo('TEXTAREA')).toBe(true);
    expect(laOGo('DIV')).toBe(false);
    expect(laOGo('DIV', null, true)).toBe(true);
  });
});
