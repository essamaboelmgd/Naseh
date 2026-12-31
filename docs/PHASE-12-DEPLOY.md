# نشر المرحلة ١٢

## بناء iOS للمراجعة

يشغّل [سير عمل iOS](../.github/workflows/ios-unsigned.yml) بناء Flutter على macOS عند تغيير ملفات الموبايل في طلب دمج أو عند الدفع إلى `main`. يمكن تشغيله يدويًا من تبويب Actions أيضًا.

ينتج البناء ملف `naseh-unsigned.ipa`. الملف **غير موقّع**: لا يُثبّت على iPhone إلا بعد توقيعه بحساب Apple، والحساب المجاني يكفي للتجربة لمدة ٧ أيام حسب [خطوات iPhone](MASTER-TESTING.md#التجربة-على-iphone-من-غير-اشتراك-مطورين-apple). لا يصلح للرفع إلى App Store Connect. تُحفظ الملفات في GitHub Actions لمدة 14 يومًا، ويحتاج تنزيلها إلى صلاحية الوصول المناسبة للمستودع.

يستخدم البناء متغيري المستودع `API_URL` و`WEB_ORIGIN` إن وُجدا. القيم الافتراضية نطاقات تجريبية غير قابلة للوصول، فلا تعمل النسخة معها ضد خدمة حية. هذه عناوين عامة تدخل في التطبيق. لا يحتاج سير العمل إلى شهادات أو مفاتيح توقيع.

للبناء على جهاز Mac عليه Xcode وFlutter:

```sh
cd mobile
flutter pub get
flutter build ios --release --no-codesign \
  --dart-define="API_URL=https://api.example.com" \
  --dart-define="WEB_ORIGIN=https://example.com"
```

استبدل العناوين بعناوين بيئتك. راجع ناتج البناء في `build/ios/iphoneos/Runner.app`.

## توقيع وإصدار iOS

1. انضم إلى Apple Developer Program وأنشئ سجل التطبيق في App Store Connect. تأكد أن معرّف التطبيق يطابق معرّف الحزمة في مشروع Runner.
2. افتح `mobile/ios/Runner.xcworkspace` في Xcode. اختر فريقك في Signing & Capabilities واضبط التوقيع التلقائي أو شهادة التوزيع وملف provisioning المناسبين. راجع الصلاحيات المطلوبة ومعرّف الحزمة قبل الأرشفة.
3. اضبط إصدار التطبيق ورقم البناء في `mobile/pubspec.yaml` وتأكد أن رقم البناء جديد للإصدار المقصود. اضبط عناوين HTTPS العامة وراجع إعدادات الخصوصية والبيانات في App Store Connect.
4. أنشئ أرشيفًا موقّعًا من Xcode عبر Product > Archive، أو استخدم أمر Flutter التالي بعد إعداد التوقيع على جهاز البناء:

```sh
cd mobile
flutter pub get
flutter build ipa --release \
  --dart-define="API_URL=https://api.example.com" \
  --dart-define="WEB_ORIGIN=https://example.com"
```

ينتج Flutter أرشيف Xcode في `build/ios/archive/` ويحاول تصدير IPA إلى `build/ios/ipa/`. استخدم Organizer لاختيار توزيع TestFlight أو App Store Connect والتحقق والرفع. يتطلب الإصدار الموقّع حساب Apple وإعدادات توقيع صالحة. لا يعيد تغليف ملف CI غير الموقّع إنشاء أرشيف توزيع.

إذا كانت إشعارات iOS مطلوبة، راجع [إعدادات الإشعارات](../mobile/lib/features/push/README.md) لتفعيل صلاحية Push وربط APNs مع Firebase ومطابقة بيئة التوقيع. لا تضع شهادات أو مفاتيح أو بيانات اعتماد في المستودع أو متغيرات العميل.

مراجع التشغيل [Flutter لإصدار iOS](https://docs.flutter.dev/deployment/ios) و[التوزيع عبر Xcode](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases/).

## نشر الويب

1. ابنِ الويب بعنوان API العام من جذر المشروع.

```sh
VITE_API_URL=https://api.example.com npm run build -w @naseh/web
```

2. ارفع محتويات `web/dist` إلى الاستضافة الثابتة، بما فيها الملفات المخفية اللازمة. اضبط الرجوع إلى `index.html` للمسارات التي لا تقابل ملفًا. راجع [دليل استضافة الويب](DEPLOY-WEB.md) و[دليل نشر السيرفر](DEPLOY.md) لإعداد HTTPS وCORS والكوكيز.
3. البناء يولّد صفحات HTML أولية للمسارات `/welcome` و`/privacy` و`/terms` و`/help` و`/download`. ارفع مجلدات الصفحات مع باقي محتويات `dist`، واضبط الاستضافة لخدمة `index.html` داخل المجلدات والرجوع لصفحة التطبيق لبقية المسارات.

تحقق من فتح كل مسار مباشرة وبعد إعادة التحميل، ومن عمل روابط `/welcome` و`/signin`. راجع العرض بالعربية واتجاهه من اليمين لليسار، وجرّب التحويل إلى الإنجليزية على الهاتف والكمبيوتر. صفحات المعلومات لها ملفات HTML أولية مستقلة في ناتج البناء.

قبل النشر العام، يراجع صاحب الخدمة نصوص الخصوصية والشروط مع متطلبات الخدمة الفعلية ويضيف وسيلة تواصل رسمية بدل التنبيه المؤقت. لا تعرض صفحة التحميل رابط متجر أو ملف تثبيت عامًا حتى يتوفر إصدار منشور فعليًا.
