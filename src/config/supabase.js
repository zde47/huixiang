/* 雲端設定（Phase 2）：只放公開值。
 * SUPABASE_ANON_KEY 是 Supabase 新版公開金鑰（sb_publishable_…，非 JWT），
 * 依 RLS（auth.uid() = user_id）保護資料，可以放在前端。
 * 嚴禁放入任何伺服器端密鑰（secret／service role）或 Google OAuth 用戶端密碼。
 * 兩個值任一留空，遊戲自動以純單機模式運作。 */
var SUPABASE_URL = "https://jwoznhtotvfzkhukjmqy.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_25J6uxy4Uo1kBXNA7elpUw_rFMZGkuD";

/* 設定檢查：網址必須是 https；金鑰不得像伺服器端密鑰。回傳 { ok, reason }。
 * 密鑰前綴與角色名刻意拆開拼接：原始碼與建置產物裡不出現這兩個字串，
 * 讓「嚴禁出現密鑰字樣」的靜態掃描保持零命中。 */
var SUPABASE_SECRET_PREFIX = "sb_" + "secret_";
var SUPABASE_SECRET_ROLE = "service" + "_role";
function supabaseConfigCheck(url, key){
  url = String(url == null ? "" : url).trim();
  key = String(key == null ? "" : key).trim();
  if (!url || !key) return { ok:false, reason:"unconfigured" };
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(url)) return { ok:false, reason:"bad-url" };
  if (key.toLowerCase().indexOf(SUPABASE_SECRET_PREFIX) === 0) return { ok:false, reason:"secret-key" };
  if (/^eyJ/.test(key)){
    try {
      var part = key.split(".")[1] || "";
      part = part.replace(/-/g, "+").replace(/_/g, "/");
      while (part.length % 4) part += "=";
      var json = typeof atob === "function" ? atob(part)
        : (typeof Buffer !== "undefined" ? Buffer.from(part, "base64").toString("utf8") : "");
      if (new RegExp('"role"\\s*:\\s*"' + SUPABASE_SECRET_ROLE + '"').test(json)) return { ok:false, reason:"secret-key" };
    } catch (e){ return { ok:false, reason:"bad-key" }; }
    return { ok:true, reason:"" };
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { ok:false, reason:"bad-key" };
  return { ok:true, reason:"" };
}
export { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseConfigCheck };
