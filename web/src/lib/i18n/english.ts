import { englishPart0 } from './english-part0';
import { englishPart1 } from './english-part1';
import { englishPart2 } from './english-part2';
import { englishBilling } from './english-billing';
import { englishAdmin } from './english-admin';
import { englishHabits } from './english-habits';
import { englishManage } from './english-manage';
import { englishCleanup } from './english-cleanup';
import { englishCorrections } from './english-corrections';

// UI copy is keyed by the original Arabic text. User-entered content is never translated.
const copy = `
نظرة عامة|Overview
البطاقات|Cards
التخطيط|Planning
الخطة المالية|Financial plan
الالتزامات والاشتراكات|Commitments
الثروة|Wealth
الاستثمارات|Investments
الذهب|Gold
الناس|People
الديون والسلف|Debts and loans
أدوات ذكية|Smart tools
اسأل ناصح|Ask Naseh
بريميوم|Premium
التسجيل التلقائي|Automatic capture
دوّر على أي حاجة|Search anything
الوصف|Description
بنفتح قريب|Opening soon
احجز مكانك في ناصح قبل ما نفتح.|Reserve your spot in Naseh before we open.
فلوسك كلها في مكان واحد|All your money in one place
خطة تناسب يومك|A plan that fits your day
ناصح يساعدك تفهم فلوسك|Naseh helps you understand your money
احجز مكاني|Reserve my spot
مصاريفك بتتسجل لوحدها من رسايل البنك على أندرويد|Spending recorded from your bank messages on Android
أول 500 يسجلوا: 3 شهور بريميوم مجانًا + خصم 50% بعدها|First 500 to join: 3 months of Premium free + 50% off after
إنت عضو مؤسس|You are a founding member
عضو مؤسس|Founding member
إنت مسجل قبل كده|You are already on the list
ليك 3 شهور بريميوم مجانًا وخصم 50% بعدها.|You get 3 months of Premium free, then 50% off.
ابعت لصاحبك على واتساب|Send to a friend on WhatsApp
سجّلت في ناصح، تطبيق مصري بيرتّب مصاريفك ويقولك كل يوم تقدر تصرف كام. احجز مكانك:|I joined Naseh, an Egyptian app that organizes your spending and tells you what you can spend each day. Reserve your spot:
المحافظة|Governorate
اختار محافظتك|Choose your governorate
اختار محافظتك.|Choose your governorate.
اكتب اسمك.|Enter your name.
اكتب رقم موبايل مصري صحيح: 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015.|Enter a valid Egyptian mobile number: 11 digits starting with 010, 011, 012 or 015.
اكتب إيميل صحيح، زي name@gmail.com.|Enter a valid email, such as name@gmail.com.
هنستخدم بياناتك عشان نبلغك بالافتتاح وعرضك بس.|We use your details only to tell you about the opening and your offer.
سياسة الخصوصية|Privacy policy
رقم الموبايل أو الإيميل|Phone number or email
ادخل برقم موبايلك أو إيميلك وكلمة المرور.|Sign in with your phone number or email and your password.
تسجيل الدخول|Sign in
الرقم أو الإيميل ده عليه حساب قبل كده. ادخل بكلمة المرور.|This number or email already has an account. Sign in with your password.
الإيميل ده على حساب بكلمة مرور. ادخل بيها الأول، وبعدين اربط جوجل أو الإيميل من الإعدادات.|This email is on an account with a password. Sign in with it first, then link Google or email in Settings.
الناس جاية منين|Where people come from
زيارات الموقع|Site visits
الزيارات|Visits
سجّلوا|Joined
الحملة|Campaign
مباشر|Direct
تطبيق الموبايل|Mobile app
الترتيب|Position
حذف من قايمة الانتظار|Remove from the waitlist
بياناته هتتمسح نهائيًا ومكانه مش هيرجع. ترتيب الباقيين زي ما هو.|Their details are deleted for good and the place is not given back. Everyone else keeps their position.
القاهرة|Cairo
الجيزة|Giza
الإسكندرية|Alexandria
القليوبية|Qalyubia
الدقهلية|Dakahlia
الشرقية|Sharqia
الغربية|Gharbia
المنوفية|Monufia
البحيرة|Beheira
كفر الشيخ|Kafr El Sheikh
دمياط|Damietta
بورسعيد|Port Said
الإسماعيلية|Ismailia
السويس|Suez
الفيوم|Fayoum
بني سويف|Beni Suef
المنيا|Minya
أسيوط|Asyut
سوهاج|Sohag
قنا|Qena
الأقصر|Luxor
أسوان|Aswan
البحر الأحمر|Red Sea
الوادي الجديد|New Valley
مطروح|Matrouh
شمال سيناء|North Sinai
جنوب سيناء|South Sinai
خطة تقولك كل يوم تقدر تصرف كام|A plan that tells you what you can spend each day
عمرنا ما هنطلب باسورد البنك. ناصح بيقرا الرسايل بس ومش بيحرّك فلوس.|We will never ask for your bank password. Naseh only reads messages and never moves money.
ناصح بيرد على أسئلة الفلوس واستخدام التطبيق بس، وبيفتكر المحادثة اللي مفتوحة كلها.|Naseh answers money and app questions and remembers the open conversation.
افتح القائمة|Open menu
اقفل القائمة|Close menu
اطوي القائمة|Collapse menu
وسّع القائمة|Expand menu
الإدارة|Admin
تصدير البيانات|Export data
أهلاً|Welcome
أهلاً بيك في ناصح|Welcome to Naseh
إجمالي الفلوس اللي معاك|Total money you have
ضيف حساب|Add account
حذف|Delete
ميزانية|Budget
راجع الرمز والسعر، واكتب سعر أكبر من صفر.|Check the symbol and enter a price above zero.
؟|?
أيوه|Yes
لأ|No
من الأدمن|By admin
دفع|Payment
رجّع الحساب|Restore account
أوقف الحساب|Suspend account
شيل صلاحية الأدمن|Remove admin access
خليه أدمن|Make admin
أنهِ الخطة|End plan
فعّل|Activate
من حساب|from
سجّل دين|Record debt
أكل وطلبات|Food and dining
سوبرماركت|Groceries
البيت|Home
تسوق|Shopping
صحة|Health
تعليم|Education
موبايل ونت|Phone and internet
هدايا ومناسبات|Gifts and occasions
مرتب|Salary
شغل حر|Freelance work
هدية|Gift
فاضل للصرف|Left to spend
دخل اتسجل|Income recorded
مخصص للأهداف|Allocated to goals
التزام|Commitment
سداد|Payment
حساب|Account
مفيش معاملات مع|No transactions with
لسه.|yet.
من غير تحويل شهري|No monthly contribution
رصيد بالسالب|Negative balance
كل الحسابات|All accounts
كل الفئات|All categories
العملية|Transaction
عدّت بـ|Over by
امسح|Delete
شوف الكل|View all
في الشهر|per month
من غير ميعاد|No deadline
أول ما تضيف فلوس لهدف هتلاقيها هنا.|Your goal contributions will appear here.
كشف PDF|PDF statement
فكّره على واتساب|Remind on WhatsApp
الصافي:|Net:
عليه|owes
الصافي: إنت عليك|Net: you owe
إجمالي اللي رجّعه|Total repaid
إجمالي اللي سدّدته|Total you repaid
إجمالي اللي سلّفته|Total you lent
إجمالي اللي استلفته|Total you borrowed
لسه مرجّعش حاجة.|Nothing repaid yet.
لسه مسدّدتش حاجة.|You haven't repaid anything yet.
وإدارتها|and manage them
يستحق|Due
ضيف هدف|Add goal
ضيف دفعة|Add payment
+ هدف|+ Goal
ادفع أو شوف الكل|Pay or view all
صندوق الطوارئ ومقدم العربية ومصيف الساحل: حدّد هدف وتابع وصلت لفين.|Set a goal, such as an emergency fund or holiday, and track your progress.
العربية|Arabic
بدون اسم|Unnamed
عمليات اتكررت في حساباتك. تابعها عشان تتفكّر قبل ميعادها.|These transactions repeated in your accounts. Follow them for payment reminders.
تابعها|Follow
فواتير|Bills
أقساط|Installments
مفيش حاجة من النوع ده.|No payments of this type.
ميزانيات|budgets
أهداف|goals
أصول استثمار|investment assets
بنك للرسايل|bank message senders
سؤال لناصح في الشهر|questions for Naseh per month
أسئلة لناصح بلا حد|Unlimited questions for Naseh
قراية الإيصالات|Receipt scanning
لحد|Up to
أفراد|members
خلصانين|Settled
خلصان|Settled
آخر حركة:|Latest activity:
للجرام|per gram
عيارات|Karats
جنيهات دهب|Gold pounds
شهرياً|monthly
تستحق|Matures
عائد ثابت|Fixed yield
جرام|grams
آخر تحديث|Last updated
سعر الدولار من|Dollar rate by
السعر من|Price by
قديم|Outdated
عيار|Karat
معاك|You have
مفيش معاك منه|You have none
بعت|Sell
جديدة|new
مكررة|duplicates
بوت تليجرام|Telegram bot
الربط مش متاح دلوقتي.|Connection is unavailable right now.
سدّدوا|settled
قالوا إنهم دفعوا|said they paid
ملف CSV|CSV file
ملف PDF أو XLSX|PDF or XLSX file
ابعت للاستخراج والمراجعة|Extract and review
التزامات|Commitments
أقربها|Next:
مفيش حد بالفلتر ده.|No one matches this filter.
حوّل|Transfer
وزّع الحساب على اللي كان معاك، وتابع مين دفع.|Split the bill with everyone and track who paid.
هتدفع|You'll pay
تقريبًا|approximately
اتدفع من التزامات الشهر|Paid toward this month's commitments
دفعت|Paid
سبت|Sat
حد|Sun
اتنين|Mon
تلات|Tue
أربع|Wed
خميس|Thu
جمعة|Fri
دفعة بمجموع|payments totaling
ميزانيات بلا حد|Unlimited budgets
أهداف بلا حد|Unlimited goals
أصول استثمار بلا حد|Unlimited investments
كل البنوك والمحافظ|All banks and wallets
استيراد كشوف الحساب|Import statements
تصدير Excel وPDF|Export Excel and PDF
العيلة بلا حد|Unlimited family members
ضروريات / رغبات / ادخار|Essentials / wants / savings
جرام عيار 24|24 karat gram
نشط|Active
موقوف|Suspended
عدّيت حد الميزانية|You exceeded your budget
قربت من حد الميزانية|You're nearing your budget limit
السعر وصل للحد اللي حددته|The price reached your alert level
تذكير بموعد الدفعة|Payment due reminder
عندك موعد النهارده|You have an appointment today
ده التذكير اللي طلبته|Here's the reminder you requested
بـ|by
من الميزانية|of the budget
يعني|That's
أكيد؟ هتتمسح نهائي|Confirm permanent deletion?
امسح الميزانية|Delete budget
عديت الحد بـ|Over budget by
ضيف الميزانية|Add budget
مثلاً: الأكل|For example: food
نبّهني لما أوصل لـ|Alert me when I reach
الباقي|Other
من الحد|of the limit
محافظ|Wallets
الهدف|Target
ادخر|Save
أول ما تقبض|as soon as you get paid
ضروريات|Essentials
رغبات|Wants
ادخار واستثمار|Savings and investments
سداد ديون|Debt repayment
إيجار، فواتير، مواصلات، أكل البيت|Rent, bills, transport, groceries
خروج، طلبات، تسوق، اشتراكات|Dining out, delivery, shopping, subscriptions
طوارئ، أهداف، شهادات|Emergency fund, goals, certificates
دهب، صناديق، شهادات، أسهم|Gold, funds, certificates, stocks
أقساط وسلف عليك|Installments and loans you owe
الادخار|Savings
الطوارئ|Emergency fund
الالتزامات|Commitments
ادخر الأول|Pay yourself first
من غير حد|No limit
كشف الحساب الجاي|Next statement
المبلغ المستخدم|Used
من حد|Limit
لسه متحددش|Not set yet
الكشف|Statement
رصيدك في آخر 6 شهور|Your balance over 6 months
هتشوف هنا رصيدك كان بيطلع وينزل إزاي شهر بشهر.|Monthly balance history will appear here.
صرفت من ميزانية|Spent from the budget for
يومي: تقدر تصرف|Daily: you can spend
لحد آخر الشهر|until the end of the month
هتنتهي في|Ends on
التجربة بتخلص في|Trial ends on
بتتجدد في|Renews on
أيام|days left
ابدأ ببلاش|Start free
مصروف مقترح|Suggested expense
دخل مقترح|Suggested income
الفئة:|Category:
اتسجلت العملية|Transaction recorded
المحادثات الأخيرة|Recent conversations
تعذّر تحميل السجل.|Could not load conversation history.
أكّد مسح السجل|Confirm clearing history
المحادثة|Conversation
مصروفي الفترة دي كام؟|How much have I spent recently?
دخلي الفترة دي كام؟|How much have I earned recently?
متاحلي أصرف كام النهارده؟|How much can I spend today?
خدمة ناصح مش متاحة دلوقتي.|Ask Naseh is unavailable right now.
الموافقة على إرسال السؤال|Approve sending your question
هيتبعت سؤالك وتاريخ اليوم وملخص الدخل والصرف والمتاح اليوم ومعرّفات وأسماء الحسابات والفئات والعملات وأنواع الفئات إلى مزوّد الذكاء الاصطناعي. راجع سؤالك قبل الإرسال.|Your question, today's date, income, spending, available amount, and account and category details will be sent to the AI provider. Review your question before sending.
معاينة الملخص المالي المرسل|Preview the financial summary sent
الملخص المالي غير متاح للمعاينة دلوقتي.|The financial summary cannot be previewed right now.
احفظ السؤال والإجابة عشان تلاقيهم بعدين|Save this question and answer so you can find them later
أوافق على إرسال البيانات دي|I agree to send this data
بريميوم|Premium
وفّر|Save
ج.م|EGP
جرّب 7 أيام ببلاش|Try 7 days free
كل مميزات ناصح مجانًا. بريميوم للذكاء الاصطناعي بس.|All Naseh features are free. Premium is for AI only.
كل مميزات ناصح مجانًا|All Naseh features for free
اسأل ناصح بلا حدود|Unlimited Ask Naseh
قراءة الإيصالات بالذكاء الاصطناعي|AI receipt reading
تسجيل صوتي بالذكاء الاصطناعي|AI voice recording
باقي مميزات ناصح مجانية للكل|All other Naseh features are free for everyone
اسأل ناصح متاح مع بريميوم.|Ask Naseh is available with Premium.
شوف بريميوم|See Premium
سجّل العمليات من رسايل البنك تلقائيًا|Record bank messages automatically
شغّله من تطبيق أندرويد|Turn it on in the Android app
بنك|bank
تعذر التحميل|Could not load
منتج عائد|Yield product
كل يوم|Every day
أنواع الاستثمار|Investment types
الأنواع دي بتظهر للمستخدمين لما يضيفوا استثمار. أي تغيير بيتسجل في السجل.|Users see these types when they add an investment. Every change is recorded in the log.
عدّل|Edit
عائد|Yield
أخرى|Other
شهادة أو وديعة بنكية|Bank certificate or deposit
منتج عائد على المنصة|Platform yield product
كل 3 شهور|Every 3 months
كل 6 شهور|Every 6 months
في الاستحقاق|At maturity
يومي|Daily
طرق صرف العائد|Yield payout options
نسبة العائد الافتراضية (%)|Default yield rate (%)
الاسم بالعربي|Name in Arabic
الاسم بالإنجليزي|Name in English
اكتب الاسم بالعربي والإنجليزي.|Enter the name in Arabic and English.
اكتب نسبة بين 0 و100، أو سيبها فاضية.|Enter a rate between 0 and 100, or leave it empty.
نوع جديد|New type
ضيف النوع|Add type
تعديل نوع الاستثمار|Edit investment type
تعديل مستخدم|User updated
تفعيل خطة|Plan granted
تعديل خطة|Plan updated
تحديث أسعار|Prices updated
إضافة نوع استثمار|Investment type added
تعديل نوع استثمار|Investment type updated
تخصيص نسب الخطة|Customize plan percentages
خصص نسبة من المرتب للادخار|Set aside a share of your salary for savings
نسبة الاستثمار من الادخار|Investment share of savings
دخل متوقع لسه ما اتقبضش|Expected income not yet received
دخل اتسجل|Recorded income
مخصص للأهداف|Allocated to goals
وسائل الدفع المرتبطة|Linked payment methods
صندوق استثمار|Investment fund
صناديق استثمار|Investment funds
قيم اليوم المختار|Amounts for the selected day
صافي الشهر ده|Net this month
الدخل والصرف يوم بيوم|Income and spending by day
إضافة إيميل|Add email
تغيير الإيميل|Change email
إضافة رقم موبايل|Add phone number
تغيير رقم الموبايل|Change phone number
مش متضاف|Not added
ربط Google|Link Google
تم ربط طريقة الدخول.|Sign-in method linked.
اربط طريقة الدخول|Link sign-in method
ترتيب الحسابات|Reorder accounts
حرّك لفوق|Move up
حرّك لتحت|Move down
وسائل الدفع|Payment methods
اربط وسيلة الدفع بحساب بنكي موجود. الرصيد يفضل في الحساب.|Link a payment method to an existing bank account. Its balance stays in the account.
ضيف حساب بنكي الأول عشان تربط وسيلة دفع.|Add a bank account first to link a payment method.
ضيف وسيلة دفع|Add payment method
حذف وسيلة الدفع|Remove payment method
تعديل وسيلة الدفع|Edit payment method
اسم وسيلة الدفع|Payment method name
الحساب البنكي المرتبط|Linked bank account
الجهة (اختياري)|Institution (optional)
بيانات الدخول غير صحيحة أو الجلسة انتهت.|Your sign-in details are invalid or your session has expired.
المسودات|Drafts
لو مش متصل، تقدر تحفظ مسودة عملية على الجهاز وتراجعها قبل إرسالها.|When offline, you can save a transaction draft on this device and review it before sending.
فعّل إشعارات الجهاز من الإعدادات لو حابب تستقبل التذكيرات.|Enable device notifications in Settings to receive reminders.
مفيش اتصال. اتأكد من النت وجرّب تاني.|No connection. Check your internet connection and try again.
الكود غلط.|Invalid code.
الكود خلص وقته. اطلب كود جديد.|The code expired. Request a new one.
استنى شوية وجرّب تاني.|Wait a moment and try again.
راجع البيانات اللي كتبتها.|Check the details you entered.
الطريقة دي مش متاحة دلوقتي.|This sign-in method is currently unavailable.
حصلت مشكلة. جرّب تاني.|Something went wrong. Try again.
يلا بينا|Finish setup
رصيد|Balance
 · تقدر تكمل بعدين| · You can finish later
الرقم|Digit
مستشارك المالي اللي بيتكلم مصري. سجل دخولك وابدأ في دقيقة.|Your financial companion. Sign in to get started.
سجّل برقم موبايلك وكمّل من مكان ما وقفت على التليفون.|Sign in with your phone to pick up where you left off.
هنبعتلك كود من 6 أرقام في رسالة.|We will send a six-digit code by text.
ابعتلي الكود|Send code
غيّر الرقم|Change number
بعتنا كود من 6 أرقام على|We sent a six-digit code to
ثانية|seconds
ابعت كود جديد|Send a new code
ابعت الكود|Send code
تفاصيل يوم بيوم|Daily details
الإجمالي المتراكم حتى اليوم المختار|Running totals through the selected day
اختار اليوم|Choose a day
جولة ناصح|Naseh tour
تخطي|Skip
تم|Done
هنا هتشوف ملخص الدخل والصرف وتقدر تعرف المتاح للصرف.|See your income, spending and safe-to-spend amount here.
ضيف حساباتك من صفحة الحسابات وراجع أرصدتها.|Add accounts from the Accounts page and review their balances.
استخدم زر التسجيل لإضافة دخل أو مصروف أو تحويل ومراجعته قبل الحفظ.|Use the record button to add income, spending or a transfer and review it before saving.
تابع الميزانيات والأهداف والمدفوعات من صفحات الخطة.|Follow budgets, goals and payments in the Plan pages.
الدخول بكلمة المرور|Sign in with a password
الدخول بالإيميل|Sign in with email
الإيميل أو رقم الموبايل|Email or phone number
الإيميل|Email
كلمة المرور|Password
كود التحقق بخطوتين|Two-step verification code
كود التحقق أو الاسترداد|Authenticator or recovery code
كود الاسترداد|Recovery code
استخدم تطبيق التحقق|Use authenticator app
استخدم كود الاسترداد|Use a recovery code
اكتب الكود اللي وصلك على الإيميل.|Enter the code sent to your email.
غيّر بيانات الدخول|Change sign-in details
اكتب كود التحقق أو كود الاسترداد للمتابعة.|Enter an authenticator or recovery code to continue.
إعداد كلمة المرور|Set password
تغيير كلمة المرور|Change password
إعداد تطبيق التحقق|Set up authenticator
إيقاف تطبيق التحقق|Disable authenticator
أعد كلمة المرور|Confirm password
كلمتا المرور مش متطابقتين.|Passwords do not match.
تم حفظ التغيير.|Change saved.
احفظ أكواد الاسترداد في مكان آمن. كل كود يُستخدم مرة واحدة.|Store recovery codes somewhere safe. Each code can be used once.
جهّز تطبيق التحقق قبل بدء الإعداد.|Have your authenticator app ready before starting.
أضف المفتاح ده لتطبيق التحقق، وبعدها اكتب الكود من التطبيق.|Enter this key in your authenticator app, then enter its code.
سجّل خروج وادخل تاني قبل تغيير إعدادات الأمان.|Sign out and sign in again before changing security settings.
استخدم 10 حروف على الأقل.|Use at least 10 characters.
اختار البنوك والمحافظ اللي معاك واكتب رصيد كل حساب. تقدر تضيف حسابات بعدين.|Choose your banks and wallets and enter each balance. You can add accounts later.
اكتب الرصيد، حتى لو صفر.|Enter the balance, even if it is zero.
اكتب اسم للحساب.|Enter an account name.
اكتب رصيد صحيح.|Enter a valid balance.
مرتبك بينزل يوم كام؟|Which day do you get paid?
لو دخلك مش ثابت سيبها زي ما هي.|Leave this unchanged if your income is irregular.
يوم|Day
مش ثابت|Irregular
نقدي|Cash
البنك الأهلي|National Bank of Egypt
بنك مصر|Banque Misr
إنستاباي|InstaPay
فودافون كاش|Vodafone Cash
بطاقة ائتمان|Credit card
+ حساب تاني|Other account
عليك كام؟|Amount owed
رصيدك كام؟|Balance
جنيه مصري|Egyptian pound
دولار أمريكي|US dollar
ريال سعودي|Saudi riyal
درهم إماراتي|UAE dirham
دينار كويتي|Kuwaiti dinar
يورو|Euro
عملات أخرى|Other currencies
القيم دي مش محسوبة في الإجمالي لعدم تحويل العملات.|These amounts are excluded from the total because currencies are not converted.
أصول|Assets
الدخل في الفترة|Income in this period
الصرف في الفترة|Spending in this period
حصة اليوم|Today's allowance
اسأل ناصح عن مصاريفك وخطتك المالية.|Ask Naseh about your spending and financial plan.
رسالة بنك|Bank message
الصوت|Voice
مفيش عمليات هنا لسه.|No transactions here yet.
مقدرناش نجيب بيانات الاشتراك.|Could not load subscription details.
ابدأ ببلاش. ادفع لما ناصح يوفرلك أكتر من تمنه.|Start free. Pay when Naseh saves you more than it costs.
ضيف فاتورة أو اشتراك أو قسط، وهنفكّرك قبل ميعاده.|Add a bill, subscription, or installment and we will remind you before it is due.
مفيش مصروفات على الفئات دي في الفترة دي.|No spending in these categories during this period.
هتشوف هنا رصيدك كان بيطلع وينزل إزاي شهر بشهر.|See how your balance changes month by month here.
رصيدك في آخر 6 شهور|Your balance over the last 6 months
ملخص الكارت|Card summary
ملخص الكارت|Card summary
ملخص الكارت|Card summary
تعذّر تحديث الإشعارات، جرّب تاني|Could not update notifications. Try again.
جدّد الكود|Renew code
جرّب 7 أيام ببلاش|Try 7 days free
عائد شهري ثابت|Fixed monthly return
فترة أسعار العمليات|Transaction price period
كود الدعوة صالح 24 ساعة ولمرة واحدة. مشاركة المصاريف اختيارية لكل عضو.|The invitation code is valid for 24 hours and can be used once. Sharing is optional for each member.
الدعوات محتاجة خطة العيلة.|Invitations require a family plan.
وصلت للحد الأقصى للأعضاء.|You have reached the member limit.
ضيف دخلك عشان نحسب المتاح.|Add income to calculate your available amount.
تمسح سجل المحادثات المحفوظ والظاهر هنا؟|Clear the saved conversations shown here?
تعذّر تحميل السجل.|Could not load history.
بعتنا كود من 6 أرقام على|We sent a 6-digit code to
غيّر الرقم|Change number
رسالة من CIB · دلوقتي|Message from CIB · Now
اتسجلت: طلبات · 185 ج.م|Recorded: Talabat · EGP 185
تراجع عن التسجيل|Undo recording
مصاريفك بتتسجل لوحدها،|Your expenses are recorded automatically,
وانت مطمّن.|with peace of mind.
راجع البيانات قبل الاستيراد|Review data before importing
اسحب كشف حساب هنا|Drop a statement here
اختار فاصل|Choose a delimiter
اختار أعمدة مختلفة للتاريخ والمبلغ والوصف لو موجود.|Choose separate columns for date, amount, and description if available.
الصف الأول عناوين|First row contains headers
حدد الأعمدة. التاريخ بصيغة YYYY-MM-DD والمبلغ برقم موجب أو سالب.|Map the columns. Use YYYY-MM-DD for dates and a positive or negative amount.
اكتب البيانات يدويًا|Enter data manually
استورد للمراجعة|Import for review
استخراج بيانات الكشف|Extract statement data
راجع بيانات الكشف المستخرجة|Review extracted statement data
الملف هيتبعت للخادم لاستخراج النص أو الخلايا. راجع القيم والأعمدة قبل الاستيراد.|The file will be sent to the server to extract text or cells. Review values and columns before importing.
استخراج PDF ممكن يفقد ترتيب الأعمدة. اكتب الصفوف بنفسك أو اختار فاصل وقسّم النص وراجع النتيجة.|PDF extraction may lose column order. Enter rows manually or choose a delimiter and review the result.
حدد الأعمدة وعدّل القيم بنفسك. التاريخ YYYY-MM-DD والمبلغ رقم موجب أو سالب.|Map columns and edit values. Use YYYY-MM-DD for dates and a positive or negative amount.
راجع الرسائل|Review messages
ضيف صف|Add row
فاصلة|Comma
مسافات|Whitespace
الحد الأقصى 100 صف و50 عمود. احذف الصفوف غير المطلوبة.|Maximum 100 rows and 50 columns. Remove unnecessary rows.
الحد 4 ميجابايت. PDF نصي حتى 20 صفحة، الصور والملفات المشفرة مش مدعومة. XLSX بورقة واحدة حتى 101 صف و50 عمود.|Up to 4 MB. Text PDFs may contain up to 20 pages. Images and encrypted files are unsupported. XLSX supports one sheet, 101 rows and 50 columns.
ضيف عملية صوت يدويًا|Add voice entry manually
ضيف رسالة يدويًا|Add message manually
صوت|Voice
ضيف أشخاص جداد للأسماء|Create new people for these names
اعمل التقسيم|Create split
قسّم الحساب ده|Split this bill
اكتب الحساب واختار مين كان معاك، وهنحسب نصيب كل واحد ونسجّله دين عليه.|Enter the bill and select who joined you. We will calculate each share and record what they owe.
نصيب كل واحد|Each person’s share
اللي بياكله:|What they eat:
المشتركين|Participants
رسوم|Fees
ضريبة|Tax
قبل الضريبة والخدمة|Before tax and service
الفاتورة اتقسّمت بالتساوي على|The bill is split equally between
التقسيم هيستبدل الصفوف الحالية.|Splitting will replace the current rows.
قسمة مرتبك (|Salary allocation (
من غير سعر|No price
آخر الأسعار|Latest prices
آخر 30 يوم|Last 30 days
آخر اللي اتسجل|Recently recorded
الرئيسية|Home
الخطة|Plan
الأشخاص|People
المهام والمواعيد|Tasks
المراجعة اليومية|Daily review
الاشتراك|Subscription
الإعدادات|Settings
ناصح|Naseh
الأدمن|Admin
أسهم وكريبتو|Stocks and crypto
في شهر|in one month
في 3 شهور|in 3 months
في 6 شهور|in 6 months
في سنة|in one year
من أول يوم|since the first day
شهور|Months
عدّل التذكير|Edit reminder
فكّرني|Remind me
أسهم|Stocks
عقارات وغيرها|Real estate and other assets
3 شهور|3 months
6 شهور|6 months
شهر|Month
سنة|Year
ضيف أسهم أو شهادة أو عملة رقمية وهتشوف قيمتها وربحها هنا.|Add stocks, a certificate, or cryptocurrency to see their value and returns here.
مفيش أسهم لسه.|No stocks yet.
الأسهم جاية قريبًا|Stocks are coming soon
بنجهّز مصدر موثوق لأسعار البورصة المصرية عشان الأرقام تبقى صح.|We are arranging a reliable source of Egyptian Exchange prices so the numbers are right.
شهادات وكريبتو وعقارات|Certificates, crypto, and real estate
ضيف شهادة أو عملة رقمية وهتشوف قيمتها وربحها هنا.|Add a certificate or cryptocurrency to see its value and return here.
مفيش شهادات لسه.|No certificates yet.
مفيش عملات رقمية لسه.|No cryptocurrency yet.
العقارات وأي أصل بتقدّر قيمته بنفسك هتظهر هنا.|Real estate and manually valued assets appear here.
قهوة|Coffee
مواصلات|Transport
سوبر ماركت|Supermarket
المراجعة خلصت|Review completed
تمام، خلّصت المراجعة|Complete review
عملية|Transaction
راجع المصدر|Review source
نتعرّف عليك|About you
قولنا نناديك بإيه وبتتعامل بأنهي عملة.|Tell us your name and preferred currency.
إجمالي رصيدك|Total balance
شوف كل الحسابات|See all accounts
شوف الخطة|See the plan
حدّد مرتبك|Set your salary
فلوسك فين؟|Where is your money?
اختار البنوك والمحافظ اللي معاك وحط رصيدها التقريبي. ناصح هيظبطه من الرسايل بعدين.|Choose your banks and wallets and enter approximate balances. Naseh can update them from messages later.
 · تقدر تكمل بعدين| · You can finish later
مرتبك بينزل إمتى؟|When do you get paid?
ناصح بيحسب الشهر من يوم مرتبك، عشان «تقدر تصرف كام» يطلع مظبوط.|Naseh starts your month on payday to calculate your safe-to-spend amount.
خطوة|Step
افتح البوت|Open the bot
ابعتله الكود ده|Send this code
الكود صالح 10 دقايق|The code is valid for 10 minutes
جرّب تبعت أي مصروف|Try sending an expense
مثلًا: قهوة 65 كاش|For example, coffee 65 cash
سجّل مع ناصح على تليجرام|Record with Naseh on Telegram
ابعت «قهوة 65 كاش» وراجع المصروف قبل التسجيل. فعّل ملخص الصبح بـ /daily on.|Send “coffee 65 cash” and review the expense before recording it. Enable morning summaries with /daily on.
الربط مش متاح لحد ما يتم إعداد البوت على السيرفر.|Linking is unavailable until the bot is configured on the server.
الحسابات|Accounts
المدفوعات المتكررة|Recurring payments
محتاجة مراجعة|Needs review
اتسجلت|Recorded
كشوف الحساب|Statements
الإيصالات|Receipts
تليجرام|Telegram
رسائل البنك|Bank messages
غير متاح على الويب|Unavailable on the web
إعدادات القراءة|Reading settings
أقسام التسجيل|Capture sections
عملية محتاجة مراجعة. اختار الفئة وأكّد التسجيل.|A transaction needs review. Choose a category and confirm.
القراءة التلقائية مش متاحة على الويب. تقدر تضيف البيانات يدويًا للمراجعة.|Automatic reading is unavailable on the web. Enter data manually for review.
راجع المبلغ والتاريخ واسم البنك لو دي رسالة.|Check the amount, date, and bank name if this is a message.
ضيف مشترك|Add participant
ضيف صنف|Add item
المجموعة|Group
إجمالي الدين|Total debt
لسه فاضل|Still remaining
سلف، جمعيات، وحسابات مع صحابك|Loans, savings groups, and balances with friends
الرصيد آخر 30 يوم|Balance over the last 30 days
متحسبوش في إجمالي فلوسي|Exclude from my total balance
ضيف حساب أو محفظة|Add account or wallet
مثلاً: حساب المرتب|e.g. salary account
الصلاحيات|Permissions
نسبة من المصاريف المشتركة|Share of shared expenses
آخر مصاريف البيت|Recent household spending
اعمل عيلة أو انضم بكود دعوة. مشاركة مصاريفك مقفولة تلقائيًا.|Create a family or join with an invitation code. Spending sharing is off by default.
لسه مفيش دفعات اتسجلت.|No payments recorded yet.
مثلاً: فاتورة الكهربا|e.g. electricity bill
بتتكرر|Repeats
فكّرني قبلها بـ|Remind me before
يوم|Day
اللي دفعته|Amount paid
بيصرف العائد|Pays interest
فايدة اتكسبت لحد دلوقتي|Interest earned so far
سعر الوحدة|Unit price
الربح|Profit
قيمة استثماراتك|Investment value
أسهم البورصة المصرية، شهادات وكريبتو|Egyptian Exchange stocks, certificates, and crypto
سنوي|Yearly
متساوي|Equal
كل ديون|All debts
ادمجه في|Merge into
اللي بتتعامل معاهم في الفلوس.|People you exchange money with.
هتتنقل للشخص اللي تختاره، واسمه هيتحفظ كاسم تاني ليه. ده مينفعش يتراجع عنه.|Records move to the selected person and their name is saved as an alias. This cannot be undone.
اسألني عن فلوسك أو اكتب عملية عشان أجهزها للمراجعة.|Ask about your money or enter a transaction for review.
سؤالك وملخصك المالي وبعض بيانات الحسابات والفئات بتتبعت بعد موافقتك.|Your question, financial summary, and selected account and category details are sent after you consent.
وافق وسجّل العملية|Approve and record transaction
وقت الموافقة خلص. اطلب اقتراح جديد.|Approval expired. Request a new suggestion.
صح ولا محتاج تعديل؟|Does this look right?
راجع|Review
عمليات وخلّص.|transactions completed.
مفيش عمليات للمراجعة النهارده.|No transactions to review today.
مقدرناش نجيب بيانات الاشتراك. جرّب تاني.|Could not load subscription details. Try again.
الأكثر اختياراً|Most popular
للأبد|Forever
مفعّل|Active
متلغي التجديد|Renewal cancelled
مفيش تنبيهات لسه|No alerts yet
اختار الدهب أو عملة رقمية وحدد السعر، وهنبعتلك لما يوصل.|Choose gold or a cryptocurrency and set a target price for an alert.
بعض الأسعار قديمة أو لسه متسجلتش، فالقيم دي ممكن تفرق عن السوق.|Some prices are outdated or missing, so these values may differ from the market.
بتملك إيه|What you own
+ أصل|+ Asset
قيمة دهبك|Gold value
لسه مفيش سعر|No price yet
جنيه دهب|Gold pound
عمليات البطاقة|Card transactions
ناصح بيحسب ميعاد السداد والحد الأدنى من بيانات البطاقة|Naseh calculates the due date and minimum payment from your card details.
المبلغ المتوقع (اختياري)|Expected amount (optional)
مهم|Important
تغيير النوع أو الميعاد أو المبلغ أو العملة هيفك الحجز.|Changing the type, date, amount, or currency releases the reservation.
مصاريفك بتتسجل لوحدها،|Your expenses are recorded automatically,
وانت مطمّن.|with peace of mind.
على أندرويد، ناصح بيقرا رسايل البنك والمحفظة، وبيقولك كل يوم تقدر تصرف كام من غير ما تكتب حاجة.|On Android, Naseh reads bank and wallet messages and helps you see what you can spend each day.
بدخولك انت موافق على الشروط وسياسة الخصوصية.|By signing in, you agree to the terms and privacy policy.
إشعارات المتصفح|Browser notifications
إضافة إلى Google Calendar|Add to Google Calendar
حدّد هدف وابدأ حوّش له كل شهر.|Set a goal and start saving for it each month.
الرصيد مش بيتحرك، ده تسجيل لفلوس الهدف بس.|Your account balance stays unchanged. This records money towards the goal.
بقالك|For
المدفوعات|Payments
خطة|Plan
طوارئ|Emergency
عربية|Car
بيت|Home
هدية|Gift
لابتوب|Laptop
سفر|Travel
قلب|Heart
تعليم|Education
موبايل|Mobile
جواز|Passport
طفل|Child
صيانة|Repairs
ترفيه|Entertainment
استثمار|Investment
حاجة تانية|Other
على الطريق|On track
محتاج زيادة|Needs more
تم|Complete
إلغاء|Cancel
احفظ الرصيد|Save balance
احفظ التذكير|Save reminder
احفظ السعر|Save price
احسبه في صافي ثروتي|Include in my net worth
أرشف الدفعة|Archive payment
أولوية|Priority
أسماء تانية|Other names
الأسماء التانية|Other names
أشخاص|People
العمليات|Transactions
التسجيل|Recording
التسجيلات|Records
الحركات|Activity
الحساب|Account
الحساب ·|Account ·
الحساب:|Account:
الحالة|Status
السداد|Payment
السعر|Price
الشخص|Person
العدد|Count
العملة الأساسية|Base currency
العمليات المحسوبة|Included transactions
الرمز|Symbol
الأصل|Asset
الجاي|Upcoming
السابق|Previous
الإجمالي|Total
الإيداعات|Deposits
المتاح|Available
المبلغ المطلوب|Required amount
الميعاد الجاي|Next appointment
الميعاد الجاي ·|Next appointment ·
التذكير ·|Reminder ·
الاستحقاق الجاي|Next due
الصرف الجاي|Upcoming spending
الخط المتقطع هو الحد.|The dashed line is the limit.
الخط المتقطع = توقعك لو كمّلت كده|Dashed line = projection at your current pace
تعديل البيانات|Edit details
عدّل البيانات|Edit details
تعديل الدفعة|Edit payment
تعديل الدين|Edit debt
عدّل الرصيد|Adjust balance
تعديل|Edit
تراجع عن التسجيل|Undo recording
امسح الحركة|Delete activity
امسح التذكير|Delete reminder
امسح السجل|Clear history
امسح نهائي|Delete permanently
أكد الحذف|Confirm deletion
أكيد؟ امسحه|Delete it?
تم التراجع عن التسجيل.|Recording undone.
ادفع|Pay
ادفع الكارت|Pay card
ادفع من|Pay from
ادعي حد لبيتك|Invite someone to your family
ادعي فرد|Invite member
ادمجه في شخص تاني|Merge into another person
اسم الشهادة|Certificate name
اسمك|Your name
اسمه أو اختاره من الناس|Enter a name or choose from people
اشتريت|Bought
اشتريته امتى؟|When did you buy it?
اشتريته بكام؟ (اختياري)|Purchase price (optional)
اطبع|Print
اعرض المعاينة|Show preview
افتح قائمة المراجعة|Open review queue
اقفل|Close
اكتب الكود|Enter code
اختياري|Optional
اختياري، مثلاً: إيجار الشهر|Optional, e.g. monthly rent
اختياري، مثلاً: الشغل|Optional, e.g. work
تاريخ الاستحقاق|Due date
تاريخ البداية|Start date
تذكير بالميعاد|Appointment reminder
تغيير الميعاد هيلغي التذكير الحالي.|Changing the appointment cancels the current reminder.
تعديل الميزانية|Edit budget
تعديل الهدف|Edit goal
تقدر تصرف النهارده|Safe to spend today
تقدر تصرف|Safe to spend
تقدر تطلب كود تاني بعد|You can request another code after
تقرير PDF|PDF report
توزيع المصروفات على الفئات|Spending by category
تنتهي في|Ends on
تنبيه|Alert
تنبيهات الدهب|Gold alerts
تنبيهات الأسعار|Price alerts
تليجرام متصل بحسابك|Telegram is connected to your account
ديون|Debts
دوّر بالاسم|Search by name
دوّر بالاسم أو اسم تاني|Search by name or alias
دوّر على اشتراكات منسية|Find forgotten subscriptions
دوّر على حد|Search for a person
راجع البيانات قبل إضافتها لقائمة المراجعة.|Review the data before adding it to the review queue.
راجع البيانات دي قبل إرسالها لقائمة المراجعة. التسجيل في حسابك يحتاج تأكيد تاني.|Review this data before adding it to the queue. Recording it requires another confirmation.
رقم الموبايل|Mobile number
سجّل في|Record in
سجّل سداد|Record payment
سجّل إنه دفع|Mark as paid
سجل العمليات|Transaction history
سجل الاشتراكات|Subscription history
صرفت على إيه|What you spent on
صرفك الشهر ده|Your spending this month
صرفك عدّى اللي في الخطة الشهر ده.|Spending has exceeded this month's plan.
ضيف ميزانية|Add budget
حط|Add
عندك|You have
فئة العملية|Transaction category
في ناصح|In Naseh
كل المدفوعات|All payments
كل الحالات|All statuses
كل التنبيهات|All alerts
كل فلوسك|All your money
كل شهر وتوصل في الميعاد|Every month, on time
كشف الحساب|Account statement
لسه مفيش ديون|No debts yet
لسه مفيش سداد اتسجل.|No payments recorded yet.
لسه مفيش عمليات لسه.|No transactions yet.
لسه مفيش تحويلات بين حساباتك.|No transfers between accounts yet.
لسه مفيش سعر متسجل للدهب. القيمة على أساس اللي دفعته لحد ما السعر يتسجل.|No gold price recorded yet. Value is based on your purchase price until a quote is recorded.
لسه مفيش شراء أو بيع مسجل.|No purchases or sales recorded yet.
لسه مفيش مهام أو مواعيد|No tasks or appointments yet
لسه مقسمتش فاتورة|No bills split yet
لسه مفيش مصاريف مشتركة.|No shared expenses yet.
مفيش عمليات على الحساب ده لسه.|No transactions on this account yet.
مفيش عمليات على البطاقة دي لسه.|No transactions on this card yet.
مفيش عمليات محتاجة مراجعة دلوقتي.|No transactions need review right now.
مفيش عليك التزامات. بالهنا.|You have no outstanding commitments.
مفيش فئات متاحة للنوع ده.|No categories available for this type.
ملاحظة (اختياري)|Note (optional)
ميزانية مشتركة للعيلة|Shared family budget
ميعاد السداد|Payment due date
نسبة السداد|Payment progress
نسبة الميزانية المستخدمة|Budget used
نصيبك بس هيتسجل مصروف.|Only your share will be recorded as spending.
نوع الاستثمار|Investment type
نوع الأصل|Asset type
وقت التذكير|Reminder time
يوم ورا بعض!|Day streak!
في المحفظة|In your wallet
برا الإجمالي|Excluded from total
مؤرشف|Archived
تمام|On track
عدّى|Over
ماشي كويس|On track
قربت تخلص|Near limit
عديت الحد|Over budget
أسبوعي|Weekly
شهري|Monthly
آخر يوم|Last day
فاضل يومين|2 days left
يومين فاضلين|2 days left
دخلك الشهر ده|Your income this month
أول شهر بنقارنه|First month to compare
أكتر|more
أقل|less
زيادة|Over
صرفت|Spent
كله ماشي تمام|Everything is on track
ناصح بيقولك|Naseh says
صرفت حصة النهارده بالكامل.|You have used today's allowance.
ضيف دخلك أو حدّد مرتبك المتوقع عشان نحسبلك.|Add income or set your expected salary so we can calculate this.
ليك|Owed to you
دائن|Creditor
مدين|Debtor
سلّفت فلوس لحد|You lent money to someone
اتسلّفت فلوس من حد|You borrowed money from someone
مفتوح|Open
اتسدد جزء|Partially paid
اتسدد|Settled
متأخر|Overdue
من غير ميعاد|No due date
ميعاده النهارده|Due today
ميعاده بكرة|Due tomorrow
دهب|Gold
سهم|Stock
عملة رقمية|Cryptocurrency
شهادة|Certificate
عقار|Real estate
أصل تاني|Other asset
بنوك ومحافظ|Banks and wallets
شهادات|Certificates
أسهم البورصة|Exchange stocks
كريبتو|Crypto
عقارات|Real estate
أصول تانية|Other assets
فلوس ليك عند ناس|Receivables
فاتورة|Bill
اشتراك|Subscription
قسط|Installment
كل أسبوع|Weekly
كل شهر|Monthly
كل 3 شهور|Quarterly
كل سنة|Yearly
جاي|Upcoming
قرّب|Due soon
خلص|Finished
خلصت|Finished
الأسبوع ده|This week
بعدين|Later
النهارده|Today
بكرة|Tomorrow
من|of
في اليوم|per day
لسه|Remaining
مش مستحق|Not due
دخلي|My income
خطوات الإعداد|Setup steps
اسأل ناصح عن فلوسك|Ask Naseh about your money
حساباتك|Your accounts
حسابات|Accounts
حساب جديد|New account
ضيف أول حساب|Add your first account
لسه مفيش حسابات|No accounts yet
حساب البنك اللي بييجي عليه المرتب، أو فودافون كاش، أو الكاش اللي في جيبك.|Your salary account, Vodafone Cash wallet, or cash in your pocket.
ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا.|Add a bank account, wallet, or cash. Your transactions will appear here.
تحويل بين حساباتك|Transfer between accounts
تحويلات بين حساباتك|Account transfers
اعرض الحسابات المؤرشفة|Show archived accounts
إدارة الحسابات|Manage accounts
اسم الحساب|Account name
نوع الحساب|Account type
حساب بنكي|Bank account
محفظة إلكترونية|Digital wallet
كاش|Cash
كارت ائتمان|Credit card
توفير وشهادات|Savings and certificates
بنوك|Banks
محافظ إلكترونية|Digital wallets
ائتمان|Credit
توفير|Savings
الرصيد|Balance
الرصيد الحقيقي|Actual balance
تعديل الرصيد|Balance adjustment
آخر 4 أرقام|Last 4 digits
العملة|Currency
الحساب (اختياري)|Account (optional)
اختار حساب|Choose an account
الحساب الجاي|Next account
مصروف|Expense
دخل|Income
تحويل|Transfer
استرجاع|Refund
تعديل رصيد|Balance adjustment
دين|Debt
صباح الخير|Good morning
نهارك سعيد|Good afternoon
مساء الخير|Good evening
لسه مسجلتش حاجة النهارده|No transactions recorded today
سجّلت عملية واحدة النهارده|You recorded one transaction today
سجّلت عمليتين النهارده|You recorded two transactions today
ده ملخص فلوسك الشهر ده|Here is your financial summary this month
سجّل عملية|Record transaction
المزيد|More
التنبيهات|Alerts
آخر العمليات|Recent transactions
كل العمليات|All transactions
لسه مسجلتش عمليات الشهر ده.|No transactions recorded this month yet.
إجمالي فلوسك|Your total balance
إجمالي فلوسك:|Your total balance:
الدخل|Income
الصرف|Spending
الصافي|Net
الشهر ده|This month
الشهر اللي فات|Last month
الشهر الجاي|Next month
أكبر الفئات الشهر ده|Top categories this month
صرفك راح فين|Spending breakdown
لسه مصرفتش حاجة الشهر ده.|No spending this month yet.
لما تسجّل مصروفات هتظهر هنا مقسمة على الفئات.|Your spending will appear here by category.
مدفوعات جاية|Upcoming payments
مفيش مدفوعات جاية.|No upcoming payments.
المتاح النهارده|Available today
صحتك المالية|Financial health
مؤشر الصحة|Health score
خطتك المالية|Your financial plan
باقتك|Your plan
باقتك الحالية|Your current plan
بتتعمل لوحدها من مرتبك والتزاماتك|Built from your income and commitments
عدّل الخطة|Edit plan
اسأل ناصح عن خطتك|Ask Naseh about your plan
ملخص الخطة|Plan summary
صندوق الطوارئ|Emergency fund
صندوق الطوارئ يغطي كام شهر؟|How many months should your emergency fund cover?
الاستراتيجية|Strategy
استراتيجية الشهر|Monthly strategy
المرتب المتوقع (اختياري)|Expected salary (optional)
سيبه فاضي وناصح هيحسبه من دخلك.|Leave blank and Naseh will estimate it from your income.
شهرك من يوم القبض|Your month starts on payday
نسبة الادخار|Savings rate
الأموال المحوّشة على 12 شهر|Savings over 12 months
ناصح شايف إيه|Naseh insights
ملخص الخطة غير متاح دلوقتي.|Plan summary is currently unavailable.
أهدافك|Your goals
هدف جديد|New goal
اسم الهدف|Goal name
هدف ذو أولوية|Priority goal
خيارات الهدف|Goal options
أرشف الهدف|Archive goal
حوّل لهدف|Add to a goal
ضيف فلوس|Add money
الأقرب للتحقيق|Closest to completion
آخر إيداعات في الأهداف|Recent goal deposits
اتحوّش لحد دلوقتي|Saved so far
لسه معندكش أهداف|No goals yet
صندوق طوارئ، عربية، مصيف: حدّد المبلغ وحوّش له كل شهر.|Set a target for an emergency fund, car, or holiday and save towards it each month.
كل أهدافك اتحققت.|All your goals are complete.
الميزانيات|Budgets
الميزانية الكلية|Total budget
ميزانية جديدة|New budget
اسم الميزانية|Budget name
أرشف الميزانية|Archive budget
لسه معندكش ميزانيات|No budgets yet
حط حد لفئة وهتشوف هنا فاضل كام.|Set a category limit to see how much remains.
حط حد للأكل أو المواصلات أو أي فئة، وهنقولك لما تقرّب منه.|Set a limit for food, transport, or any category and we will alert you when you get close.
آخر 6 فترات|Last 6 periods
الفئات|Categories
الفئة|Category
اختار المعنى|Choose a type
اختار عمود|Choose a column
باقي|Remaining
فاضل|Left
عدّى الحد|Over budget
قربوا|Near limit
على الخطة|On track
المدة|Duration
الفترة|Period
الحد الأقصى|Maximum
الحد الأدنى|Minimum
التزاماتك|Your commitments
الفواتير والاشتراكات اللي بتتكرر · بتتسجل لوحدها لما تدفع|Recurring bills and subscriptions · recorded when you pay
اشتراكات|Subscriptions
التزام جديد|New commitment
لسه مفيش مدفوعات متكررة|No recurring payments yet
لسه مفيش مدفوعات متكررة.|No recurring payments yet.
مفيش فواتير أو أقساط جاية. ضيفها وهنفكّرك قبل ميعادها.|No upcoming bills or installments. Add one for a reminder.
آخر ميعاد للسداد ·|Last payment due ·
اتدفع|Paid
اتدفع برّه|Paid externally
سجّل السداد|Record payment
تجاهل|Skip
تراجع|Undo
مدة الدفع|Payment term
عدد الأقساط|Number of installments
تقدم الأقساط|Installment progress
لقينا اشتراكات بتتكرر|Recurring subscriptions found
ملقيناش اشتراكات بتتكرر في عملياتك دلوقتي.|No recurring subscriptions found in your transactions.
بطاقات الائتمان|Credit cards
ضيف بطاقة|Add card
ضيف بطاقتك وهنحسب لك ميعاد السداد والحد الأدنى.|Add your card to see its due date and minimum payment.
لسه مفيش بطاقات ائتمان|No credit cards yet
الحد الائتماني|Credit limit
الحد الأدنى للسداد|Minimum payment
كشف الكارت|Card statement
يوم كشف الحساب|Statement day
يوم السداد|Payment day
أقساط على البطاقة|Card installments
الديون|Debts
الديون والناس|Debts and people
دين جديد|New debt
سلفة أو دين جديد|New loan or debt
ليك عند الناس|Owed to you
عليك|You owe
مفيش ديون ليك ولا عليك دلوقتي.|Nobody owes you and you owe nobody right now.
سجّل اللي سلّفته لحد أو اللي استلفته، وهنفكّرك بميعاد السداد.|Record money lent or borrowed and get a payment reminder.
سدد كل اللي عليك|Settle everything you owe
سدد كل اللي ليك|Settle everything owed to you
سدّد الكشف كله|Settle full statement
الناس|People
شخص جديد|New person
شخص موجود عندك|Existing person
اسم الصنف|Item name
ادمج|Merge
كشف حساب|Statement
تقسيم الفواتير|Bill splitting
تقسيم فاتورة جديد|New bill split
تقسيم جديد|New split
قسّم فاتورة|Split a bill
اكتب الحساب ووزّعه على اللي كان معاك.|Enter the bill and split it with the people who joined you.
لينك المشاركة|Share link
لينك جديد|New link
أنا اللي دفعت الحساب|I paid the bill
فئة نصيبك|Your share category
مبلغ الحساب|Bill amount
طريقة التقسيم|Split method
صافي الثروة|Net worth
صافي ثروتك|Your net worth
أصولك|Your assets
التزامات وديون عليك|Liabilities and debts
توزيع أصولك|Asset allocation
تطور صافي الثروة|Net worth over time
كل اللي بتملكه ناقص اللي عليك · حسب آخر الأسعار المسجلة|Assets minus liabilities · based on the latest recorded prices
استثماراتك|Your investments
الدهب|Gold
دهبك|Your gold
قيمة دهبك النهارده|Your gold value today
الدهب بسعر النهارده، بالعيار|Gold at today’s price, by purity
ضيف أول أصل وهيظهر توزيعه هنا.|Add your first asset to see its allocation here.
ضيف أصل|Add asset
ضيف استثمار|Add investment
ضيف أول استثمار|Add your first investment
لسه مفيش أصول.|No assets yet.
لسه مفيش استثمارات|No investments yet
لسه معندكش دهب مسجل|No gold recorded yet
اشتريت دهب|Bought gold
وحدة الدهب|Gold unit
العيار|Purity
سعر الجرام النهارده|Today’s price per gram
أسهم البورصة المصرية|Egyptian Exchange stocks
شهادات وكريبتو|Certificates and crypto
العائد السنوي|Annual return
العائد الكلي|Total return
متوسط الشراء|Average purchase price
ربح اتحقق بالبيع|Realized profit
السعر الحالي|Current price
الأسعار المسجلة في الفترة|Recorded prices in this period
تنبيه جديد|New alert
ضيف تنبيه للسعر|Add price alert
السعر المستهدف|Target price
اتجاه التنبيه|Alert direction
مفيش تنبيهات. حدد سعر وهننبهك لما يوصله.|No alerts yet. Set a price and we will notify you when it is reached.
مراجعة النهارده|Today’s review
نسيت حاجة النهارده؟|Did you miss anything today?
الإشعارات|Notifications
كل الإشعارات|All notifications
اعتبرهم مقروئين|Mark all as read
غير مقروء|Unread
مفيش إشعارات دلوقت|No notifications right now
مهامك ومواعيدك|Tasks
نظّم مهامك ومواعيدك في مكان واحد|Organize tasks and appointments in one place
مهمة جديدة|New task
ضيف مهمة أو ميعاد عشان تتابعهم هنا.|Add a task or appointment to track it here.
العيلة|Family
أعضاء العيلة|Family members
ميزانية البيت|Household budget
مشاركة مصاريفي|Share my spending
مشاركة المصاريف|Spending sharing
اعمل عيلة|Create family
انضم لعيلة|Join a family
كود الدعوة|Invitation code
اسم العيلة|Family name
مشاركة مصاريفك مقفولة تلقائيًا. تقدر تفعّلها من الصلاحيات لما تحب.|Your spending is private by default. You can enable sharing in permissions anytime.
صلاحيات|Permissions
كل عضو بيتحكم في مشاركة مصاريفه بنفسه.|Each member controls their own spending sharing.
اسأل ناصح|Ask Naseh
اسأل أي حاجة عن فلوسك، أو اكتب «قهوة 65 كاش»|Ask anything about your money, or enter a transaction such as “coffee 65 cash”
سؤالك لناصح|Your question for Naseh
محادثة جديدة|New conversation
المحادثات|Conversations
لسه مفيش محادثات.|No conversations yet.
راجع الإرسال|Review submission
وافق وابعت|Consent and send
ناصح ممكن يغلط. أي عملية بيسجلها بتستنى موافقتك الأول.|Naseh can make mistakes. Transactions require your approval before recording.
اعمل كود ربط|Create linking code
افتح تليجرام|Open Telegram
افصل الربط|Disconnect
حدّث حالة الربط|Refresh connection status
التسجيل التلقائي|Automatic capture
راجع رسائل البنوك وكشوف الحساب والإيصالات قبل تسجيلها.|Review bank messages, statements, and receipts before recording them.
راجع البيانات|Review data
اختار ملف CSV|Choose CSV file
اختار PDF أو XLSX|Choose PDF or XLSX
راجع أعمدة الكشف|Review statement columns
راجع قبل الاستيراد|Review before importing
وافق واستورد للمراجعة|Consent and import for review
ضيف بيانات يدويًا|Add data manually
الصق رسالة للمعاينة|Paste a message to preview
نص الرسالة|Message text
اسم البنك أو المرسل|Bank or sender name
وقت استلام الرسالة|Message received at
أوافق على إرسال نص الرسالة للخادم للمعاينة.|I agree to send the message to the server for preview.
وافق وضيف للمراجعة|Consent and add to review
البيان|Description
التاريخ|Date
التاريخ والوقت|Date and time
الوصف|Description
الوصف (اختياري)|Description (optional)
المبلغ|Amount
القيمة|Value
النوع|Type
الاسم|Name
الاسم (اختياري)|Name (optional)
ملاحظة|Note
العنوان|Title
المدة بالأيام|Duration in days
نظرة عامة|Overview
الخطط|Plans
باقات ناصح|Naseh plans
تفاصيل الاشتراك|Subscription details
كل الخطط|All plans
مجاني|Free
تجربة|Trial
فعّل خطة|Activate plan
شوف الباقات|View plans
إلغاء التجديد|Cancel renewal
كمّل التجديد|Resume renewal
استخدام الحد|Limit usage
ابدأ التجربة المجانية|Start free trial
جرّب بريميوم 7 أيام ببلاش. مش محتاج كارت.|Try Premium free for 7 days. No card needed.
الدفع أونلاين جاي قريب. لحد ما يتفتح، تقدر تكلمنا ونفعّلك الخطة.|Online payment is coming soon. Contact us to activate your plan meanwhile.
احفظ|Save
اتحفظ|Saved
أكد|Confirm
أكّد وسجّل|Confirm and record
احذف|Delete
رجوع|Back
التالي|Next
عرض الكل|View all
بحث|Search
الكل|All
اللون|Color
الأيقونة|Icon
الأصناف|Items
الكمية|Quantity
جاري التحميل…|Loading…
قريبًا|Coming soon
خروج|Sign out
ادخل|Sign in
كود الدخول|Sign-in code
كمّل الإعداد|Finish setup
كمّل بالإيميل|Continue with email
أهلاً، أنا ناصح|Hi, I’m Naseh
أهلاً بيك|Welcome
جرّب تاني|Try again
رجوع للتعديل|Back to edit
مفيش نتايج.|No results.
مفيش حاجة هنا|Nothing here
لسه مفيش عمليات هنا لسه.|No transactions here yet.
المستخدمين|Users
المستخدم|User
الخطط والأسعار|Plans and prices
أسعار الأصول|Asset prices
السجل|Audit log
آخر ظهور|Last seen
أجهزة مفتوحة|Active sessions
أدمن|Admin
ابحث بالاسم أو الرقم أو الإيميل|Search by name, number, or email
افتح المستخدم|Open user
. الخطة المجانية بتعرض آخر 90 يوم.|. The free plan shows the last 90 days.
أي تغيير هنا بيظهر للمستخدمين فوراً ويتسجل في السجل.|Changes appear to users immediately and are recorded in the audit log.
إلى|To
إلى حساب|To account
اترجع منها|Partially refunded
اتفعّلت|Activated
اربط تليجرام|Link Telegram
استخدم رسوم إنستاباي|Use InstaPay fees
استورد كشف حساب|Import a statement
استيراد كشف|Import statement
اسم الفئة الجديدة|New category name
اعرض كل التاريخ|View all history
افتح الدين|Open debt
اقفل التفاصيل|Close details
اكتب المبلغ|Enter the amount
اكتب ملاحظة|Enter a note
الأحدث|Newest
الأرقام دي لحظية من قاعدة البيانات.|These figures are live from the database.
الأسعار المسجلة بتظهر للمستخدمين وبتراجع التنبيهات.|Recorded prices are shown to users and checked against alerts.
الأقدم|Oldest
الإحصائيات|Statistics
الرسوم|Fees
السعر اتحفظ|Price saved
الصفحات|Pages
العمليات المحددة|Selected transactions
العملية دي تابعة لدين، فبتتعدل أو بتتمسح من صفحة الدين.|This transaction belongs to a debt. Edit or delete it from the debt page.
اللي اتعمل على الحساب|Account activity
المبلغ اللي رجع|Refunded amount
المبلغ اللي وصل|Amount received
الميزانية|Budget
انقلهم لفئة|Move to category
انقلهم لفئة…|Move to category…
بواسطة|By
تصدير Excel|Export Excel
تفاصيل أكتر|More details
تفاصيل العملية|Transaction details
خيارات تانية|More options
دوّر|Search
دوّر بالتاجر، الفئة، المبلغ أو الملاحظة|Search by merchant, category, amount, or note
رسوم التحويل|Transfer fee
سجّل أول عملية|Record your first transaction
سجّل الاسترجاع|Record refund
سعر الوحدة بالجنيه|Unit price in EGP
سنوي (ج.م)|Yearly (EGP)
سيبه فاضي لو المبلغ كله رجع.|Leave blank for a full refund.
شهر جديد، صفحة بيضا|A new month, a fresh start
شهري (ج.م)|Monthly (EGP)
صافي|Net
صرف|Spending
ضيف|Add
غيّر|Change
ضيف حساب الأول من صفحة الحسابات، وبعدين سجّل عليه.|Add an account on the Accounts page before recording a transaction.
عرض|View
على الخطة المجانية من الأول.|On the free plan since
عملية أقدم من|transactions older than
فئة|Category
فاضل بعد التحويل|Remaining after transfer
فاضلك|Remaining
فلترة|Filter
في ميزانية|in budget
فيه|There are
قسّمها|Split it
كل حاجة اتعملت من لوحة الأدمن، الأحدث الأول.|All admin actions, newest first.
لحد ما الدفع أونلاين يشتغل، التفعيل بيتم من هنا ويتسجل في السجل.|Until online payments are available, activate plans here. Each action is logged.
لسه مفيش أسعار مسجلة.|No prices have been recorded yet.
متحسبهاش في إحصائيات الشهر|Exclude from monthly statistics
مثلاً: محطة وطنية · التجمع|e.g. National Station · New Cairo
محددة|Selected
مش محسوبة|Excluded
مفيش حاجة لسه.|Nothing here yet.
مفيش عمليات بالشروط دي|No transactions match these filters
مفيش عمليات لسه.|No transactions yet.
نوع العملية|Transaction type
وصل|Receipt
اكتب مبلغ أكبر من صفر.|Enter an amount greater than zero.
اختار الحساب.|Select an account.
اختار الحساب اللي هتحوّل له.|Select the destination account.
اختار حسابين مختلفين.|Select two different accounts.
اكتب المبلغ اللي وصل بالعملة التانية.|Enter the amount received in the other currency.
الرسوم لازم تكون رقم.|Enter a valid fee.
اختار فئة.|Select a category.
اختار تاريخ صحيح.|Select a valid date.
بيانات الحساب مش متاحة.|Account details are unavailable.
المرتجعات بس|Refunds only
خلّصت التحديد|Finish selecting
تحديد|Select
الشهر|Month
كل الوقت|All time
يدوي|Manual
اترجع جزء|Partially refunded
تحويل لـ|Transfer to
إنهاء الخطة الحالية|End current plan
كل المستخدمين|Total users
جداد آخر 7 أيام|New in the last 7 days
نشطين آخر 7 أيام|Active in the last 7 days
في فترة تجربة|On trial
مستخدم|users
تسجيل في آخر 30 يوم|signups in the last 30 days
كمّلوا الإعداد|completed setup
موقوفين|suspended
اختار التاريخ|Select date
اختار|Select
ج.م|EGP
ر.س|SAR
قايمة الانتظار|Waitlist
انضم لقايمة الانتظار|Join the waitlist
اتسجلت في القايمة|You are on the list
ترتيبك|Your position
هنبعتلك أول ما نفتح.|We will message you as soon as we open.
ناصح هيفتح قريب|Naseh opens soon
سجّل بياناتك في قايمة الانتظار وهنبعتلك أول ما نفتح.|Leave your details on the waitlist and we will message you as soon as we open.
عندك حساب؟|Already have an account?
معندكش حساب؟|No account yet?
في القايمة|on the list
تصدير CSV|Export CSV
القايمة فاضية لسه.|The waitlist is empty so far.
المصدر|Source
ويب|Web
ناصح لسه في مرحلة قايمة الانتظار. سجّل في القايمة وهنبعتلك أول ما نفتح.|Naseh is still on a waitlist. Join the list and we will message you as soon as we open.
اظهر كلمة المرور|Show password
اخفي كلمة المرور|Hide password
`;

export const english: Readonly<Record<string, string>> = Object.fromEntries(
  [
    copy,
    englishPart0,
    englishPart1,
    englishPart2,
    englishBilling,
    englishAdmin,
    englishHabits,
    englishManage,
    englishCleanup,
    englishCorrections,
  ]
    .flatMap((part) => part.trim().split('\n'))
    .map((line): [string, string] => {
      const [arabic = '', translation = ''] = line.split('|');
      return [arabic, translation];
    }),
);
