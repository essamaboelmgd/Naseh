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
  pages: Record<PublicInfoKind, PageCopy>;
};

export const publicInfoCopy: Record<PublicInfoLocale, Copy> = {
  ar: {
    label: 'معلومات ناصح',
    welcome: 'الصفحة الرئيسية',
    signIn: 'تسجيل الدخول',
    navigation: 'صفحات المعلومات',
    language: 'اللغة',
    contactTitle: 'التواصل مع صاحب الخدمة',
    contactNotice:
      'بيانات التواصل الرسمية لم تُضف بعد. يحدد صاحب الخدمة وسيلة التواصل هنا قبل النشر.',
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
            title: 'التصدير وحذف الحساب',
            paragraphs: [
              'من الإعدادات يمكنك تصدير عملياتك بصيغة CSV أو Excel وفق حدود الخطة. يتطلب حذف الحساب تسجيل دخول حديثًا ويزيل بيانات الحساب المرتبطة به. قد تبقى سجلات تدقيق بعد إزالة هوية صاحب الإجراء منها.',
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
              'قد تختلف الميزات وحدود الاستخدام حسب الخطة والإعدادات المتاحة. راجع تفاصيل خطتك داخل التطبيق.',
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
              'افتح صفحة تسجيل الدخول وأدخل رقم موبايلك، ثم استخدم رمز التحقق الذي يصلك. لو احتجت رمزًا جديدًا، انتظر وقت إعادة الإرسال الظاهر في الصفحة.',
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
    contactTitle: 'Contact the service owner',
    contactNotice:
      'Official contact details have not been added yet. The service owner must provide a contact method here before publication.',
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
              'Open the sign-in page, enter your mobile number and use the verification code you receive. If you need a new code, wait for the resend timer shown on the page.',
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
