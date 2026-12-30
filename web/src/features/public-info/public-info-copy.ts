export type PublicInfoKind = 'privacy' | 'terms' | 'help' | 'download';
export type PublicInfoLocale = 'ar' | 'en';

type Section = { title: string; paragraphs: string[] };
type PageCopy = { title: string; intro: string; sections: Section[] };
type Copy = {
  label: string;
  welcome: string;
  signIn: string;
  navigation: string;
  language: string;
  contactTitle: string;
  contactNotice: string;
  adSection: Section;
  pages: Record<PublicInfoKind, PageCopy>;
};

export const publicInfoCopy: Record<PublicInfoLocale, Copy> = {
  ar: {
    label: 'معلومات ناصح',
    welcome: 'الصفحة الرئيسية',
    signIn: 'تسجيل الدخول',
    navigation: 'صفحات المعلومات',
    language: 'اللغة',
    contactTitle: 'التواصل معنا',
    contactNotice: 'لأي سؤال أو طلب يخص بياناتك، راسلنا على:',
    adSection: {
      title: 'قياس الإعلانات',
      paragraphs: [
        'إذا وافقت، نستخدم أداتي القياس من ميتا وتيك توك في صفحات الموقع العامة لمعرفة الإعلان الذي جاء بالزوار. يصلهما أنك فتحت الصفحة أو سجلت في قائمة الانتظار، ومعلومات متصفحك المعتادة مثل عنوان الإنترنت ونوع الجهاز. لا نرسل اسمك أو رقمك أو بريدك أو أي بيانات مالية إليهما.',
        'لا تُحمّل أي أداة منهما قبل موافقتك، ويمكنك تغيير اختيارك بمسح بيانات الموقع من متصفحك.',
      ],
    },
    pages: {
      privacy: {
        title: 'سياسة الخصوصية',
        intro: 'توضح الصفحة البيانات التي يستخدمها ناصح عند إنشاء حسابك واستخدام الميزات.',
        sections: [
          {
            title: 'البيانات التي تستخدمها الخدمة',
            paragraphs: [
              'يستخدم ناصح بيانات تسجيل الدخول والملف الشخصي لتشغيل حسابك. ويعالج البيانات المالية التي تضيفها، مثل الحسابات والعمليات والميزانيات والأهداف، لعرض أرصدتك وتقاريرك.',
              'عند استيراد كشف أو استخدام التسجيل الذكي، تراجع البيانات المقترحة قبل تأكيد العملية. تعتمد البيانات المعالجة على الملف أو النص الذي تختار تقديمه.',
            ],
          },
          {
            title: 'الميزات الاختيارية والمشاركة',
            paragraphs: [
              'عند استخدام اسأل ناصح بموافقتك، يمكن إرسال رسالتك وملخصات مالية ومعلومات محدودة عن الحسابات والفئات إلى مزوّدي Groq أو Gemini. يمكنك اختيار الاحتفاظ بسجل المحادثة أو مسحه.',
              'عند ربط تليجرام أو تفعيل الإشعارات، تُستخدم بيانات الربط أو الاشتراك لإرسال الرسائل عبر الخدمة المعنية. في ميزات العيلة، تختار ما تشاركه من إعدادات المشاركة.',
            ],
          },
          {
            title: 'صور الإيصالات والتسجيلات الصوتية',
            paragraphs: [
              'عند تصوير إيصال أو تسجيل ملاحظة صوتية، تُرسل الصورة أو المقطع إلى خادم ناصح ويعالجه مزوّد ذكاء اصطناعي (Google Gemini، وGroq لتحويل الصوت إلى نص عند تفعيله) لقراءته واقتراح بيانات العملية. لا نحتفظ بالصورة ولا بالمقطع بعد القراءة، وتراجع الاقتراح بنفسك قبل أي تسجيل.',
            ],
          },
          {
            title: 'تسجيل العمليات من رسائل البنك',
            paragraphs: [
              'على أندرويد يمكنك تشغيل «سجّل العمليات من رسايل البنك تلقائيًا» من الإعدادات أو أثناء الإعداد. عند تشغيله يقرأ التطبيق على جهازك رسائل البنوك التي تضيف اسم مرسلها فقط، ويرسل إلى خادم ناصح اسم المرسل ونص الرسالة ووقت استلامها. لا تُقرأ ولا تُرسل أي رسائل أخرى.',
              'يستخرج الخادم من الرسالة المبلغ ونوع العملية، ويسجلها في الحساب الذي اخترته للبنك، أو يتركها لمراجعتك إن لم تكن واضحة. لا نحتفظ بنص الرسالة: نحتفظ بالعملية (المبلغ والعملة والوقت واسم المرسل، والرصيد والطرف الآخر إن ذُكرا) وببصمة مشفّرة للرسالة تمنع تسجيلها مرتين، ونحفظ وقت موافقتك.',
              'يمكنك إيقافه في أي وقت من نفس المفتاح في الإعدادات، فيُمسح وقت الموافقة ويتوقف الإرسال. الرسائل التي تصل والتطبيق مغلق تُحفظ مؤقتًا على جهازك فقط حتى تفتحه.',
            ],
          },
          {
            title: 'قائمة الانتظار وزيارات الموقع',
            paragraphs: [
              'عند التسجيل في قائمة الانتظار نحفظ اسمك ورقم موبايلك وبريدك ومحافظتك ووقت التسجيل وترتيبك، والمصدر المكتوب في الرابط الذي جئت منه مثل اسم الإعلان. نستخدمها لإبلاغك بالافتتاح وتفعيل عرض الأعضاء المؤسسين ومعرفة الإعلانات المفيدة، ولا نبيعها.',
              'نعدّ زيارات الموقع كأرقام مجمعة لكل يوم ومصدر، دون تسجيل هوية الزائر. ويحفظ متصفحك مصدر الرابط حتى 30 يومًا ليُرسل مع تسجيلك إن سجلت.',
              'لحذف بياناتك من قائمة الانتظار، راسلنا على getnaseh@gmail.com من البريد الذي سجلت به واذكر رقمك.',
            ],
          },
          {
            title: 'من يرى بياناتك من فريق ناصح',
            paragraphs: [
              'يستطيع مديرو ناصح المخوّلون فتح صفحة حسابك لحل مشكلة أبلغت عنها أو تفعيل اشتراكك أو منع إساءة الاستخدام. تعرض الصفحة بيانات ملفك ومحافظتك ومصدر تسجيلك واشتراكك وطلباتك، وبياناتك المالية المسجلة مثل الحسابات والعمليات والميزانيات والأهداف والديون. يُسجَّل اطلاع المدير على بياناتك المالية باسمه ووقته.',
            ],
          },
          {
            title: 'الحماية والحظر',
            paragraphs: [
              'نحفظ مع كل تسجيل دخول عنوان الإنترنت (IP) ونوع الجهاز لحماية حسابك واكتشاف إساءة الاستخدام. قد نحظر رقم موبايل أو بريدًا أو عنوان إنترنت عند إساءة الاستخدام، ونحتفظ بالقيمة المحظورة والسبب والتاريخ. إن رأيت أن الحظر خطأ، راسلنا على getnaseh@gmail.com.',
            ],
          },
          {
            title: 'المحافظة ومصدر التسجيل وطلبات الاشتراك',
            paragraphs: [
              'عند إنشاء الحساب نحفظ محافظتك والمصدر المكتوب في الرابط الذي جئت منه، مثل اسم الإعلان، لمعرفة من أين يأتي المستخدمون وأي إعلان يفيد.',
              'عند طلب اشتراك نحفظ الباقة والمبلغ وطريقة الدفع ورقم العملية الذي تكتبه، لمراجعة الدفع وتفعيل الاشتراك وحساباتنا. لا نطلب رقم بطاقتك ولا الرقم السري لمحفظتك.',
            ],
          },
          {
            title: 'التصدير وحذف الحساب',
            paragraphs: [
              'من الإعدادات يمكنك تصدير عملياتك بصيغة CSV أو Excel وفق حدود الباقة. يتطلب حذف الحساب تسجيل دخول حديثًا ويزيل بيانات الحساب المرتبطة به. قد تبقى سجلات تدقيق بعد إزالة هوية صاحب الإجراء منها.',
            ],
          },
        ],
      },
      terms: {
        title: 'شروط الاستخدام',
        intro: 'هذه الشروط توضح طريقة استخدام ناصح وحدود أدواته.',
        sections: [
          {
            title: 'استخدام الحساب',
            paragraphs: [
              'استخدم حسابك للبيانات التي يحق لك إدارتها، واحفظ رموز الدخول في مكان آمن. راجع البيانات والمقترحات قبل تأكيد أي عملية.',
            ],
          },
          {
            title: 'حدود الأدوات',
            paragraphs: [
              'ناصح يساعدك على متابعة بياناتك المالية والتخطيط لها. الأرقام والتقديرات تعتمد على البيانات المتاحة، ولا تُعد نصيحة مالية شخصية أو ضمانًا لنتيجة مستقبلية.',
              'قد تختلف الميزات وحدود الاستخدام حسب الباقة والإعدادات المتاحة. راجع تفاصيل خطتك داخل التطبيق.',
            ],
          },
          {
            title: 'عرض الأعضاء المؤسسين',
            paragraphs: [
              'أول 500 شخص يسجلون في قائمة الانتظار يحصلون على 3 شهور من باقة بريميوم مجانًا، ثم خصم 50% على سعرها. العرض لشخص واحد لكل رقم موبايل وبريد، ويُفعّل بعد الافتتاح على الحساب المنشأ بنفس الرقم أو البريد.',
            ],
          },
          {
            title: 'الاستخدام المسؤول',
            paragraphs: [
              'لا تستخدم الخدمة للوصول إلى حسابات الآخرين دون إذن أو لإرسال محتوى يضر بالخدمة أو بمستخدميها. راجع سياسة الخصوصية لمعرفة كيفية معالجة بياناتك.',
            ],
          },
        ],
      },
      help: {
        title: 'مركز المساعدة',
        intro: 'خطوات سريعة لاستخدام حسابك ومراجعة بياناتك في ناصح.',
        sections: [
          {
            title: 'تسجيل الدخول',
            paragraphs: [
              'افتح صفحة تسجيل الدخول وأدخل رقم موبايلك أو بريدك مع كلمة المرور. لإنشاء حساب جديد تحتاج رقم موبايل مصريًا وبريدًا وكلمة مرور من 10 أحرف على الأقل.',
            ],
          },
          {
            title: 'العمليات والبيانات',
            paragraphs: [
              'أضف حسابًا ثم سجّل عملية من داخل التطبيق. عند الاستيراد أو استخدام التسجيل الذكي، راجع المسودة وأكّدها حتى تُسجّل العملية.',
              'لتصدير العمليات أو طلب حذف حسابك، افتح الإعدادات ثم قسم البيانات. حذف الحساب نهائي ويتطلب تسجيل دخول حديثًا.',
            ],
          },
          {
            title: 'استخدام ناصح على الموبايل',
            paragraphs: [
              'يمكنك استخدام الويب من المتصفح. راجع صفحة التحميل لمعرفة حالة تطبيقات الموبايل.',
            ],
          },
        ],
      },
      download: {
        title: 'تحميل ناصح',
        intro: 'لا يتوفر حاليًا رابط تحميل عام لتطبيق الموبايل على هذه الصفحة.',
        sections: [
          {
            title: 'استخدم الويب',
            paragraphs: [
              'افتح ناصح من المتصفح عبر تسجيل الدخول. يمكنك متابعة حسابك من الويب دون تنزيل تطبيق.',
            ],
          },
          {
            title: 'نسخ الاختبار',
            paragraphs: [
              'قد تتوفر ملفات بناء للمراجعة في GitHub Actions للأشخاص المصرح لهم بالوصول للمستودع، حسب مدة الاحتفاظ بالملفات. ملف iOS الناتج غير موقّع للفحص فقط، ولا يُثبّت مباشرة على iPhone أو يُنشر في App Store.',
              'التوزيع على iOS يحتاج بناءً موقّعًا وإعدادات توزيع من صاحب حساب Apple قبل إتاحة نسخة للمستخدمين.',
            ],
          },
        ],
      },
    },
  },
  en: {
    label: 'Naseh information',
    welcome: 'Welcome page',
    signIn: 'Sign in',
    navigation: 'Information pages',
    language: 'Language',
    contactTitle: 'Contact us',
    contactNotice: 'For any question or request about your data, email us at:',
    adSection: {
      title: 'Ad measurement',
      paragraphs: [
        'If you agree, we use measurement tools from Meta and TikTok on the public pages to learn which ad brought visitors. They receive that you opened the page or joined the waitlist, and the usual browser information such as IP address and device type. We do not send them your name, number, email or any financial data.',
        'Neither tool loads before you agree. You can change your choice by clearing the site data in your browser.',
      ],
    },
    pages: {
      privacy: {
        title: 'Privacy policy',
        intro:
          'This page explains the data Naseh uses when you create an account and use its features.',
        sections: [
          {
            title: 'Data used by the service',
            paragraphs: [
              'Naseh uses sign-in and profile details to operate your account. It processes financial data you add, such as accounts, transactions, budgets and goals, to show balances and reports.',
              'When you import a statement or use smart capture, you review proposed data before confirming a transaction. The data processed depends on the file or text you choose to provide.',
            ],
          },
          {
            title: 'Optional features and sharing',
            paragraphs: [
              'With your consent, Ask Naseh can send your message, financial summaries and limited account and category context to Groq or Gemini. You can choose whether to retain conversation history and can clear it.',
              'When you link Telegram or enable notifications, linking or subscription data is used to deliver messages through the relevant service. You choose what to share through family sharing settings.',
            ],
          },
          {
            title: 'Receipt photos and voice clips',
            paragraphs: [
              'When you photograph a receipt or record a voice note, the photo or clip is sent to the Naseh server and processed by an AI provider (Google Gemini, and Groq for speech-to-text when enabled) to read it and suggest the transaction. We do not store the photo or clip after it is read, and you review the suggestion before anything is recorded.',
            ],
          },
          {
            title: 'Recording transactions from bank messages',
            paragraphs: [
              'On Android you can turn on "Record bank messages automatically" in Settings or during setup. When it is on, the app reads on your device only the messages from the bank senders you add, and sends the Naseh server the sender name, the message text and the time it arrived. No other messages are read or sent.',
              'The server reads the amount and type from the message and records it in the account you chose for that bank, or leaves it for your review when it is unclear. We do not keep the message text: we keep the transaction (amount, currency, time, sender, and the balance and other party when stated), a hashed fingerprint of the message so it is never recorded twice, and the time you agreed.',
              'You can turn it off any time with the same switch in Settings; your consent time is cleared and nothing more is sent. Messages that arrive while the app is closed are kept only on your device until you open it.',
            ],
          },
          {
            title: 'Waitlist and site visits',
            paragraphs: [
              'When you join the waitlist we keep your name, mobile number, email, governorate, the time you joined and your position, plus the source written in the link that brought you, such as the ad name. We use them to tell you about the opening, apply the founding-member offer and learn which ads help. We do not sell them.',
              'We count site visits as daily totals per source, without recording who visited. Your browser keeps the link source for up to 30 days so it can be sent if you join.',
              'To delete your waitlist details, email getnaseh@gmail.com from the address you joined with and mention your number.',
            ],
          },
          {
            title: 'Who on the Naseh team can see your data',
            paragraphs: [
              'Authorised Naseh administrators can open your account page to solve a problem you reported, activate your subscription or prevent abuse. The page shows your profile, governorate, sign-up source, subscription and orders, and the financial data you recorded, such as accounts, transactions, budgets, goals and debts. When an administrator views your financial data, their name and the time are recorded.',
            ],
          },
          {
            title: 'Protection and blocking',
            paragraphs: [
              'With each sign-in we keep the IP address and device type to protect your account and detect abuse. We may block a mobile number, email or IP address that is abused, and we keep the blocked value, the reason and the date. If you think a block is a mistake, email getnaseh@gmail.com.',
            ],
          },
          {
            title: 'Governorate, sign-up source and subscription orders',
            paragraphs: [
              'When you create an account we keep your governorate and the source written in the link that brought you, such as the ad name, to learn where users come from and which ads help.',
              'When you order a subscription we keep the plan, amount, payment method and the payment reference you type, to check the payment, activate the subscription and keep our accounts. We never ask for your card number or wallet PIN.',
            ],
          },
          {
            title: 'Export and account deletion',
            paragraphs: [
              'In settings you can export transactions as CSV or Excel within your plan limits. Account deletion requires a recent sign-in and removes associated account data. Audit records may remain with the actor removed.',
            ],
          },
        ],
      },
      terms: {
        title: 'Terms of use',
        intro: 'These terms describe how to use Naseh and the limits of its tools.',
        sections: [
          {
            title: 'Using your account',
            paragraphs: [
              'Use your account for data you are entitled to manage and keep sign-in codes secure. Review data and proposals before confirming a transaction.',
            ],
          },
          {
            title: 'Limits of the tools',
            paragraphs: [
              'Naseh helps you track and plan your finances. Figures and estimates depend on available data and do not constitute personal financial advice or a guarantee of future results.',
              'Features and usage limits may vary with your plan and available settings. Review your plan details in the app.',
            ],
          },
          {
            title: 'Founding-member offer',
            paragraphs: [
              'The first 500 people to join the waitlist get 3 months of the Premium plan free, then 50% off its price. The offer is for one person per mobile number and email, and is applied after opening to the account created with the same number or email.',
            ],
          },
          {
            title: 'Responsible use',
            paragraphs: [
              'Do not access other people’s accounts without permission or send content that harms the service or its users. See the privacy policy for information about data processing.',
            ],
          },
        ],
      },
      help: {
        title: 'Help center',
        intro: 'Quick steps for using your account and reviewing your data in Naseh.',
        sections: [
          {
            title: 'Signing in',
            paragraphs: [
              'Open the sign-in page and enter your mobile number or email with your password. A new account needs an Egyptian mobile number, an email and a password of at least 10 characters.',
            ],
          },
          {
            title: 'Transactions and data',
            paragraphs: [
              'Add an account, then record a transaction in the app. For imports or smart capture, review and confirm the draft to record the transaction.',
              'To export transactions or request account deletion, open settings and the data section. Deletion is permanent and requires a recent sign-in.',
            ],
          },
          {
            title: 'Using Naseh on mobile',
            paragraphs: [
              'You can use the web app in your browser. Visit the download page for the status of mobile apps.',
            ],
          },
        ],
      },
      download: {
        title: 'Download Naseh',
        intro: 'A public mobile app download link is currently unavailable on this page.',
        sections: [
          {
            title: 'Use the web app',
            paragraphs: [
              'Open Naseh in your browser through sign-in. You can access your account on the web without installing an app.',
            ],
          },
          {
            title: 'Review builds',
            paragraphs: [
              'GitHub Actions may provide build artifacts to people with repository access, subject to retention. The iOS artifact is unsigned and intended for inspection. It cannot be installed directly on an iPhone or distributed through the App Store.',
              'iOS distribution requires a signed build and distribution settings from the Apple account owner before a release can be made available to users.',
            ],
          },
        ],
      },
    },
  },
};
