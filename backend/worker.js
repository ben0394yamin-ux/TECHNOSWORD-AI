const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const DAY = 86400;
const encoder = new TextEncoder();

function json(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}
function cors(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = env.ALLOWED_ORIGIN || "https://ben0394yamin-ux.github.io";
  if (origin !== allowed) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function b64(bytes) {
  let s=""; for (const b of new Uint8Array(bytes)) s+=String.fromCharCode(b);
  return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function sha(text) {
  return b64(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name:"PBKDF2", salt:encoder.encode(salt), iterations:150000, hash:"SHA-256" }, key, 256));
}
function randomId(bytes=24) {
  const a=crypto.getRandomValues(new Uint8Array(bytes)); return b64(a);
}
async function body(request) {
  const declared=Number(request.headers.get("Content-Length")||0);
  if(declared>20000) return null;
  const raw=await request.text();
  if(raw.length>20000) return null;
  const value=await Promise.resolve().then(()=>JSON.parse(raw||"null")).catch(()=>null);
  return value && typeof value==="object" ? value : null;
}
async function auth(request, env) {
  const header=request.headers.get("Authorization")||"";
  const token=header.startsWith("Bearer ")?header.slice(7):"";
  if (!token || token.length>200) return null;
  const row=await env.DB.prepare("SELECT users.id, users.username FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>?").bind(await sha(token),Math.floor(Date.now()/1000)).first();
  return row||null;
}
function today() { return new Date().toISOString().slice(0,10); }
async function rateLimited(request,env,key,limit=12) {
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const bucket=Math.floor(Date.now()/3600000);
  await env.DB.prepare("DELETE FROM rate_limits WHERE hour_bucket<?").bind(bucket-48).run();
  const digest=await sha(ip+"|"+key+"|"+bucket);
  const row=await env.DB.prepare("INSERT INTO rate_limits(bucket_key,hour_bucket,count) VALUES(?,?,1) ON CONFLICT(bucket_key,hour_bucket) DO UPDATE SET count=count+1 RETURNING count").bind(digest,bucket).first();
  return (row?.count||0)>limit;
}

