# نشر ناصح على سيرفرك وتجربة التطبيق على الموبايل

الشرح ده بيفترض سيرفر Linux (Ubuntu) ودومينين: `example.com` للموقع و`api.example.com` للـ API. بدّل `example.com` بدومينك. من غير Docker.

## ١. اللي لازم يتركّب على السيرفر (مرة واحدة)

| الحاجة | ليه | الأمر |
|---|---|---|
| Node 22 أو أحدث (يفضّل 24) | يشغّل الـ API | من nodejs.org أو `nvm install 24` |
| PostgreSQL 16+ | قاعدة البيانات | `sudo apt install postgresql` |
| pm2 | يشغّل الـ API ويرجّعه لو وقع | `sudo npm i -g pm2` |
| nginx | يقدّم الموقع ويوصّل `api.example.com` للـ API | `sudo apt install nginx` |
| certbot | شهادة HTTPS مجانية | `sudo apt install certbot python3-certbot-nginx` |
| git | تنزّل الكود | `sudo apt install git` |

## ٢. قاعدة البيانات

```sh
sudo -u postgres psql
```

جوه psql (غيّر كلمة السر):

```sql
CREATE USER naseh WITH PASSWORD 'ضع-كلمة-سر-قوية';
CREATE DATABASE naseh OWNER naseh;
\q
```

## ٣. تنزيل الكود وملف الإعدادات

```sh
git clone https://github.com/essamaboelmgd/Naseh.git
cd Naseh
npm ci
cp server/.env.example server/.env
```

افتح `server/.env` وعدّل:

| المتغير | القيمة |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `4000` |
| `DATABASE_URL` | `postgresql://naseh:كلمة-السر@localhost:5432/naseh` |
| `CORS_ORIGINS` | `https://example.com` (من غير `/` في الآخر) |
| `JWT_SECRET` | سر عشوائي، تولّده بالأمر تحت |
| `OTP_PEPPER` | سر عشوائي تاني (مختلف) |
| `COOKIE_SAME_SITE` | `strict` (الموقع والـ API على نفس الدومين الأساسي) |
| `OTP_FIXED_CODE` | سيبه فاضي (ممنوع في الإنتاج) |
| `SMS_PROVIDER` | `log` أثناء التجربة، شوف القسم ٧ |

توليد سر عشوائي (نفّذه مرتين، سر لكل متغير):

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## ٤. بناء السيرفر وتشغيله بـ pm2

```sh
npm run build -w server
npm run db:deploy -w server
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

- `pm2 startup` هيطبعلك أمر `sudo ...` انسخه ونفّذه، عشان pm2 يشتغل لوحده بعد إعادة تشغيل السيرفر.
- ملف `ecosystem.config.cjs` في جذر المشروع بيشغّل حاجتين: `naseh-api` (الـ API)، و`naseh-networth-snapshot` (مهمة بتشتغل كل يوم ١٢:١٠ بعد منتصف الليل بتسجّل لقطة صافي الثروة).
- تتأكد: `pm2 status` و`curl http://127.0.0.1:4000/health`.
- أوامر مفيدة: `pm2 logs naseh-api`، `pm2 restart naseh-api`، `pm2 stop naseh-api`.

اعمل نفسك أدمن (غيّر الرقم برقمك، مرة واحدة):

```sh
npm run admin:grant -w server -- 01012345678
```

## ٥. بناء الموقع ورفعه

عنوان الـ API بيتحط وقت البناء:

```sh
VITE_API_URL=https://api.example.com npm run build -w web
sudo mkdir -p /var/www/naseh
sudo cp -r web/dist/. /var/www/naseh/
```

## ٦. nginx وHTTPS

ملف `/etc/nginx/sites-available/naseh`:

```nginx
server {
  server_name example.com;
  root /var/www/naseh;
  index index.html;
  location / { try_files $uri $uri/ /index.html; }
}

server {
  server_name api.example.com;
  location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```sh
sudo ln -s /etc/nginx/sites-available/naseh /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com -d api.example.com
```

(لازم الدومينين يكونوا موجّهين لـ IP السيرفر قبل certbot.) بعدها افتح `https://example.com`.

## ٧. تسجيل الدخول لحد ما نربط SMS

مزوّد الـ SMS لسه مش متربط (مؤجل لحد ما تجيب بياناته). في الإنتاج من غير مزوّد، السيرفر بيرفض يبعت الكود. عشان تجرّب:

