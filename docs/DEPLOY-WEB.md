# نشر الويب كملفات static

شرح النشر الكامل (السيرفر بـ pm2 وnginx وبناء APK): [DEPLOY.md](DEPLOY.md).

الويب بيتبني لملفات ثابتة في `web/dist`، وتقدر ترفعها على أي استضافة (cPanel، Nginx، Netlify، Cloudflare Pages…). السيرفر (الـ API) بيشتغل لوحده على دومين أو subdomain تاني.

## ١. البناء

عنوان الـ API بيتحط وقت البناء، مش وقت التشغيل:

```sh
cd web
VITE_API_URL=https://api.example.com VITE_GOOGLE_CLIENT_ID= npm run build
```

على ويندوز PowerShell:

```powershell
$env:VITE_API_URL="https://api.example.com"; npm run build -w web
```

ارفع **محتوى** `web/dist` (مش الفولدر نفسه) لجذر الموقع.

## ٢. الرجوع لـ index.html

الصفحات زي `/transactions` مش ملفات حقيقية، فالاستضافة لازم ترجّع `index.html` لأي مسار مش موجود:

| الاستضافة | المطلوب |
|---|---|
| Apache / cPanel / LiteSpeed | ملف `.htaccess` بيتنسخ لوحده مع البناء. اتأكد إن الملفات المخفية اترفعت. |
| Netlify / Cloudflare Pages | ملف `_redirects` بيتنسخ لوحده. |
| Nginx | `try_files $uri $uri/ /index.html;` جوه `location /` |

## ٣. السيرفر

في `server/.env`:

- `CORS_ORIGINS=https://example.com` (عنوان الموقع بالظبط، من غير `/` في الآخر).
- لو الموقع والـ API على نفس الدومين الأساسي (`example.com` و `api.example.com`) سيب `COOKIE_SAME_SITE=strict`.
- لو على دومينات مختلفة خالص، حط `COOKIE_SAME_SITE=none` (لازم HTTPS و `NODE_ENV=production`).
