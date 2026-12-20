# TECHNOSWORD AI backend

این پوشه شامل API سرور برای حساب رایگان، سهمیهٔ روزانه، تاریخچهٔ گفت‌وگو و تولید واقعی تصویر است.

## وضعیت واقعی
- کد Worker و ساختار پایگاه داده آماده است.
- تا وقتی یک D1 Database و Worker در حساب Cloudflare ساخته و منتشر نشوند، حساب، تاریخچه و تولید تصویر در سایت فعال نمی‌شوند.
- ویدئو و موسیقی هوش مصنوعی هنوز به موتور تولید واقعی متصل نیستند. هیچ سرویس رایگانِ تضمین‌شده و نامحدودی برای آن‌ها در این پروژه تأیید نشده است.
- سقف داخلی برنامه ۱۰۰ عملیات برای هر حساب در روز است؛ سهمیهٔ Cloudflare AI جدا و مشترک بین کاربران است و ممکن است زودتر تمام شود.
- ذخیره‌سازی نامحدود نیست؛ فضای D1 رایگان محدود است.

## راه‌اندازی از لپ‌تاپ با GitHub Actions

### ۱) ساخت پایگاه داده
1. وارد داشبورد رایگان Cloudflare شو.
2. از بخش Storage & databases → D1 SQL Database یک دیتابیس با نام دقیق technosword-ai بساز.
3. شناسهٔ Database ID را کپی کن.

### ۲) ساخت API Token
در Cloudflare از My Profile → API Tokens → Create Token یک توکن با دسترسی‌های لازم بساز:
- Account / Workers Scripts / Edit
- Account / D1 / Edit
- Account / Workers AI / Read (اگر در فهرست دسترسی‌ها نمایش داده شد)

توکن را فقط در GitHub Secrets ذخیره کن؛ آن را در چت، کد سایت یا فایل مخزن قرار نده.

### ۳) افزودن سه GitHub Secrets
در مخزن GitHub برو به Settings → Secrets and variables → Actions → New repository secret و این سه مقدار را اضافه کن:
- CLOUDFLARE_API_TOKEN — توکن مرحلهٔ قبل
- CLOUDFLARE_ACCOUNT_ID — شناسهٔ حساب Cloudflare
- CLOUDFLARE_D1_DATABASE_ID — شناسهٔ D1 ساخته‌شده

### ۴) اجرای انتشار
در GitHub به Actions → Deploy TECHNOSWORD AI API → Run workflow برو و اجرا کن. Workflow ابتدا schema پایگاه داده را اعمال می‌کند و سپس Worker را منتشر می‌کند.

### ۵) اتصال سایت به API
پس از اجرای موفق، آدرس Worker معمولاً به شکل زیر است:
https://technosword-ai-api.<your-workers-subdomain>.workers.dev

این آدرس را در فایل ریشهٔ config.js به‌جای رشتهٔ خالی قرار بده:
window.TECHNOSWORD_API_URL = "https://technosword-ai-api.YOUR-SUBDOMAIN.workers.dev";

سپس تغییر config.js را commit کن و سایت را با Ctrl+Shift+R باز کن. قبل از استفادهٔ عمومی، آدرس /health را باز کن و باید JSON با ok:true ببینی.

## مسیرها
- POST /api/signup و POST /api/login
- POST /api/logout و GET /api/me و DELETE /api/account (حذف دائمی حساب و داده‌های وابسته)
- POST /api/image — تولید تصویر با مدل FLUX از Cloudflare Workers AI
- GET/POST /api/conversations
- GET/POST /api/conversations/:id/messages
- PUT /api/conversations/:id/title

## کنترل‌های امنیتی فعلی و موارد باقی‌مانده
- برای ثبت‌نام و ورود، محدودیت ۱۲ تلاش در هر ساعت برای هر IP اعمال شده است؛ فقط هش IP و بازهٔ زمانی ذخیره می‌شود و شمارنده‌های قدیمی‌تر از ۴۸ ساعت پاک می‌شوند.
- بدنهٔ درخواست‌های API به ۲۰ کیلوبایت محدود شده است.
- کاربر واردشده می‌تواند حساب و داده‌های وابسته (نشست‌ها، سهمیه و گفت‌وگوها) را از داخل سایت برای همیشه حذف کند.
- این نسخه هنوز بازیابی امن گذرواژه، تأیید ایمیل، ابزار گزارش/مدیریت سوءاستفاده و ممیزی امنیتی مستقل ندارد.
- این نسخه starter است، نه محصول آمادهٔ استفادهٔ گسترده توسط کودکان. پیش از انتشار عمومی باید سیاست نگهداری داده، گزارش/مدیریت سوءاستفاده و آزمون امنیتی اضافه و بررسی شوند. اطلاعات واقعی کودکان مانند نام کامل، نشانی، شماره تلفن یا مدرسه را جمع‌آوری نکن.