- حط `SMS_PROVIDER=log` في `server/.env` ثم `pm2 restart naseh-api`.
- اطلب الكود من شاشة الدخول، وشوفه في `pm2 logs naseh-api` (سطر فيه `SMS (logged, not sent)`).
- ده للتجربة بس. **ماتسيبوش على `log` لما يبقى فيه مستخدمين حقيقيين**، لأن أي حد بيدخل اللوج يشوف أكواد الدخول. لما نربط SMS هنشيله.

## ٨. تحديث بعد أي تعديل

```sh
git pull
npm ci
npm run build -w server
npm run db:deploy -w server
pm2 restart naseh-api
VITE_API_URL=https://api.example.com npm run build -w web
sudo cp -r web/dist/. /var/www/naseh/
```

## ٩. تطبيق الموبايل (Android) للتجربة

### الطريقة الأولى: من جهازك (محتاج Flutter و Android SDK)

```sh
cd mobile
flutter pub get
flutter build apk --release --dart-define=API_URL=https://api.example.com --dart-define=WEB_ORIGIN=https://example.com
```

الملف الناتج: `mobile/build/app/outputs/flutter-apk/app-release.apk`. ابعته لموبايلك (واتساب أو كابل أو Drive) وافتحه، وفعّل «تثبيت من مصادر غير معروفة» لو طلب.

أو وصّل الموبايل بكابل USB وفعّل «تصحيح USB»، وبعدين: `flutter install` (أو `adb install -r app-release.apk`).

### الطريقة التانية: من GitHub (من غير ما تبني بنفسك)

كل push بيبني ملف APK في GitHub Actions. من صفحة الـ repo اختار Actions، آخر تشغيل ناجح، ونزّل `naseh-apk` من Artifacts. عشان الـ APK يتصل بسيرفرك: في الـ repo على GitHub روح Settings، ثم Variables، وأضف `API_URL` بقيمة `https://api.example.com`. من غيره الـ APK بيشاور على `10.0.2.2` (محاكي أندرويد بس).

### ملاحظات مهمة

- لازم `API_URL` يكون **HTTPS**. أندرويد بيمنع `http` في النسخة release.
- الـ APK موقّع حالياً بمفتاح debug، يصلح للتجربة على موبايلك لكن **مش** للرفع على Google Play. للنشر هنعمل مفتاح توقيع حقيقي في المرحلة ١٢، وماحدش يحطه في Git.
- iOS: محتاج جهاز Mac أو خدمة Codemagic، وده مجدول في المرحلة ١٢.
- لو غيّرت عنوان الـ API لازم تبني الـ APK من جديد (العنوان بيتحط وقت البناء).

## ١٠. إصدار أندرويد موقّع من GitHub

1. جهّز مفتاح توقيع خاص بيك واحتفظ بنسخة احتياطية آمنة منه. ماترفعش المفتاح أو كلمات السر في Git.
2. في إعدادات المستودع، افتح Secrets and variables ثم Actions. أضف أسرار `ANDROID_KEYSTORE_BASE64` و`ANDROID_KEYSTORE_PASSWORD` و`ANDROID_KEY_ALIAS` و`ANDROID_KEY_PASSWORD`. قيمة الأول هي ملف المفتاح مشفّر بصيغة Base64، وده ترميز فقط فاحفظه في Secrets.
3. أضف متغيري `API_URL` و`WEB_ORIGIN` بعنواني HTTPS الفعليين للسيرفر والموقع.
4. حدّث `version` في `mobile/pubspec.yaml`، واعمل commit وpush. بعد كده أنشئ وادفع tag مطابق لرقم النسخة، زي `v0.1.0` للنسخة `0.1.0+1`.
5. افتح Actions وتابع Android release. لو البيانات أو التوقيع ناقصين، البناء هيفشل. بعد النجاح هتلاقي APK وAAB في مسودة Release تراجعها وتنشرها لما تكون جاهز.

بناء CI العادي للمراجعة لسه بيستخدم توقيع التطوير. مسار الإصدار الموقّع بيطلب كل بيانات التوقيع. تقدر كمان تضبط متغيرات `NASEH_KEYSTORE_PATH` و`NASEH_KEYSTORE_PASSWORD` و`NASEH_KEY_ALIAS` و`NASEH_KEY_PASSWORD` محليًا وقت البناء، مع `NASEH_REQUIRE_RELEASE_SIGNING=true` لمنع الرجوع لتوقيع التطوير.
