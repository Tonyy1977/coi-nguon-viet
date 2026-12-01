// Xoá tài khoản: người dùng bấm "Xóa tài khoản và dữ liệu" ở mục Tôi (Apple 5.1.1(v), Google Play bắt phải có).
// Supabase không xoá được tài khoản còn file trong Storage, nên xoá hết ảnh của người đó trong kho tạm 'sua-anh' trước
// (qua Storage API: Supabase chặn xoá thẳng trong storage.objects bằng SQL), rồi mới xoá tài khoản. Hồ sơ, lượt, việc làm rõ
// ảnh xoá theo (on delete cascade).
//
// Triển khai: Supabase > Edge Functions > Deploy a new function, tên "xoa-tai-khoan", dán file này
// (hoặc `supabase functions deploy xoa-tai-khoan`). Hàm tự có SUPABASE_URL và khoá bí mật trong biến môi trường.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const tra = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

/** Khoá bí mật: dự án mới có SUPABASE_SECRET_KEYS (JSON, khoá "default"), dự án cũ có SUPABASE_SERVICE_ROLE_KEY. */
function khoaBiMat(): string {
  const moi = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (moi) {
    try {
      const k = JSON.parse(moi) as Record<string, string>;
      if (k.default) return k.default;
    } catch {
      // không đọc được thì dùng khoá cũ
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return tra({ loi: 'chỉ nhận POST' }, 405);

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return tra({ loi: 'cần đăng nhập' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', khoaBiMat(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // người gửi yêu cầu là ai: chỉ xoá được tài khoản của chính mình
  const { data: u, error: eUser } = await admin.auth.getUser(jwt);
  if (eUser || !u?.user) return tra({ loi: 'phiên đăng nhập không hợp lệ' }, 401);
  const uid = u.user.id;

  // ảnh của người này trong kho tạm
  const { data: ds, error: eDs } = await admin.rpc('anh_sua_cua', { p_user: uid });
  if (eDs) return tra({ loi: 'không đọc được kho ảnh' }, 500);
  const ten = ((ds ?? []) as { ten: string }[]).map((x) => x.ten);
  for (let i = 0; i < ten.length; i += 100) {
    const { error } = await admin.storage.from('sua-anh').remove(ten.slice(i, i + 100));
    if (error) return tra({ loi: 'chưa xoá được ảnh trong kho' }, 500);
  }

  const { error: eXoa } = await admin.auth.admin.deleteUser(uid);
  if (eXoa) return tra({ loi: 'chưa xoá được tài khoản' }, 500);
  return tra({ ok: true, da_xoa_anh: ten.length });
});