export default {
 async fetch(request, env) {
  const headers=cors(request,env);
  if (request.method==="OPTIONS") return new Response(null,{status:204,headers});
  const url=new URL(request.url), path=url.pathname.replace(/\/+$/,"")||"/";
  let stage="routing";
  try {
   if (path==="/health") return json({ok:true,service:"TECHNOSWORD AI API",features:["online-chat","free-account","daily-generation-quota","chat-history","image-generation"]},200,headers);

   if (path==="/api/signup" && request.method==="POST") {
    stage="signup-rate-limit";
    if(await rateLimited(request,env,"signup")) return json({error:"تعداد تلاش‌های ثبت‌نام زیاد است؛ یک ساعت دیگر دوباره امتحان کن."},429,headers);
    stage="signup-validate";
    const data=await body(request), username=String(data?.username||"").trim(), password=String(data?.password||"");
    if (!data) return json({error:"درخواست نامعتبر یا بیش از حد بزرگ است."},400,headers);
    if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(username)) return json({error:"نام کاربری باید ۳ تا ۲۴ نویسه و فقط شامل حروف، عدد، _ یا - باشد."},400,headers);
    if (password.length<12 || password.length>128) return json({error:"گذرواژه باید حداقل ۱۲ نویسه داشته باشد."},400,headers);
    stage="signup-password-hash";
    const id=randomId(16), salt=randomId(16), hash=await passwordHash(password,salt);
    stage="signup-user-lookup";
    const existing=await env.DB.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
    if(existing) return json({error:"این نام کاربری قبلاً ثبت شده است."},409,headers);
    stage="signup-user-insert";
    try { await env.DB.prepare("INSERT INTO users(id,username,password_hash,password_salt) VALUES(?,?,?,?)").bind(id,username,hash,salt).run(); }
    catch(error) { return json({error:"ساخت حساب به‌دلیل خطای پایگاه داده انجام نشد. لطفاً بعداً دوباره تلاش کن.",detail:String(error?.message||error)},500,headers); }
    stage="signup-session-create";
    const token=randomId(32), expiry=Math.floor(Date.now()/1000)+7*DAY;
    await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").bind(await sha(token),id,expiry).run();
    return json({ok:true,token,user:{id,username},quota:{limit:100,used:0,remaining:100,day:today()}},201,headers);
   }

   if (path==="/api/login" && request.method==="POST") {
    if(await rateLimited(request,env,"login")) return json({error:"تعداد تلاش‌های ورود زیاد است؛ یک ساعت دیگر دوباره امتحان کن."},429,headers);
    const data=await body(request), username=String(data?.username||"").trim(), password=String(data?.password||"");
    if (!data || username.length>24 || password.length<1 || password.length>128) return json({error:"درخواست ورود نامعتبر است."},400,headers);
    const user=await env.DB.prepare("SELECT id,username,password_hash,password_salt FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
    const candidate=user?await passwordHash(password,user.password_salt):"";
    if (!user || candidate!==user.password_hash) return json({error:"نام کاربری یا گذرواژه درست نیست."},401,headers);
    const token=randomId(32), expiry=Math.floor(Date.now()/1000)+7*DAY;
    await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").bind(await sha(token),user.id,expiry).run();
    const usage=await env.DB.prepare("SELECT used FROM daily_usage WHERE user_id=? AND day=?").bind(user.id,today()).first();
    const used=usage?.used||0;
    return json({ok:true,token,user:{id:user.id,username:user.username},quota:{limit:100,used,remaining:100-used,day:today()}},200,headers);
   }


   if (path==="/api/chat" && request.method==="POST") {
    stage="chat-rate-limit";
    if(await rateLimited(request,env,"chat",40)) return json({error:"محدودیت موقت چت فعال شد؛ کمی بعد دوباره پیام بده."},429,headers);
    stage="chat-validate";
    const data=await body(request);
    const incoming=Array.isArray(data?.messages)?data.messages:[];
    const messages=incoming
      .filter(m=>m && ["user","assistant"].includes(m.role) && typeof m.content==="string")
      .slice(-10)
      .map(m=>({role:m.role,content:m.content.slice(0,4000)}));
    if(!messages.length || messages[messages.length-1].role!=="user" ||
       messages.reduce((n,m)=>n+m.content.length,0)>12000) {
      return json({error:"پیام چت نامعتبر یا بیش از حد طولانی است."},400,headers);
    }
    const system={role:"system",content:"تو TECHNOSWORD AI هستی؛ یک دستیار خلاق، دقیق و ایمن. به زبان کاربر پاسخ بده و برای طراحی، برنامه‌نویسی، داستان و ایده‌پردازی کمک کن. درباره توانایی‌ها صادق باش و ادعا نکن فایل یا رسانه‌ای ساخته‌ای مگر واقعاً ساخته شده باشد. پاسخ‌ها را روشن و کاربردی نگه دار."};
    stage="chat-model-inference";
    const result=await env.AI.run("@cf/zai-org/glm-4.7-flash",{
      messages:[system,...messages],
      max_tokens:450,
      temperature:0.65
    });
    const answer=String(result?.response||result?.output_text||"").trim();
    if(!answer) return json({error:"مدل فعلاً پاسخی برنگرداند؛ دوباره تلاش کن."},502,headers);
    return json({ok:true,answer,model:"glm-4.7-flash"},200,headers);
   }

   const user=await auth(request,env);
   if (path!=="/api/signup" && path!=="/api/login" && !user) return json({error:"برای ادامه وارد حساب رایگان شو."},401,headers);

   if (path==="/api/logout" && request.method==="POST") {
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer /,"");
    if(token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(token)).run();
    return json({ok:true},200,headers);
   }
   if (path==="/api/account" && request.method==="DELETE") {
    await env.DB.prepare("DELETE FROM users WHERE id=?").bind(user.id).run();
    return json({ok:true,message:"حساب و داده‌های وابسته حذف شدند."},200,headers);
   }
   if (path==="/api/me" && request.method==="GET") {
    const row=await env.DB.prepare("SELECT used FROM daily_usage WHERE user_id=? AND day=?").bind(user.id,today()).first();
    const used=row?.used||0;
    return json({user,quota:{limit:100,used,remaining:100-used,day:today()}},200,headers);
   }
   if (path==="/api/conversations" && request.method==="GET") {
    const result=await env.DB.prepare("SELECT id,title,created_at,updated_at FROM conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 100").bind(user.id).all();
    return json({items:result.results||[]},200,headers);
   }
   if (path==="/api/conversations" && request.method==="POST") {
    const data=await body(request), id=randomId(16), title=String(data?.title||"گفت‌وگوی تازه").slice(0,80);
    await env.DB.prepare("INSERT INTO conversations(id,user_id,title) VALUES(?,?,?)").bind(id,user.id,title).run();
    return json({id,title},201,headers);
   }
   const titleMatch=path.match(/^\/api\/conversations\/([A-Za-z0-9_-]+)\/title$/);
   if (titleMatch && request.method==="PUT") {
    const data=await body(request), title=String(data?.title||"").trim().slice(0,80);
    if(!title) return json({error:"عنوان نمی‌تواند خالی باشد."},400,headers);
    const result=await env.DB.prepare("UPDATE conversations SET title=?,updated_at=datetime('now') WHERE id=? AND user_id=?").bind(title,titleMatch[1],user.id).run();
    if(!result.meta.changes) return json({error:"گفت‌وگو پیدا نشد."},404,headers);
    return json({ok:true,title},200,headers);
   }
   const messagesMatch=path.match(/^\/api\/conversations\/([A-Za-z0-9_-]+)\/messages$/);
   if(messagesMatch && request.method==="GET") {
    const owns=await env.DB.prepare("SELECT id FROM conversations WHERE id=? AND user_id=?").bind(messagesMatch[1],user.id).first();
    if(!owns) return json({error:"گفت‌وگو پیدا نشد."},404,headers);
    const result=await env.DB.prepare("SELECT id,role,content,created_at FROM messages WHERE conversation_id=? ORDER BY created_at ASC LIMIT 500").bind(messagesMatch[1]).all();
    return json({items:result.results||[]},200,headers);
   }
   if(messagesMatch && request.method==="POST") {
    const data=await body(request), role=data?.role, content=String(data?.content||"");
    if(!["user","assistant"].includes(role)||!content.trim()||content.length>12000) return json({error:"پیام نامعتبر است."},400,headers);
    const owns=await env.DB.prepare("SELECT id FROM conversations WHERE id=? AND user_id=?").bind(messagesMatch[1],user.id).first();
    if(!owns) return json({error:"گفت‌وگو پیدا نشد."},404,headers);
    await env.DB.prepare("INSERT INTO messages(id,conversation_id,role,content) VALUES(?,?,?,?)").bind(randomId(16),messagesMatch[1],role,content).run();
    await env.DB.prepare("UPDATE conversations SET updated_at=datetime('now') WHERE id=?").bind(messagesMatch[1]).run();
    return json({ok:true},201,headers);
   }

   if(path==="/api/image" && request.method==="POST") {
    const data=await body(request), prompt=String(data?.prompt||"").trim();
    if(!prompt||prompt.length>1800) return json({error:"توضیح تصویر باید بین ۱ تا ۱۸۰۰ نویسه باشد."},400,headers);
    await env.DB.prepare("INSERT INTO daily_usage(user_id,day,used) VALUES(?,?,0) ON CONFLICT(user_id,day) DO NOTHING").bind(user.id,today()).run();
    const reserved=await env.DB.prepare("UPDATE daily_usage SET used=used+1 WHERE user_id=? AND day=? AND used<100 RETURNING used").bind(user.id,today()).first();
    if(!reserved) return json({error:"سهمیهٔ امروز تمام شده است. چت متنی همچنان در دسترس می‌ماند.",quota:{limit:100,remaining:0}},429,headers);
    try {
      const result=await env.AI.run("@cf/black-forest-labs/flux-1-schnell",{prompt,steps:4});
      if(!result?.image) throw new Error("مدل تصویری خروجی معتبری نداد.");
      return json({ok:true,image:"data:image/jpeg;base64,"+result.image,quota:{limit:100,used:reserved.used,remaining:100-reserved.used,day:today()}},200,headers);
    } catch(error) {
      await env.DB.prepare("UPDATE daily_usage SET used=MAX(0,used-1) WHERE user_id=? AND day=?").bind(user.id,today()).run();
      return json({error:"تولید تصویر فعلاً ناموفق بود؛ سهمیه کسر نشد.",detail:String(error?.message||error)},502,headers);
    }
   }
   return json({error:"مسیر پیدا نشد."},404,headers);
  } catch(error) {
   console.error("TECHNOSWORD API failure",stage,error);
   return json({error:"خطای داخلی سرویس.",stage,detail:String(error?.message||error)},500,headers);
  }
 }
};
