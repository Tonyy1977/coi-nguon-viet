/**
 * Đường dẫn trong app (vd. "/phong-tung?id=an-lac") đi kèm thông báo: chỉ nhận đường dẫn bắt đầu bằng một dấu "/" (không phải
 * "//trang-khac", không có "\\" hay khoảng trắng), để bấm thông báo không mở ra trang ngoài app.
 */
export const laDuongDanTrongApp = (u: unknown): u is string =>
  typeof u === 'string' && u.length <= 200 && /^\/(?![/\\])[\w\-./?=&%]*$/.test(u);
