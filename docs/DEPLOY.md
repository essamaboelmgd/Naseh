# نشر ناصح على سيرفرك وتجربة التطبيق على الموبايل

عند تحديث نسخة موجودة، خُد نسخة احتياطية لقاعدة البيانات وطبّق
`npm run db:deploy -w server` قبل تشغيل السيرفر الجديد. حدّث الويب والموبايل
مع السيرفر لأن عمليات مالية زي التسجيل والمرتجع والدفع بقت تتطلب مفتاح إعادة محاولة.
النسخ القديمة اللي مابتبعتش المفتاح هيتمنع منها تنفيذ العمليات دي.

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
| `ACCESS_TOKEN_TTL_MINUTES` | مدة توكن الدخول بالدقايق، من 1 إلى 1440، الافتراضي 15 |
| `REFRESH_TOKEN_TTL_DAYS` | مدة تجديد الجلسة بالأيام، من 1 إلى 365، الافتراضي 30 وبتبدأ من جديد عند كل تجديد ناجح |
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
- ملف `ecosystem.config.cjs` بيشغّل الـ API ومهمة لقطة صافي الثروة وملخص تليجرام وعامل إرسال الإشعارات. تفاصيل تليجرام في [دليل المرحلة ٩](PHASE-9-TESTING.md)، وإعداد الإشعارات تحت.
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

إعدادات `VITE_` عامة وبتدخل في ملفات الموقع وقت البناء. تقدر تضبط `VITE_REFRESH_EARLY_SECONDS` في `web/.env` لتجديد الجلسة قبل طلب API بمدة قصيرة. مدة التوكن الفعلية بيتحكم فيها السيرفر وحده. أي تعديل لإعدادات الويب يحتاج بناء ورفع جديدين.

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

## ١١. إذن قراءة رسائل البنك على Android

- إذن `READ_SMS` في نسخة Android الحاليّة مقيّد من Google Play. استخدام إدارة الميزانية عبر SMS موجود ضمن الاستثناءات المحتملة، لكنه يحتاج مراجعة وموافقة Google، مع نموذج Permissions Declaration في Play Console وتوضيح الميزة الأساسية في وصف التطبيق. [سياسة أذونات SMS في Google Play](https://support.google.com/googleplay/android-developer/answer/10208820).
- قبل رفع نسخة تحتوي على الإذن إلى Google Play، احصل على الموافقة المناسبة. لو لم يتم قبول الاستثناء، أزل `READ_SMS` من الـ manifest قبل النشر واستخدم مسار مشاركة الرسالة يدويًا والمراجعة. الإذن نفسه hard restricted على Android، ولذلك قد يرفضه النظام أو مثبّت التطبيق حتى عند موافقة المستخدم. [توثيق READ_SMS في Android](https://developer.android.com/reference/android/Manifest.permission#READ_SMS).
- مسح الرسائل في ناصح يبدأ بطلب المستخدم للبحث عن مرسل محدد، ثم موافقة صريحة وطلب إذن Android عند الحاجة. يعيد أحدث ٥٠ رسالة مطابقة كحد أقصى للمراجعة فقط. لا توجد قراءة دورية أو مستقبل رسائل في الخلفية، ولا تسجيل تلقائي للعمليات. لا يقرأ iOS صندوق الرسائل ويستخدم Shortcuts أو الإدخال اليدوي.
# تليجرام

إعداد البوت اختياري. ضيف `TELEGRAM_BOT_TOKEN` و`TELEGRAM_BOT_USERNAME` و`TELEGRAM_WEBHOOK_SECRET` في `server/.env` فقط. بعد تشغيل الـ API على HTTPS نفّذ `npm run telegram:webhook -w server -- https://api.example.com` مع دومينك الفعلي. راجع [دليل المرحلة ٩](PHASE-9-TESTING.md) للربط والتجربة.

عملية PM2 المسماة `naseh-telegram-daily` بتراجع الملخص كل ١٥ دقيقة. الإرسال متوقف لكل مستخدم لحد ما يبعث `/daily on` للبوت. المدة المسموحة من ٨ لحد قبل ١٠ صباحًا بتوقيت القاهرة.

# إشعارات المتصفح والموبايل

الإشعارات داخل التطبيق شغالة من غير مزوّد خارجي. لإرسالها للجهاز بعد قفل الصفحة أو التطبيق، جهّز الآتي.

1. للويب، نفّذ `npx web-push generate-vapid-keys` مرة واحدة. حط المفتاحين في `WEB_PUSH_PUBLIC_KEY` و`WEB_PUSH_PRIVATE_KEY` داخل `server/.env`، وحط وسيلة تواصل حقيقية في `WEB_PUSH_SUBJECT` بصيغة `mailto:` أو HTTPS. احتفظ بالمفتاح الخاص على السيرفر فقط.
2. للموبايل، جهّز مشروع Firebase Messaging للتطبيق. حط معرف المشروع في `FCM_PROJECT_ID`، ووفّر بيانات اعتماد حساب خدمة مخوّل بالإرسال على السيرفر. تقدر تضبط `GOOGLE_APPLICATION_CREDENTIALS` لمسار ملف محمي خارج المستودع. على iOS جهّز APNs وميزة Push Notifications في حساب Apple والتوقيع. للبناء المفعّل فيه الإرسال، اضبط إعداد Xcode المسمى `NASEH_PUSH_ENTITLEMENTS` على `Runner/RunnerPush.entitlements` حسب [شرح الموبايل](../mobile/lib/features/push/README.md).
3. إعدادات تطبيق Firebase العامة بتتحط وقت البناء. انسخ القيم المطابقة لتطبيقك من Firebase إلى متغيرات `NASEH_FIREBASE_*` الموضحة في `mobile/.env.example`. لبناء Android من GitHub حط متغيرات Android الأربعة في Actions Variables. ما تحطش ملف حساب الخدمة في التطبيق أو GitHub.
4. أعد تشغيل `pm2 restart ecosystem.config.cjs --update-env` بعد تحديث الإعدادات. اتأكد إن `naseh-web-push` شغال في `pm2 status`. من الإعدادات فعّل إشعارات الجهاز ووافق على إذن النظام.
5. اختبر بتنبيه جديد بعد التفعيل. الدخول مطلوب لتسجيل الجهاز، وعامل الإرسال مستقل عن انتهاء جلسة المتصفح. الخروج الصريح يحاول إزالة التسجيل. تفاصيل التجربة في [دليل ١٠](PHASE-10-TESTING.md).
